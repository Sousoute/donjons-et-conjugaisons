"""Lecture à voix haute : textes à enregistrer et enregistrements de l'enseignant."""
import base64
import os
import re
import time

from . import partage
from .cartes import CARTES, carte_de, cartes_def
from .config import F_VOIX, MEDIAS, TAILLE_MAX_VOIX
from .grammaire import texte_voix_question
from .medias import cle_voix, fichier_voix, type_voix
from .outils import ErreurAPI, ecrire_json
from .village import pages_dialogue

# --------------------------------------------------------------------------
#  Lecture à voix haute : l'enseignant enregistre sa voix pour une question, un mémo ou une page du village.
#  Un enregistrement est rattaché au TEXTE lu (empreinte) : si le texte change, l'ancienne voix ne s'applique plus.
# --------------------------------------------------------------------------

def textes_a_lire(cid):
    """Tous les textes d'une carte qui peuvent être lus à voix haute, rangés par rubrique."""
    c = next((c for c in cartes_def() if c["id"] == cid), None)
    if not c:
        raise ErreurAPI("carte inconnue")
    rubriques = []
    if c.get("memo"):
        rubriques.append({"titre": "📜 Mémo de la carte", "textes": [c["memo"]]})
    for z in partage.ETAT.contenu["zones"]:
        if carte_de(z) == cid and partage.ETAT.questions.get(z["id"]):
            rubriques.append({"titre": ("👑 " if z["type"] in ("boss", "boss_lecon") else "⚔ ") + z["nom"],
                              "textes": list(dict.fromkeys(texte_voix_question(q) for q in partage.ETAT.questions[z["id"]]))})
    if cid == "village":
        for it in partage.ETAT.village:
            t = pages_dialogue(it["texte"]) + ([it["question"]["enonce"]] if it.get("question") else [])
            rubriques.append({"titre": "🏘 " + it["nom"], "textes": t})
    for r in rubriques:
        r["textes"] = [{"texte": t, "cle": cle_voix(t), "voix": partage.ETAT.voix.get(cle_voix(t))} for t in r["textes"]]
    return rubriques


def toutes_cles_voix():
    return {t["cle"] for c in CARTES for r in textes_a_lire(c["id"]) for t in r["textes"]}


def voix_liste(d):
    return {"rubriques": textes_a_lire(str(d.get("carte", ""))),
            "orphelines": len(set(partage.ETAT.voix) - toutes_cles_voix())}


def voix_enregistrer(d):
    texte = re.sub(r"\s+", " ", str(d.get("texte") or "")).strip()
    if not texte or len(texte) > 2000:
        raise ErreurAPI("texte à lire manquant ou trop long")
    try:
        b = base64.b64decode(str(d.get("donnees") or ""), validate=True)
    except ValueError:
        raise ErreurAPI("enregistrement illisible")
    if not b:
        raise ErreurAPI("enregistrement vide")
    if len(b) > TAILLE_MAX_VOIX:
        raise ErreurAPI("enregistrement trop long (5 Mo maximum, environ 5 minutes)")
    ext = type_voix(b)
    if not ext:
        raise ErreurAPI("format audio non reconnu (MP3, OGG, WEBM ou WAV)")
    cle, ancien = cle_voix(texte), partage.ETAT.voix.get(cle_voix(texte))
    if ancien and os.path.isfile(fichier_voix(cle, ancien["ext"])):
        os.remove(fichier_voix(cle, ancien["ext"]))
    os.makedirs(MEDIAS, exist_ok=True)
    with open(fichier_voix(cle, ext) + ".tmp", "wb") as fh:
        fh.write(b)
    os.replace(fichier_voix(cle, ext) + ".tmp", fichier_voix(cle, ext))
    partage.ETAT.voix[cle] = {"v": int(time.time() * 1000), "ext": ext, "texte": texte[:120]}
    ecrire_json(F_VOIX, partage.ETAT.voix)
    return {"ok": True, "cle": cle, "voix": partage.ETAT.voix[cle]}


def voix_supprimer(d):
    cle = str(d.get("cle", ""))
    info = partage.ETAT.voix.pop(cle, None)
    if info and os.path.isfile(fichier_voix(cle, info["ext"])):
        os.remove(fichier_voix(cle, info["ext"]))
    ecrire_json(F_VOIX, partage.ETAT.voix)
    return {"ok": True}


def voix_nettoyer(d):
    utiles, n = toutes_cles_voix(), 0
    for cle in [k for k in partage.ETAT.voix if k not in utiles]:
        info = partage.ETAT.voix.pop(cle)
        if os.path.isfile(fichier_voix(cle, info["ext"])):
            os.remove(fichier_voix(cle, info["ext"]))
        n += 1
    ecrire_json(F_VOIX, partage.ETAT.voix)
    return {"ok": True, "supprimees": n}
