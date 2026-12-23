"""Sauvegardes des données de la classe.

Deux niveaux :
  - chaque jour, sur ce poste : un petit fichier (élèves, réglages, questions, journal), gardé 30 jours.
    Il protège d'une erreur de manipulation ou d'un fichier abîmé, PAS d'une panne de disque ;
  - sur une clé USB, à la demande puis automatiquement tous les jours où la clé est branchée : la copie complète,
    images, musiques et voix comprises.
Les fichiers sont des .zip ordinaires : on peut les ouvrir sans le jeu."""
import glob
import json
import os
import re
import shutil
import threading
import time
import zipfile

from . import partage
from .config import (DONNEES, F_CONFIG, F_CONTENU, F_ELEVES, F_JOURNAL, F_SIGNALEMENTS, F_VILLAGE, F_VOIX, SAUVEGARDES,
                     VERROU, VERSION_JEU)
from .outils import ErreurAPI, aujourdhui, ecrire_json, lire_json

FICHIERS = {os.path.basename(f): f for f in (F_ELEVES, F_CONFIG, F_CONTENU, F_JOURNAL, F_VILLAGE, F_VOIX, F_SIGNALEMENTS)}
MEDIA = re.compile(r"(medias|sons)/[A-Za-z0-9_\-][A-Za-z0-9_.\-]*")
DOSSIER_CLE = "Donjons et Conjugaisons - sauvegardes"
F_SUIVI = os.path.join(SAUVEGARDES, "derniere_copie.json")
GARDER = {"jour": 30, "autre": 15, "cle": 5}
COPIE = {"en_cours": False, "fait": 0, "total": 0, "erreur": "", "cle": ""}     # état de la copie sur clé


def _donnees():
    """Contenu des petits fichiers, lu d'un bloc : tous datent du même instant."""
    with VERROU:
        res = {}
        for nom, f in FICHIERS.items():
            if os.path.exists(f):
                with open(f, "rb") as fh:
                    res[nom] = fh.read()
        return res


def _resume(donnees):
    try:
        n = len(json.loads(donnees.get("eleves.json", b"{}")).get("eleves", {}))
    except ValueError:
        n = 0
    return json.dumps({"eleves": n, "reponses": donnees.get("journal.jsonl", b"").count(b"\n"), "version": VERSION_JEU}).encode()


def _ecrire(chemin, donnees, medias=(), avancement=None):
    """Écrit le .zip à côté puis le renomme : une coupure ne laisse jamais une sauvegarde à moitié écrite."""
    os.makedirs(os.path.dirname(chemin), exist_ok=True)
    tmp = chemin + ".tmp"
    try:
        with zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as z:
            z.comment = _resume(donnees)
            for nom, octets in donnees.items():
                z.writestr(nom, octets)
            for f in medias:
                try:
                    z.write(f, os.path.relpath(f, DONNEES), zipfile.ZIP_STORED)       # déjà compressés
                except FileNotFoundError:
                    pass                                                             # retiré entre-temps
                if avancement:
                    avancement(f)
        with open(tmp, "rb") as fh:
            os.fsync(fh.fileno())
        with zipfile.ZipFile(tmp) as z:
            if z.testzip():
                raise OSError("la copie relue est abîmée")
        os.replace(tmp, chemin)
    finally:
        if os.path.exists(tmp):
            os.remove(tmp)


def _elaguer(dossier, motif, garder):
    for f in sorted(glob.glob(os.path.join(glob.escape(dossier), motif)))[:-garder]:
        os.remove(f)


def quotidienne():
    """Sauvegarde du jour, refaite si les données ont changé. Ne doit jamais empêcher le jeu de démarrer."""
    try:
        if not os.path.exists(F_ELEVES):
            return False
        chemin = os.path.join(SAUVEGARDES, "sauvegarde_%s.zip" % aujourdhui())
        if os.path.exists(chemin) and all(os.path.getmtime(f) <= os.path.getmtime(chemin) for f in FICHIERS.values() if os.path.exists(f)):
            return False
        _ecrire(chemin, _donnees())
        _elaguer(SAUVEGARDES, "sauvegarde_????-??-??.zip", GARDER["jour"])
        return True
    except (OSError, zipfile.BadZipFile) as ex:
        print("[grimoire] ⚠ Sauvegarde du jour impossible : %s" % ex, flush=True)
        return False


def faire(motif):
    """Sauvegarde ponctuelle, avant une opération qui efface ou remplace des données."""
    if not os.path.exists(F_ELEVES):
        return None
    nom = "sauvegarde_%s_%s.zip" % (time.strftime("%Y-%m-%d_%Hh%Mm%S"), motif)
    _ecrire(os.path.join(SAUVEGARDES, nom), _donnees())
    _elaguer(SAUVEGARDES, "sauvegarde_????-??-??_*.zip", GARDER["autre"])
    return nom


# ---------------------------------------------------------------- clés USB
def cles():
    """Supports amovibles branchés et accessibles en écriture : [{"nom", "chemin", "connue"}]."""
    forces = os.environ.get("GRIMOIRE_CLES")             # tests
    if forces is not None:
        dossiers = [d for d in forces.split(os.pathsep) if d and os.path.isdir(d)]
    else:
        dossiers = [d for m in ("/media/*/*", "/run/media/*/*", "/media/*") for d in glob.glob(m) if os.path.ismount(d)]
    res = {}
    for d in dossiers:
        if os.access(d, os.W_OK):
            res[os.path.realpath(d)] = {"nom": os.path.basename(d.rstrip("/")) or d, "chemin": d,
                                        "connue": os.path.isdir(os.path.join(d, DOSSIER_CLE))}
    return sorted(res.values(), key=lambda c: c["nom"].lower())


def _medias():
    return [f for d in ("medias", "sons") for f in sorted(glob.glob(os.path.join(glob.escape(DONNEES), d, "*")))
            if os.path.isfile(f) and MEDIA.fullmatch(os.path.relpath(f, DONNEES))]


def _copier(cle):
    try:
        donnees, medias = _donnees(), _medias()
        taille = sum(os.path.getsize(f) for f in medias) + sum(map(len, donnees.values()))
        COPIE["total"] = max(1, taille)
        if shutil.disk_usage(cle["chemin"]).free < taille + 5_000_000:
            raise OSError("pas assez de place sur la clé (il faut %d Mo)" % (taille // 1_000_000 + 5))

        def avance(f):
            COPIE["fait"] += os.path.getsize(f) if os.path.exists(f) else 0
        dossier = os.path.join(cle["chemin"], DOSSIER_CLE)
        _ecrire(os.path.join(dossier, "complete_%s.zip" % aujourdhui()), donnees, medias, avance)
        _elaguer(dossier, "complete_????-??-??.zip", GARDER["cle"])
        if hasattr(os, "sync"):
            os.sync()                                    # la clé peut être retirée sans perdre la copie
        os.makedirs(SAUVEGARDES, exist_ok=True)
        ecrire_json(F_SUIVI, {"jour": aujourdhui(), "cle": cle["nom"]})
    except (OSError, zipfile.BadZipFile) as ex:
        COPIE["erreur"] = "Copie sur la clé impossible : %s" % ex
    finally:
        COPIE["en_cours"] = False


def copier_sur_cle(chemin, attendre=False):
    cle = next((c for c in cles() if c["chemin"] == chemin), None)
    if not cle:
        raise ErreurAPI("cette clé n'est plus branchée")
    if COPIE["en_cours"]:
        raise ErreurAPI("une copie est déjà en cours")
    COPIE.update(en_cours=True, fait=0, total=1, erreur="", cle=cle["nom"])
    t = threading.Thread(target=_copier, args=(cle,), daemon=True)      # hors du verrou : les élèves continuent de jouer
    t.start()
    if attendre:
        t.join()


def surveiller():
    """Tourne en arrière-plan : sauvegarde du jour toutes les 30 minutes si quelque chose a changé, et copie
    quotidienne sur une clé déjà utilisée pour ça, dès qu'elle est branchée."""
    dernier = time.time()
    while True:
        time.sleep(60)
        try:
            if time.time() - dernier > 1800:
                dernier = time.time()
                quotidienne()
            if not COPIE["en_cours"]:
                for c in cles():
                    if c["connue"] and not os.path.exists(os.path.join(c["chemin"], DOSSIER_CLE, "complete_%s.zip" % aujourdhui())):
                        copier_sur_cle(c["chemin"], attendre=True)
        except Exception as ex:          # pragma: no cover  (la surveillance ne doit pas s'arrêter)
            print("[grimoire] ⚠ Surveillance des sauvegardes : %s" % ex, flush=True)
            time.sleep(600)


# ---------------------------------------------------------------- enseignant
def _jours_depuis_copie():
    s = lire_json(F_SUIVI, None)
    if not s:
        return None
    return max(0, round((time.mktime(time.strptime(aujourdhui(), "%Y-%m-%d")) - time.mktime(time.strptime(s["jour"], "%Y-%m-%d"))) / 86400))


def alerte():
    """Vrai s'il y a des élèves et aucune copie hors de ce poste depuis deux semaines."""
    j = _jours_depuis_copie()
    return bool(partage.ETAT.eleves["eleves"]) and (j is None or j > 14)


def _decrire(f, source):
    d = {"nom": os.path.basename(f), "source": source, "taille": os.path.getsize(f), "t": os.path.getmtime(f)}
    try:
        with zipfile.ZipFile(f) as z:
            d.update(json.loads(z.comment or b"{}"))
    except (OSError, ValueError, zipfile.BadZipFile):
        d["abimee"] = True
    return d


def etat(d=None):
    suivi = lire_json(F_SUIVI, None)
    liste = [_decrire(f, "") for f in glob.glob(os.path.join(glob.escape(SAUVEGARDES), "sauvegarde_*.zip"))]
    for c in cles():
        liste += [_decrire(f, c["chemin"]) for f in glob.glob(os.path.join(glob.escape(c["chemin"]), DOSSIER_CLE, "complete_*.zip"))]
    liste.sort(key=lambda x: -x["t"])
    return {"liste": liste, "cles": cles(), "copie": dict(COPIE), "derniere": suivi, "jours": _jours_depuis_copie(),
            "alerte": alerte(), "dossier": SAUVEGARDES}


def sauver_maintenant(d):
    faire("manuelle")
    return etat()


def copier(d):
    copier_sur_cle(str(d.get("chemin") or ""))
    return etat()


def restaurer(d):
    """Remet les données d'une sauvegarde. L'état actuel est d'abord mis de côté ; le mot de passe enseignant ne change pas."""
    from .etat import Etat                      # import différé : etat.py dépend de ce module
    choisie = next((s for s in etat()["liste"] if s["nom"] == d.get("nom") and s["source"] == (d.get("source") or "")), None)
    if not choisie:
        raise ErreurAPI("sauvegarde introuvable")
    chemin = os.path.join(choisie["source"], DOSSIER_CLE, choisie["nom"]) if choisie["source"] else os.path.join(SAUVEGARDES, choisie["nom"])
    try:
        with zipfile.ZipFile(chemin) as z:
            if z.testzip():
                raise zipfile.BadZipFile
            noms = z.namelist()
            donnees = {n: z.read(n) for n in noms if n in FICHIERS}
            for n, octets in donnees.items():                     # tout est vérifié avant d'écrire quoi que ce soit
                if n.endswith(".json"):
                    json.loads(octets.decode("utf-8"))
            if "eleves.json" not in donnees or "contenu.json" not in donnees:
                raise ValueError
    except (OSError, ValueError, zipfile.BadZipFile):
        raise ErreurAPI("cette sauvegarde est abîmée : rien n'a été modifié")
    mdp = partage.ETAT.config["mot_de_passe_prof"]
    faire("avant-restauration")
    with zipfile.ZipFile(chemin) as z:
        for n in noms:
            if MEDIA.fullmatch(n):
                os.makedirs(os.path.dirname(os.path.join(DONNEES, n)), exist_ok=True)
                with z.open(n) as src, open(os.path.join(DONNEES, n), "wb") as dst:
                    shutil.copyfileobj(src, dst)
    for nom, f in FICHIERS.items():
        if nom in donnees:
            with open(f + ".tmp", "wb") as fh:
                fh.write(donnees[nom])
                fh.flush()
                os.fsync(fh.fileno())
            os.replace(f + ".tmp", f)
        elif os.path.exists(f):
            os.remove(f)                        # n'existait pas encore à cette date
        if os.path.exists(f + ".prec"):
            os.remove(f + ".prec")
    ancien = partage.ETAT
    neuf = Etat()
    neuf.config["mot_de_passe_prof"] = mdp
    neuf.sauver_config()
    neuf.jetons_prof, neuf.jetons_eleves = ancien.jetons_prof, ancien.jetons_eleves
    partage.ETAT = neuf
    return dict(etat(), ok=True, eleves=len(neuf.eleves["eleves"]))
