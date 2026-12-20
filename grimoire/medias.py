"""Fichiers déposés par l'enseignant : sons, images, musiques, voix ; liste copiée par les postes élèves."""
import hashlib
import os
import re

from . import partage
from .cartes import IDS_CARTES
from .config import MEDIAS, NOMS_SONS, SONS

def type_image(b):
    if b[:8] == b"\x89PNG\r\n\x1a\n":
        return "png"
    if b[:3] == b"\xff\xd8\xff":
        return "jpg"
    if b[:6] in (b"GIF87a", b"GIF89a"):
        return "gif"
    if b[:4] == b"RIFF" and b[8:12] == b"WEBP":
        return "webp"
    return None


TYPES_IMAGE = {"png": "image/png", "jpg": "image/jpeg", "gif": "image/gif", "webp": "image/webp"}


def fichier_media(zid, sorte, ext=None):
    if sorte == "musique":
        return os.path.join(MEDIAS, "mus-%s.mp3" % zid)
    return os.path.join(MEDIAS, "img-%s.%s" % (zid, ext))


def fichier_musique_carte(cid):
    return os.path.join(MEDIAS, "carte-%s.mp3" % cid)


def supprimer_medias(z):
    for sorte in ("image", "musique"):
        m = z.pop(sorte, None)
        if m:
            f = fichier_media(z["id"], sorte, m.get("ext"))
            if os.path.isfile(f):
                os.remove(f)


def etat_sons():
    """Sons déposés par l'enseignant : {nom: version} (la version change à chaque dépôt)."""
    res = {}
    for n in NOMS_SONS:
        f = os.path.join(SONS, n + ".mp3")
        if os.path.isfile(f):
            st = os.stat(f)
            res[n] = {"v": int(st.st_mtime), "taille": st.st_size}
    return res


def est_mp3(b):
    return b[:3] == b"ID3" or (len(b) > 1 and b[0] == 0xFF and (b[1] & 0xE0) == 0xE0)

TYPES_VOIX = {"webm": "audio/webm", "ogg": "audio/ogg", "mp3": "audio/mpeg", "wav": "audio/wav"}

def cle_voix(texte):
    return hashlib.sha1(re.sub(r"\s+", " ", str(texte or "")).strip().encode("utf-8")).hexdigest()[:16]


def fichier_voix(cle, ext):
    return os.path.join(MEDIAS, "voix-%s.%s" % (cle, ext))


def type_voix(b):
    if b[:4] == b"\x1a\x45\xdf\xa3":
        return "webm"
    if b[:4] == b"OggS":
        return "ogg"
    if b[:4] == b"RIFF" and b[8:12] == b"WAVE":
        return "wav"
    if est_mp3(b):
        return "mp3"
    return None


def url_voix(texte):
    info = partage.ETAT.voix.get(cle_voix(texte)) if texte else None
    return "/medias/voix-%s?v=%s" % (cle_voix(texte), info["v"]) if info else None

def fichier_son_village(iid):
    return os.path.join(MEDIAS, "vil-%s.mp3" % iid)

def liste_medias():
    """Tous les fichiers que le jeu peut demander, avec leur version.
    Les postes élèves en gardent une copie : sur un Wi-Fi faible, rien ne repasse par le réseau tant qu'un fichier ne change pas."""
    res = []
    for nom, info in etat_sons().items():
        if nom != "menu":           # la musique du menu ne sert pas dans le jeu (elle est déjà copiée à part)
            res.append({"chemin": "/sons/%s.mp3" % nom, "v": info["v"], "taille": info["taille"]})
    for cid, info in (partage.ETAT.config.get("musiques_cartes") or {}).items():
        f = fichier_musique_carte(cid)
        if cid in IDS_CARTES and os.path.isfile(f):
            res.append({"chemin": "/medias/carte-" + cid, "v": info["v"], "taille": os.path.getsize(f)})
    for cle, info in partage.ETAT.voix.items():
        f = fichier_voix(cle, info["ext"])
        if os.path.isfile(f):
            res.append({"chemin": "/medias/voix-" + cle, "v": info["v"], "taille": os.path.getsize(f)})
    for it in partage.ETAT.village:
        f = fichier_son_village(it["id"])
        if it.get("son") == "mp3" and it.get("son_v") and os.path.isfile(f):
            res.append({"chemin": "/medias/vil-" + it["id"], "v": it["son_v"], "taille": os.path.getsize(f)})
    for z in partage.ETAT.contenu["zones"] + [dict(partage.ETAT.config["raid"], id="raid")]:
        for sorte, prefixe in (("image", "img"), ("musique", "mus")):
            info = z.get(sorte)
            f = info and fichier_media(z["id"], sorte, info.get("ext"))
            if f and os.path.isfile(f):
                res.append({"chemin": "/medias/%s-%s" % (prefixe, z["id"]), "v": info["v"], "taille": os.path.getsize(f)})
    return res
