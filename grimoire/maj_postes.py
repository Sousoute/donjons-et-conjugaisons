"""Mise à jour des postes élèves depuis le poste du professeur.

L'application du professeur passe au serveur le chemin de sa propre AppImage (GRIMOIRE_APPIMAGE).
Les postes élèves demandent /api/app : si la version du serveur est plus récente que la leur, ils
téléchargent /app/Donjons-et-Conjugaisons.AppImage en arrière-plan (reprise possible : en-tête Range),
vérifient l'empreinte SHA-256 et installent la nouvelle version pour le prochain lancement.
Deux postes au plus téléchargent en même temps (Wi-Fi faible) : les autres patientent (503 + Retry-After).
Le tableau des postes reste en mémoire (nom du PC, version) : aucune donnée d'élève.
"""
import hashlib
import os
import re
import threading
import time

from . import partage
from .config import VERSION_JEU

CHEMIN_APP = "/app/Donjons-et-Conjugaisons.AppImage"
ENVOIS_SIMULTANES = 2
BLOC = 1 << 20

_emprise = threading.BoundedSemaphore(ENVOIS_SIMULTANES)
_verrou = threading.Lock()
_empreinte = {"cle": None, "sha256": None, "calcul": False}
_postes = {}          # « ip|nom du PC » → {poste, ip, version, etat, vu}
ETATS_POSTE = ("verification", "attente", "telechargement", "prete", "a-jour", "erreur")


def fichier_app():
    f = os.environ.get("GRIMOIRE_APPIMAGE") or ""
    return f if f and os.path.isfile(f) else None


def actif():
    return partage.ETAT.config.get("maj_postes", True) is not False


def _calculer(f, cle):
    h = hashlib.sha256()
    try:
        with open(f, "rb") as fh:
            for bloc in iter(lambda: fh.read(BLOC), b""):
                h.update(bloc)
        res = h.hexdigest()
    except OSError:
        res = None
    with _verrou:
        _empreinte["calcul"] = False
        if _empreinte["cle"] == cle:
            _empreinte["sha256"] = res


def empreinte(attendre=False):
    """SHA-256 de l'AppImage, calculé une fois en arrière-plan (≈ 1 s pour 120 Mo)."""
    f = fichier_app()
    if not f:
        return None
    st = os.stat(f)
    cle = (f, st.st_size, st.st_mtime_ns)
    with _verrou:
        if _empreinte["cle"] != cle:
            _empreinte.update(cle=cle, sha256=None, calcul=False)
        if _empreinte["sha256"] or _empreinte["calcul"]:
            lancer = False
        else:
            _empreinte["calcul"] = lancer = True
    if lancer:
        t = threading.Thread(target=_calculer, args=(f, cle), daemon=True)
        t.start()
        if attendre:
            t.join()
    return _empreinte["sha256"]


def info(ip=None, q=None):
    """Réponse de /api/app ; enregistre au passage le poste qui demande."""
    q = q or {}
    if ip and q.get("poste"):
        noter_poste(ip, q.get("poste"), q.get("v"), q.get("etat"))
    f = fichier_app()
    if not f or not actif():
        return {"version": VERSION_JEU, "disponible": False,
                "raison": "desactivee" if f else "sans-appimage"}
    return {"version": VERSION_JEU, "disponible": True, "taille": os.path.getsize(f),
            "sha256": empreinte(), "chemin": CHEMIN_APP}


def noter_poste(ip, poste, version, etat):
    poste = re.sub(r"[^\w.\- ]", "", str(poste or ""))[:40] or ip
    version = re.sub(r"[^0-9.]", "", str(version or ""))[:16]
    etat = etat if etat in ETATS_POSTE else "verification"
    with _verrou:
        _postes[ip + "|" + poste] = {"poste": poste, "ip": ip, "version": version, "etat": etat, "vu": time.time()}


def postes():
    """Postes vus depuis le lancement du serveur (les plus récents d'abord)."""
    with _verrou:
        l = sorted(_postes.values(), key=lambda p: -p["vu"])
    return [dict(p, il_y_a=int(time.time() - p["vu"])) for p in l]


def _intervalle(entete, taille):
    """En-tête Range « bytes=N- » ou « bytes=N-M » → (début, fin incluse) ; None si absent ou illisible."""
    m = re.fullmatch(r"bytes=(\d+)-(\d*)", (entete or "").strip())
    if not m:
        return None
    debut = int(m.group(1))
    fin = int(m.group(2)) if m.group(2) else taille - 1
    if debut >= taille or fin < debut:
        return False
    return debut, min(fin, taille - 1)


def envoyer_app(h):
    """Envoie l'AppImage (ou un morceau) au gestionnaire HTTP h, sans la charger en mémoire."""
    f = fichier_app()
    if not f or not actif():
        return h.envoyer(404, "Introuvable", "text/plain; charset=utf-8")
    if not _emprise.acquire(blocking=False):
        return h.envoyer(503, {"erreur": "le serveur envoie déjà la mise à jour à d'autres postes"},
                         extra={"Retry-After": "20"})
    try:
        taille = os.path.getsize(f)
        r = _intervalle(h.headers.get("Range"), taille)
        if r is False:
            return h.envoyer(416, "", "text/plain; charset=utf-8", {"Content-Range": "bytes */%d" % taille})
        debut, fin = r or (0, taille - 1)
        h.send_response(206 if r else 200)
        h.send_header("Content-Type", "application/octet-stream")
        h.send_header("Content-Length", str(fin - debut + 1))
        h.send_header("Accept-Ranges", "bytes")
        h.send_header("Cache-Control", "no-store")
        h.send_header("X-Version", VERSION_JEU)
        if r:
            h.send_header("Content-Range", "bytes %d-%d/%d" % (debut, fin, taille))
        h.end_headers()
        reste = fin - debut + 1
        with open(f, "rb") as fh:
            fh.seek(debut)
            while reste > 0:
                bloc = fh.read(min(BLOC, reste))
                if not bloc:
                    break
                h.wfile.write(bloc)
                reste -= len(bloc)
    except (BrokenPipeError, ConnectionResetError):
        pass            # le poste a coupé (Wi-Fi) : il reprendra où il en était
    finally:
        _emprise.release()
