"""Espace enseignant : lieux, questions, cartes, sons et images."""
import base64
import os
import re

from . import partage
from .cartes import CARTES, IDS_CARTES, TEXTES_CARTE, carte_de, cartes_def
from .config import MEDIAS, NOMS_SONS, SONS, TAILLE_MAX_IMAGE, TAILLE_MAX_SON
from .grammaire import CLASSES, parser_zone
from .medias import est_mp3, etat_sons, fichier_media, fichier_musique_carte, supprimer_medias, type_image
from .eleves import cartes_publiques
from .outils import ErreurAPI, entier, maintenant, norm

def son(d):
    nom = d.get("nom")
    if nom not in NOMS_SONS:
        raise ErreurAPI("son inconnu")
    f = os.path.join(SONS, nom + ".mp3")
    if d.get("supprimer"):
        if os.path.isfile(f):
            os.remove(f)
        return {"ok": True, "sons": etat_sons()}
    try:
        b = base64.b64decode(str(d.get("donnees") or ""), validate=True)
    except ValueError:
        raise ErreurAPI("fichier illisible")
    if not b:
        raise ErreurAPI("fichier vide")
    if len(b) > TAILLE_MAX_SON:
        raise ErreurAPI("fichier trop gros (20 Mo maximum)")
    if not est_mp3(b):
        raise ErreurAPI("ce fichier n'est pas un MP3")
    os.makedirs(SONS, exist_ok=True)
    tmp = f + ".tmp"
    with open(tmp, "wb") as fh:
        fh.write(b)
    os.replace(tmp, f)
    return {"ok": True, "sons": etat_sons()}


def zone(d):
    zin = d.get("zone") or {}
    zid = re.sub(r"[^a-z0-9\-]", "", str(zin.get("id", "")).lower())
    if not zid:
        raise ErreurAPI("identifiant de zone manquant (lettres, chiffres, tirets)")
    if zid == "raid":
        raise ErreurAPI("« raid » est réservé au boss du raid : choisissez un autre identifiant")
    if zin.get("type") not in ("donjon", "gardien", "boss", "boss_lecon"):
        raise ErreurAPI("type de zone invalide")
    ancien = partage.ETAT.zone(zid)
    # le lieu est préparé sur une copie : une valeur refusée ne laisse pas un lieu à moitié créé
    z = dict(ancien) if ancien else {"id": zid, "nom": zid}
    for k in ("nom", "type", "region", "description", "notion", "texte"):
        if k in zin:
            z[k] = str(zin[k])
    z["nom"] = z["nom"].strip()[:60] or zid
    z["carte"] = zin.get("carte") if zin.get("carte") in IDS_CARTES else z.get("carte", "village")
    z["pv"] = entier(zin.get("pv", z.get("pv", 100)), "PV du monstre", 10, 5000)
    z["tentatives"] = entier(zin.get("tentatives", z.get("tentatives", 2)), "tentatives", 1, 99)
    # niveau du monstre : 0 ou vide = automatique (selon la carte et la place du lieu)
    niv = zin.get("niveau", z.get("niveau"))
    niv = entier(niv, "niveau du monstre", 0, 100) if niv not in (None, "") else 0
    if niv:
        z["niveau"] = niv
    else:
        z.pop("niveau", None)
    prerequis = zin.get("prerequis", z.get("prerequis", []))
    z["prerequis"] = [p for p in (prerequis if isinstance(prerequis, list) else [])
                      if isinstance(p, str) and partage.ETAT.zone(p) and p != zid]
    choix = zin.get("choix_classes", z.get("choix_classes", []))
    z["choix_classes"] = [c for c in (choix if isinstance(choix, list) else []) if c in CLASSES]
    m = zin.get("monstre") or z.get("monstre") or {}
    if not isinstance(m, dict):
        m = {}
    z["monstre"] = {"type": str(m.get("type", "slime")), "nom": str(m.get("nom", "Monstre"))[:40],
                    "couleur": str(m.get("couleur", "#6ab04c"))[:9]}
    zones = partage.ETAT.contenu["zones"]
    if ancien:
        zones[zones.index(ancien)] = z
    else:
        zones.append(z)
    partage.ETAT.sauver_contenu()
    partage.ETAT.reindexer()
    return {"ok": True, "nb_questions": len(partage.ETAT.questions.get(zid, [])),
            "erreurs": partage.ETAT.erreurs_contenu.get(zid, [])}


def zone_verifier(d):
    # Lecture des questions sans rien enregistrer : l'éditeur signale les lignes illisibles au fil de la frappe.
    zin = d.get("zone") or {}
    essai = {"id": "essai", "texte": str(zin.get("texte", "")), "notion": str(zin.get("notion", "")),
             "choix_classes": [c for c in zin.get("choix_classes", []) if c in CLASSES]}
    qs, errs = parser_zone(essai)
    return {"ok": True, "nb_questions": len(qs), "erreurs": errs, "classes": CLASSES}


def carte_textes(d):
    cid = d.get("carte")
    if cid not in IDS_CARTES:
        raise ErreurAPI("carte inconnue")
    defaut = next(c for c in CARTES if c["id"] == cid)
    perso = partage.ETAT.config.setdefault("cartes_textes", {})
    entree = dict(perso.get(cid) or {})
    for k, lim in TEXTES_CARTE.items():
        if k not in d:
            continue
        v = re.sub(r"\s+", " ", str(d.get(k) or "")).strip()
        if len(v) > lim:
            raise ErreurAPI("texte trop long (%d caractères maximum)" % lim)
        if k == "lecon" and cid == "village":
            continue
        if not v or v == defaut.get(k, ""):
            entree.pop(k, None)      # vide = retour au texte d'origine
        else:
            entree[k] = v
    noms = {norm(c["nom"]) for c in cartes_def() if c["id"] != cid}
    if entree.get("nom") and norm(entree["nom"]) in noms:
        raise ErreurAPI("une autre carte porte déjà ce nom")
    if entree:
        perso[cid] = entree
    else:
        perso.pop(cid, None)
    partage.ETAT.sauver_config()
    return {"ok": True, "cartes": cartes_publiques(prof=True)}


def media(d):
    # le boss du raid garde son image et sa musique dans les réglages (identifiant réservé « raid »)
    raid_ = d.get("zone") == "raid"
    z = dict(partage.ETAT.config["raid"], id="raid") if raid_ else partage.ETAT.zone(d.get("zone"))
    sorte = d.get("sorte")
    if z is None:
        raise ErreurAPI("enregistrez d'abord la zone")
    if sorte not in ("image", "musique"):
        raise ErreurAPI("type de fichier inconnu")
    ancien = z.get(sorte)

    def effacer_ancien():
        if ancien:
            f = fichier_media(z["id"], sorte, ancien.get("ext"))
            if os.path.isfile(f):
                os.remove(f)
            z.pop(sorte, None)
    if d.get("supprimer"):
        effacer_ancien()
    else:
        try:
            b = base64.b64decode(str(d.get("donnees") or ""), validate=True)
        except ValueError:
            raise ErreurAPI("fichier illisible")
        if not b:
            raise ErreurAPI("fichier vide")
        if sorte == "image":
            ext = type_image(b)
            if not ext:
                raise ErreurAPI("image non reconnue (PNG, JPEG, GIF ou WebP)")
            if len(b) > TAILLE_MAX_IMAGE:
                raise ErreurAPI("image trop grosse (5 Mo maximum)")
        else:
            ext = "mp3"
            if not est_mp3(b):
                raise ErreurAPI("ce fichier n'est pas un MP3")
            if len(b) > TAILLE_MAX_SON:
                raise ErreurAPI("fichier trop gros (20 Mo maximum)")
        effacer_ancien()     # seulement maintenant : un fichier refusé ne fait rien perdre
        os.makedirs(MEDIAS, exist_ok=True)
        f = fichier_media(z["id"], sorte, ext)
        with open(f + ".tmp", "wb") as fh:
            fh.write(b)
        os.replace(f + ".tmp", f)
        z[sorte] = {"ext": ext, "v": int(maintenant())}
    if raid_:
        r = partage.ETAT.config["raid"]
        for k in ("image", "musique"):
            if z.get(k):
                r[k] = z[k]
            else:
                r.pop(k, None)
        partage.ETAT.sauver_config()
    else:
        partage.ETAT.sauver_contenu()
    return {"ok": True, "image": z.get("image"), "musique": z.get("musique")}


def zones_pv(d):
    carte = d.get("carte")
    pv = {cle: entier(d[cle], "PV", 10, 5000) for cle in ("pv_boss", "pv_donjon") if d.get(cle)}   # vérifiés d'abord
    n = 0
    for z in partage.ETAT.contenu["zones"]:
        if carte and carte_de(z) != carte:
            continue
        cle = "pv_boss" if z["type"] in ("boss", "boss_lecon") else "pv_donjon"
        if cle in pv:
            z["pv"] = pv[cle]
            n += 1
    partage.ETAT.sauver_contenu()
    return {"ok": True, "n": n}


def carte_musique(d):
    cid = d.get("carte")
    if cid not in IDS_CARTES:
        raise ErreurAPI("carte inconnue")
    mus = partage.ETAT.config.setdefault("musiques_cartes", {})
    f = fichier_musique_carte(cid)
    if d.get("supprimer"):
        if os.path.isfile(f):
            os.remove(f)
        mus.pop(cid, None)
    else:
        try:
            b = base64.b64decode(str(d.get("donnees") or ""), validate=True)
        except ValueError:
            raise ErreurAPI("fichier illisible")
        if not b:
            raise ErreurAPI("fichier vide")
        if not est_mp3(b):
            raise ErreurAPI("ce fichier n'est pas un MP3")
        if len(b) > TAILLE_MAX_SON:
            raise ErreurAPI("fichier trop gros (20 Mo maximum)")
        os.makedirs(MEDIAS, exist_ok=True)
        with open(f + ".tmp", "wb") as fh:
            fh.write(b)
        os.replace(f + ".tmp", f)     # l'ancien fichier n'est remplacé qu'une fois le nouveau validé
        mus[cid] = {"v": int(maintenant())}
    partage.ETAT.sauver_config()
    return {"ok": True, "cartes": cartes_publiques(prof=True)}


def cartes(d):
    gid = d.get("groupe")
    if d.get("carte"):                # une seule carte, ouverte ou scellée, sans toucher aux autres
        cid = d["carte"]
        if cid not in IDS_CARTES or cid == "village":
            raise ErreurAPI("carte inconnue")
        if gid and gid != "*" and not partage.ETAT.groupe(gid):
            raise ErreurAPI("classe introuvable")
        cibles = [partage.ETAT.config["cartes_ouvertes"]] if not gid or gid == "*" else []
        cibles += [g["cartes_ouvertes"] for g in partage.ETAT.config.get("groupes", []) if gid == "*" or g["id"] == gid]
        for liste in cibles:
            if d.get("ouverte") and cid not in liste:
                liste.append(cid)
            elif not d.get("ouverte") and cid in liste:
                liste.remove(cid)
            liste.sort(key=IDS_CARTES.index)
        partage.ETAT.sauver_config()
        return {"ok": True, "cartes": cartes_publiques(prof=True)}
    ouvertes = [c for c in d.get("ouvertes", []) if c in IDS_CARTES and c != "village"]
    liste = [c for c in IDS_CARTES if c in ouvertes]
    if gid and gid != "*":            # une seule classe
        g = partage.ETAT.groupe(gid)
        if not g:
            raise ErreurAPI("classe introuvable")
        g["cartes_ouvertes"] = liste
    else:                             # toutes les classes (et les élèves sans classe)
        partage.ETAT.config["cartes_ouvertes"] = liste
        if gid == "*":
            for g in partage.ETAT.config.get("groupes", []):
                g["cartes_ouvertes"] = list(liste)
    partage.ETAT.sauver_config()
    return {"ok": True, "cartes": cartes_publiques(prof=True)}


def zone_supprimer(d):
    for z in partage.ETAT.contenu["zones"]:
        if z["id"] == d.get("id"):
            supprimer_medias(z)
    partage.ETAT.contenu["zones"] = [z for z in partage.ETAT.contenu["zones"] if z["id"] != d.get("id")]
    for z in partage.ETAT.contenu["zones"]:
        z["prerequis"] = [p for p in z.get("prerequis", []) if p != d.get("id")]
    partage.ETAT.sauver_contenu()
    partage.ETAT.reindexer()
    return {"ok": True}


def zone_ordre(d):
    ids = [i for i in d.get("ids", []) if isinstance(i, str)] if isinstance(d.get("ids"), list) else []
    partage.ETAT.contenu["zones"].sort(key=lambda z: ids.index(z["id"]) if z["id"] in ids else 999)
    partage.ETAT.sauver_contenu()
    return {"ok": True}
