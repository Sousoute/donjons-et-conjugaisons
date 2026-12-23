"""Chargement des données (contenu, élèves, réglages, village, voix) et migrations entre versions."""
import copy
import json
import os
from datetime import datetime

from . import memoire, sauvegardes
from .presence import PAROLES_DEFAUT
from .cartes import IDS_CARTES, VERSION_CONTENU, ZONES_RETIREES, carte_par_region
from .config import (CONFIG_DEFAUT, ELEVE_VIDE, CONTENU_DEFAUT, DONNEES, F_CONFIG, F_CONTENU, F_ELEVES, F_JOURNAL,
    F_SIGNALEMENTS, F_VILLAGE, F_VOIX)
from .grammaire import ancien_identifiant, identifiant, parser_zone
from .medias import supprimer_medias
from .outils import ecrire_json, empreinte_texte, hacher_mdp, lire_json
from .catalogue import ANCIENS_FAMILIERS
from .village import VILLAGE_DEFAUT, migrer_village

# --------------------------------------------------------------------------
#  État global
# --------------------------------------------------------------------------
def completer(d, modele):
    """Ajoute à d les clés du modèle qui lui manquent (récursivement pour les sous-dictionnaires)."""
    for k, v in modele.items():
        if k not in d:
            d[k] = copy.deepcopy(v)
        elif isinstance(v, dict) and isinstance(d[k], dict):
            completer(d[k], v)


def migrer_familiers(e):
    """2.18 : les familiers deviennent des récompenses de classe. Les anciens sont retirés, l'or dépensé est rendu.
    Renvoie l'or remboursé (une seule fois par élève)."""
    if "familiers_218" in e.get("migrations", []):
        return None
    rendu = 0
    for f, prix in ANCIENS_FAMILIERS.items():
        cle = "familier:" + f
        if cle in e.get("achats", []):
            e["achats"].remove(cle)
            rendu += prix
    av = (e.get("heros") or {}).get("avatar") or {}
    if av.get("familier") in ANCIENS_FAMILIERS:
        av["familier"] = "aucun"
    e["or"] = e.get("or", 0) + rendu
    e.setdefault("migrations", []).append("familiers_218")
    return rendu



def migrer_verrou(e, contenu):
    """2.19 : la progression linéaire ne reprend rien à personne. Une carte où l'élève a déjà gagné un combat
    reste ouverte pour lui (déblocage individuel), même s'il n'a pas vaincu le boss précédent."""
    if "verrou_219" in e.get("migrations", []):
        return None
    zones = {z["id"]: z for z in contenu.get("zones", [])}
    deb = e.setdefault("cartes_debloquees", [])
    for zid, s in (e.get("zones") or {}).items():
        cid = (zones.get(zid) or {}).get("carte")
        if s.get("victoires") and cid and cid != "village" and cid not in deb:
            deb.append(cid)
    e.setdefault("migrations", []).append("verrou_219")
    return len(deb)


def migrer_questions(contenu):
    """2.25 : l'identifiant d'une question ne dépend plus de son explication, et une réussite obtenue avant l'échéance
    ne compte plus. On renomme les questions dans les fiches et le journal, puis on recalcule les révisions d'après le
    journal (sans lui, l'état connu est gardé). À lancer AVANT de remplacer les questions fournies."""
    neuf = {}
    for z in contenu["zones"]:
        for ligne in (z.get("texte") or "").splitlines():
            if ligne.strip() and not ligne.strip().startswith("#"):
                neuf[ancien_identifiant(ligne, z["id"])] = identifiant(ligne, z["id"])
    par_eleve = {}
    if os.path.exists(F_JOURNAL):
        lignes = lire_journal()
        for j in lignes:
            j["q"] = neuf.get(j.get("q"), j.get("q"))
            try:
                t = datetime.fromisoformat(j["t"]).timestamp()
            except (KeyError, TypeError, ValueError):
                continue
            par_eleve.setdefault(j.get("e"), {}).setdefault(j["q"], []).append((t, bool(j.get("ok"))))
        with open(F_JOURNAL + ".tmp", "w", encoding="utf-8") as f:
            f.write("".join(json.dumps(j, ensure_ascii=False) + "\n" for j in lignes))
        os.replace(F_JOURNAL + ".tmp", F_JOURNAL)
    fiches = lire_json(F_ELEVES, None)
    if fiches:
        for e in list(fiches["eleves"].values()) + [fiches.get("prof") or {}]:
            if e.get("leitner"):
                e["leitner"] = {neuf.get(q, q): L for q, L in e["leitner"].items()}
                for q, reps in par_eleve.get(e.get("id"), {}).items():
                    if q in e["leitner"]:
                        e["leitner"][q] = memoire.rejouer(reps)
        ecrire_json(F_ELEVES, fiches)


class Etat:
    def __init__(self):
        os.makedirs(DONNEES, exist_ok=True)
        sauvegardes.quotidienne()                  # l'état d'hier est mis de côté avant toute modification
        self.config = lire_json(F_CONFIG, None)
        if self.config is None:
            self.config = json.loads(json.dumps(CONFIG_DEFAUT))
            ecrire_json(F_CONFIG, self.config)
        for k, v in CONFIG_DEFAUT["punition"].items():
            self.config["punition"].setdefault(k, v)
        self.config.setdefault("recompenses", {})
        if "xp_donjon" in self.config["recompenses"]:
            # avant la 2.18 : XP fixe par zone (100 XP = 1 niveau) → XP de base à l'échelle du niveau des monstres
            for k in ("xp_donjon", "xp_gardien", "xp_boss", "xp_bonne_reponse"):
                self.config["recompenses"].pop(k, None)
            if self.config.get("raid", {}).get("bonus_xp") == 50:
                self.config["raid"]["bonus_xp"] = 500
        for k, v in CONFIG_DEFAUT["recompenses"].items():
            self.config["recompenses"].setdefault(k, v)
        self.config.setdefault("raid", {})
        for k, v in CONFIG_DEFAUT["raid"].items():
            self.config["raid"].setdefault(k, copy.deepcopy(v))
        for cle in ("revision", "boss"):
            self.config.setdefault(cle, {})
            for k, v in CONFIG_DEFAUT[cle].items():
                self.config[cle].setdefault(k, v)
        self.config.setdefault("presence", {"actif": True, "paroles_actives": True})
        self.config.setdefault("paroles", list(PAROLES_DEFAUT))
        self.config.setdefault("boutique", {})
        for k, v in CONFIG_DEFAUT["boutique"].items():
            self.config["boutique"].setdefault(k, v)
        if not str(self.config.get("mot_de_passe_prof", "")).startswith("pbkdf2$"):
            # avant la 2.11 : mot de passe en clair dans config.json → remplacé par son empreinte
            self.config["mot_de_passe_prof"] = hacher_mdp(self.config.get("mot_de_passe_prof") or CONFIG_DEFAUT["mot_de_passe_prof"])
            ecrire_json(F_CONFIG, self.config)
        if not os.path.exists(F_CONTENU) and os.path.exists(CONTENU_DEFAUT):
            with open(CONTENU_DEFAUT, encoding="utf-8") as f:
                ecrire_json(F_CONTENU, json.load(f))
        self.config.setdefault("cartes_ouvertes", list(CONFIG_DEFAUT["cartes_ouvertes"]))
        # classes de l'enseignant (6e A, 6e B…) : chacune a ses cartes ouvertes ; un élève sans classe suit « cartes_ouvertes »
        self.config.setdefault("groupes", [])
        self.config.setdefault("progression_lineaire", True)
        self.config.setdefault("maj_postes", True)
        self.contenu = lire_json(F_CONTENU, {"zones": []})
        self.migrer_contenu()
        self.eleves = lire_json(F_ELEVES, {"eleves": {}})
        for e in list(self.eleves["eleves"].values()) + [self.eleves.get("prof") or {}]:
            av = (e.get("heros") or {}).get("avatar") or {}
            if av.get("familier") == "agneau":      # 2.9 : l'agneau de la fable n'existe plus
                av["familier"] = "aucun"
        migres = [migrer_verrou(e, self.contenu) for e in self.eleves["eleves"].values()]
        migres += [migrer_familiers(e) for e in list(self.eleves["eleves"].values()) + [self.eleves.get("prof") or {}] if e]
        for e in self.eleves["eleves"].values():   # fiches anciennes : champs apparus depuis leur création
            completer(e, ELEVE_VIDE)
        if self.eleves.get("prof"):
            completer(self.eleves["prof"], ELEVE_VIDE)
        if any(m is not None for m in migres):
            ecrire_json(F_ELEVES, self.eleves)
        self.village = lire_json(F_VILLAGE, None)
        if not isinstance(self.village, list):
            self.village = copy.deepcopy(VILLAGE_DEFAUT)
        elif migrer_village(self.village):
            ecrire_json(F_VILLAGE, self.village)
        self.voix = lire_json(F_VOIX, {})
        self.signalements = lire_json(F_SIGNALEMENTS, {})
        self.questions = {}   # zone_id -> [questions]
        self.erreurs_contenu = {}
        self.reindexer()
        self.jetons_eleves = {}
        self.jetons_prof = set()
        self.combats = {}

    def migrer_contenu(self):
        """Installations antérieures : ajoute les nouvelles zones par défaut et range chaque zone sur une carte,
        sans toucher aux zones modifiées ou créées par l'enseignant."""
        c = self.contenu
        if c.get("version", 1) >= VERSION_CONTENU:
            return
        if c.get("version", 1) < 6:
            sauvegardes.faire("avant-mise-a-jour")
            migrer_questions(c)
        defaut = lire_json(CONTENU_DEFAUT, {"zones": []}) if os.path.exists(CONTENU_DEFAUT) else {"zones": []}
        par_id = {z["id"]: z for z in defaut.get("zones", [])}
        # 2.3 : les zones fournies que l'enseignant n'a pas modifiées reçoivent les nouvelles questions
        for z in c["zones"]:
            d = par_id.get(z["id"])
            if d and empreinte_texte(z.get("texte")) in d.get("empreintes", []):
                z["texte"] = d.get("texte", "")
        for z in [z for z in c["zones"] if z["id"] in ZONES_RETIREES]:
            supprimer_medias(z)
            c["zones"].remove(z)
        for z in c["zones"]:
            z["prerequis"] = [p for p in z.get("prerequis", []) if p not in ZONES_RETIREES]
        presents = {z["id"] for z in c["zones"]}
        for z in c["zones"]:
            if not z.get("carte") and z["id"] in par_id:
                z["carte"] = par_id[z["id"]].get("carte", "village")
        for z in defaut.get("zones", []):
            if z["id"] not in presents and z["id"] not in ZONES_RETIREES:
                c["zones"].append(z)
        for z in c["zones"]:
            if z.get("carte") not in IDS_CARTES:
                z["carte"] = carte_par_region(z.get("region", ""))
        c["version"] = VERSION_CONTENU
        ecrire_json(F_CONTENU, c)

    def groupe(self, gid):
        for g in self.config.get("groupes", []):
            if g["id"] == gid:
                return g
        return None

    def carte_ouverte(self, cid, e=None):
        """Une carte est ouverte pour la classe de l'élève (ou, sans classe, selon la liste générale)."""
        if cid == "village" or (e and e.get("prof")):
            return True
        g = self.groupe(e.get("groupe")) if e else None
        return cid in (g["cartes_ouvertes"] if g else self.config.get("cartes_ouvertes", []))

    def reindexer(self):
        self.questions, self.erreurs_contenu = {}, {}
        for z in self.contenu["zones"]:
            qs, errs = parser_zone(z)
            self.questions[z["id"]] = qs
            if errs:
                self.erreurs_contenu[z["id"]] = errs

    def zone(self, zid):
        for z in self.contenu["zones"]:
            if z["id"] == zid:
                return z
        return None

    def q_par_id(self, qid):
        zid = qid.split(":")[0]
        for q in self.questions.get(zid, []):
            if q["id"] == qid:
                return q
        return None

    def sauver_eleves(self):
        ecrire_json(F_ELEVES, self.eleves)

    def sauver_village(self):
        ecrire_json(F_VILLAGE, self.village)

    def interaction(self, iid):
        for it in self.village:
            if it["id"] == iid:
                return it
        return None

    def sauver_signalements(self):
        ecrire_json(F_SIGNALEMENTS, self.signalements)

    def sauver_contenu(self):
        ecrire_json(F_CONTENU, self.contenu)

    def sauver_config(self):
        ecrire_json(F_CONFIG, self.config)


def journaliser(entree):
    with open(F_JOURNAL, "a", encoding="utf-8") as f:
        f.write(json.dumps(entree, ensure_ascii=False) + "\n")


def lire_journal():
    res = []
    if os.path.exists(F_JOURNAL):
        with open(F_JOURNAL, encoding="utf-8") as f:
            for ligne in f:
                try:
                    res.append(json.loads(ligne))
                except ValueError:
                    pass
    return res
