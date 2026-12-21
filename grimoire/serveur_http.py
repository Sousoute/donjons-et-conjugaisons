"""Serveur HTTP : fichiers du jeu, médias et routes de l'API."""
import json
import os
import re
import secrets
import hmac
import unicodedata
from http.server import BaseHTTPRequestHandler
from urllib.parse import parse_qs
from urllib.parse import urlparse

from . import maj_postes, partage, prof, presence
from .combat import action_combat
from .boutique import acheter
from .cartes import IDS_CARTES
from .config import NOMS_SONS, SONS, TAILLE_MAX_SON, TAILLE_MAX_VOIX, VERROU, VERSION_JEU, WEB
from .eleves import interagir_village, ID_PROF, etat_public, maj_profil, profil_prof
from .medias import (TYPES_IMAGE, TYPES_VOIX, etat_sons, fichier_media, fichier_musique_carte,
    fichier_son_village, fichier_voix, liste_medias)
from .outils import ErreurAPI, Limiteur, aujourdhui, hacher_mdp, verifier_mdp
from .prof_suivi import erreurs_frequentes, etat_prof, export_csv

# --------------------------------------------------------------------------
#  Gestionnaire HTTP
# --------------------------------------------------------------------------
TYPES = {".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8",
         ".css": "text/css; charset=utf-8", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml",
         ".ico": "image/x-icon", ".json": "application/json; charset=utf-8", ".ttf": "font/ttf", ".txt": "text/plain; charset=utf-8"}


# 5 erreurs de code secret (par élève) ou de mot de passe (par poste) → une minute d'attente
LIMITEUR = Limiteur(essais=5, attente_s=60)


class Gestionnaire(BaseHTTPRequestHandler):
    server_version = "Grimoire/1.0"

    def log_message(self, fmt, *args):
        pass  # console silencieuse

    # ---- envoi
    def envoyer(self, code, corps, type_="application/json; charset=utf-8", extra=None):
        if isinstance(corps, (dict, list)):
            corps = json.dumps(corps, ensure_ascii=False).encode("utf-8")
        elif isinstance(corps, str):
            corps = corps.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", type_)
        self.send_header("Content-Length", str(len(corps)))
        if not (extra and "Cache-Control" in extra):
            self.send_header("Cache-Control", "no-store")
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(corps)

    def corps_json(self):
        try:
            n = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            n = -1
        if n < 0:
            raise ErreurAPI("requête invalide")
        chemin = urlparse(self.path).path
        limite = (TAILLE_MAX_SON * 4 // 3 + 10_000 if chemin in ("/api/prof/son", "/api/prof/media", "/api/prof/carte/musique", "/api/prof/village/son")
                  else TAILLE_MAX_VOIX * 4 // 3 + 10_000 if chemin == "/api/prof/voix/enregistrer"
                  else 2_000_000)
        if n > limite:
            # On lit (et jette) le corps pour pouvoir répondre proprement au lieu de couper la connexion.
            reste = min(n, 60_000_000)
            while reste > 0:
                bloc = self.rfile.read(min(reste, 1 << 20))
                if not bloc:
                    break
                reste -= len(bloc)
            raise ErreurAPI("fichier trop gros (maximum %d Mo)" % ((limite * 3 // 4) // 1_000_000 or 2))
        if not n:
            return {}
        try:
            return json.loads(self.rfile.read(n).decode("utf-8"))
        except ValueError:
            raise ErreurAPI("JSON invalide")

    def eleve(self):
        jeton = self.headers.get("X-Jeton", "")
        eid = partage.ETAT.jetons_eleves.get(jeton)
        if eid == ID_PROF:
            return profil_prof()
        if not eid or eid not in partage.ETAT.eleves["eleves"]:
            raise ErreurAPI("session expirée, reconnecte-toi", 401)
        return partage.ETAT.eleves["eleves"][eid]

    def prof(self, jeton=None):
        jeton = jeton or self.headers.get("X-Jeton", "")
        if jeton not in partage.ETAT.jetons_prof:
            raise ErreurAPI("accès enseignant requis", 401)

    def verifier_mot_de_passe(self, essai):
        cle = "prof:" + self.client_address[0]
        LIMITEUR.verifier(cle)
        if not verifier_mdp(partage.ETAT.config["mot_de_passe_prof"], essai):
            LIMITEUR.echec(cle)
            raise ErreurAPI("mot de passe incorrect", 403)
        LIMITEUR.reussite(cle)

    def est_local(self):
        ip = self.client_address[0]
        if ip.startswith("::ffff:"):
            ip = ip[7:]
        return ip.startswith("127.") or ip == "::1"

    # ---- routes
    def do_GET(self):
        u = urlparse(self.path)
        try:
            if u.path.startswith("/api/"):
                with VERROU:
                    self.route_get(u)
            else:
                self.statique(u.path)
        except ErreurAPI as ex:
            self.envoyer(ex.code, {"erreur": str(ex)})
        except Exception as ex:  # pragma: no cover
            import traceback
            traceback.print_exc()
            self.envoyer(500, {"erreur": "erreur interne : %s" % ex})

    def do_POST(self):
        u = urlparse(self.path)
        try:
            data = self.corps_json()
            with VERROU:
                self.route_post(u.path, data)
        except ErreurAPI as ex:
            self.envoyer(ex.code, {"erreur": str(ex)})
        except Exception as ex:  # pragma: no cover
            import traceback
            traceback.print_exc()
            self.envoyer(500, {"erreur": "erreur interne : %s" % ex})

    def statique(self, chemin):
        if chemin in ("/", ""):
            chemin = "/index.html"
        if chemin == "/prof":
            chemin = "/prof.html"
        if chemin == maj_postes.CHEMIN_APP:
            return maj_postes.envoyer_app(self)
        m = re.fullmatch(r"/sons/([a-z]+)\.mp3", chemin)
        if m:
            f = os.path.join(SONS, m.group(1) + ".mp3")
            if m.group(1) not in NOMS_SONS or not os.path.isfile(f):
                return self.envoyer(404, "Introuvable", "text/plain; charset=utf-8")
            with open(f, "rb") as fh:
                return self.envoyer(200, fh.read(), "audio/mpeg")
        m = re.fullmatch(r"/medias/carte-([a-z0-9]+)", chemin)
        if m:
            f = fichier_musique_carte(m.group(1))
            if m.group(1) not in IDS_CARTES or not os.path.isfile(f):
                return self.envoyer(404, "Introuvable", "text/plain; charset=utf-8")
            with open(f, "rb") as fh:
                return self.envoyer(200, fh.read(), "audio/mpeg")
        m = re.fullmatch(r"/medias/voix-([0-9a-f]{16})", chemin)
        if m:
            info = partage.ETAT.voix.get(m.group(1))
            f = info and fichier_voix(m.group(1), info["ext"])
            if not f or not os.path.isfile(f):
                return self.envoyer(404, "Introuvable", "text/plain; charset=utf-8")
            with open(f, "rb") as fh:
                return self.envoyer(200, fh.read(), TYPES_VOIX[info["ext"]])
        m = re.fullmatch(r"/medias/vil-([a-z0-9\-]+)", chemin)
        if m:
            f = fichier_son_village(m.group(1))
            if not partage.ETAT.interaction(m.group(1)) or not os.path.isfile(f):
                return self.envoyer(404, "Introuvable", "text/plain; charset=utf-8")
            with open(f, "rb") as fh:
                return self.envoyer(200, fh.read(), "audio/mpeg")
        m = re.fullmatch(r"/medias/(img|mus)-([a-z0-9\-]+)", chemin)
        if m:
            z = dict(partage.ETAT.config["raid"], id="raid") if m.group(2) == "raid" else partage.ETAT.zone(m.group(2))
            sorte = "image" if m.group(1) == "img" else "musique"
            info = z and z.get(sorte)
            f = info and fichier_media(z["id"], sorte, info.get("ext"))
            if not f or not os.path.isfile(f):
                return self.envoyer(404, "Introuvable", "text/plain; charset=utf-8")
            with open(f, "rb") as fh:
                return self.envoyer(200, fh.read(), "audio/mpeg" if sorte == "musique" else TYPES_IMAGE[info["ext"]])
        f = os.path.normpath(os.path.join(WEB, chemin.lstrip("/")))
        if not f.startswith(WEB + os.sep) or not os.path.isfile(f):
            self.envoyer(404, "Introuvable", "text/plain; charset=utf-8")
            return
        with open(f, "rb") as fh:
            ext = os.path.splitext(f)[1]
            # la police ne change pas d'une version à l'autre : chaque poste la garde (wifi faible)
            self.envoyer(200, fh.read(), TYPES.get(ext, "application/octet-stream"), {"Cache-Control": "max-age=2592000"} if ext == ".ttf" else None)

    def route_get(self, u):
        p = u.path
        if p == "/api/eleves":
            rangs = {g["id"]: (i, g["nom"]) for i, g in enumerate(partage.ETAT.config.get("groupes", []))}
            liste = sorted(({"id": e["id"], "pseudo": e["pseudo"], "classe": rangs.get(e.get("groupe"), (999, ""))[1],
                             "rang": rangs.get(e.get("groupe"), (999, ""))[0]} for e in partage.ETAT.eleves["eleves"].values()),
                           key=lambda x: x["pseudo"].lower())
            return self.envoyer(200, liste)
        if p == "/api/etat":
            return self.envoyer(200, etat_public(self.eleve()))
        if p == "/api/sons":
            return self.envoyer(200, etat_sons())
        if p == "/api/medias":
            return self.envoyer(200, {"fichiers": liste_medias()})
        if p == "/api/app":
            q = {k: v[0] for k, v in parse_qs(u.query).items()}
            return self.envoyer(200, maj_postes.info(self.client_address[0], q))
        if p == "/api/version":
            return self.envoyer(200, {"version": VERSION_JEU})
        if p == "/api/prof/local":
            return self.envoyer(200, {"local": self.est_local(), "port": self.server.server_address[1]})
        if p == "/api/prof/etat":
            self.prof()
            return self.envoyer(200, etat_prof())
        if p == "/api/prof/erreurs":
            self.prof()
            return self.envoyer(200, erreurs_frequentes((parse_qs(u.query, keep_blank_values=True).get("groupe") or [None])[0]))
        if p == "/api/prof/export.csv":
            q = parse_qs(u.query, keep_blank_values=True)
            self.prof((q.get("jeton") or [""])[0])
            gid = (q.get("groupe") or [None])[0]
            g = partage.ETAT.groupe(gid)
            suffixe = ("_" + re.sub(r"[^A-Za-z0-9]+", "-", "".join(ch for ch in unicodedata.normalize("NFD", g["nom"]) if not unicodedata.combining(ch))).strip("-")) if g else ("_sans-classe" if gid == "" else "")
            return self.envoyer(200, export_csv(gid), "text/csv; charset=utf-8",
                                {"Content-Disposition": 'attachment; filename="grimoire_resultats%s_%s.csv"' % (suffixe, aujourdhui())})
        raise ErreurAPI("route inconnue", 404)

    def route_post(self, p, d):
        # ---------------- élèves
        if p == "/api/connexion":
            cle = "eleve:" + str(d.get("id"))
            LIMITEUR.verifier(cle)
            e = partage.ETAT.eleves["eleves"].get(d.get("id"))
            if not e or not hmac.compare_digest(str(d.get("pin", "")), e["pin"]):
                LIMITEUR.echec(cle)
                raise ErreurAPI("code secret incorrect", 403)
            LIMITEUR.reussite(cle)
            jeton = secrets.token_urlsafe(18)
            partage.ETAT.jetons_eleves[jeton] = e["id"]
            return self.envoyer(200, {"jeton": jeton, "etat": etat_public(e)})
        if p == "/api/deconnexion":
            # Révoque côté serveur la session de jeu présentée et, si le poste la détenait,
            # la session enseignant ouverte dans le même onglet (retour au menu, déconnexion).
            eid = partage.ETAT.jetons_eleves.pop(self.headers.get("X-Jeton", ""), None)
            jp = str(d.get("jeton_prof") or "")
            if jp:
                partage.ETAT.jetons_prof.discard(jp)
            return self.envoyer(200, {"ok": True, "prof": eid == ID_PROF})
        if p == "/api/profil":
            e = self.eleve()
            return self.envoyer(200, maj_profil(e, d))
        if p == "/api/acheter":
            e = self.eleve()
            return self.envoyer(200, acheter(e, d))
        if p == "/api/village/interagir":
            e = self.eleve()
            return self.envoyer(200, interagir_village(e, d))
        if p == "/api/presence":
            return self.envoyer(200, presence.maj_presence(self.eleve(), d))
        if p == "/api/parole":
            return self.envoyer(200, presence.parler(self.eleve(), d))
        if p.startswith("/api/combat/"):
            e = self.eleve()
            return self.envoyer(200, action_combat(e, p.rsplit("/", 1)[1], d))
        # ---------------- enseignant
        if p == "/api/prof/connexion":
            self.verifier_mot_de_passe(d.get("mot_de_passe"))
            jeton = secrets.token_urlsafe(24)
            partage.ETAT.jetons_prof.add(jeton)
            return self.envoyer(200, {"jeton": jeton})
        if p == "/api/prof/reinitialiser":
            # Mot de passe oublié : autorisé UNIQUEMENT depuis le PC qui héberge le serveur.
            # Qui a la main sur ce PC a de toute façon accès aux fichiers de données.
            if not self.est_local():
                raise ErreurAPI("Réinitialisation impossible depuis ce poste : faites-la sur le PC "
                                "qui héberge la partie (menu Héberger → Mot de passe oublié).", 403)
            mdp = str(d.get("mot_de_passe") or "")
            if len(mdp) < 6:
                raise ErreurAPI("le mot de passe doit faire au moins 6 caractères")
            partage.ETAT.config["mot_de_passe_prof"] = hacher_mdp(mdp)
            partage.ETAT.sauver_config()
            partage.ETAT.jetons_prof.clear()
            jeton = secrets.token_urlsafe(24)
            partage.ETAT.jetons_prof.add(jeton)
            print("[grimoire] Mot de passe enseignant réinitialisé depuis ce poste (%s)." % aujourdhui(), flush=True)
            return self.envoyer(200, {"jeton": jeton})
        if p == "/api/prof/jouer":
            if "mot_de_passe" in d:
                self.verifier_mot_de_passe(d.get("mot_de_passe"))
            else:
                self.prof()
            e = profil_prof()
            jeton = secrets.token_urlsafe(18)
            partage.ETAT.jetons_eleves[jeton] = ID_PROF
            return self.envoyer(200, {"jeton": jeton, "etat": etat_public(e)})
        if p.startswith("/api/prof/"):
            self.prof()
            return self.envoyer(200, prof.action_prof(p[len("/api/prof/"):], d))
        raise ErreurAPI("route inconnue", 404)
