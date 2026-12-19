"""Espace enseignant : élèves, classes, profil professeur et réglages."""
import random
import re
import secrets

from . import partage
from .catalogue import AVATAR_DEFAUT, CATALOGUE
from .config import CONFIG_DEFAUT
from .eleves import ID_PROF, eleves_du_groupe, item_disponible, nom_groupe, nouvel_eleve, profil_prof
from .outils import ErreurAPI

def eleves_ajouter(d):
    el = partage.ETAT.eleves["eleves"]
    gid = d.get("groupe") or ""
    if gid and not partage.ETAT.groupe(gid):
        raise ErreurAPI("classe inconnue")
    # un même prénom peut exister dans deux classes différentes (l'élève choisit d'abord sa classe)
    existants = {e["pseudo"].lower() for e in eleves_du_groupe(gid)}
    ajoutes = []
    for pseudo in d.get("pseudos", []):
        pseudo = re.sub(r"\s+", " ", str(pseudo)).strip()[:24]
        if pseudo and pseudo.lower() not in existants:
            e = nouvel_eleve(pseudo)
            if gid:
                e["groupe"] = gid
            el[e["id"]] = e
            existants.add(pseudo.lower())
            ajoutes.append(pseudo)
    partage.ETAT.sauver_eleves()
    return {"ajoutes": ajoutes}


def profil_prof_remise_a_zero(d):
    e = profil_prof()
    neuf = nouvel_eleve("Professeur")
    neuf.update({"id": ID_PROF, "pin": "", "prof": True, "heros": e.get("heros") if d.get("garder_heros", True) else None})
    e.clear()
    e.update(neuf)
    partage.ETAT.sauver_eleves()
    return {"ok": True}


def eleves_remise_a_zero(d):
    el = partage.ETAT.eleves["eleves"]
    cibles = eleves_du_groupe(d.get("groupe")) if d.get("id") == "*" else [el.get(d.get("id"))]
    if not cibles or None in cibles:
        raise ErreurAPI("élève introuvable")
    for e in cibles:
        neuf = nouvel_eleve(e["pseudo"])
        for k in ("id", "pseudo", "pin", "cree", "groupe"):
            if k in e:
                neuf[k] = e[k]
        if d.get("garder_heros", True):
            neuf["heros"] = e["heros"]
            if neuf["heros"]:     # objets gagnés ou achetés retirés : retour à l'équipement de base
                av = dict(neuf["heros"].get("avatar", {}))
                for k, v in list(av.items()):
                    if k in CATALOGUE and not item_disponible(neuf, k, v):
                        av[k] = AVATAR_DEFAUT.get(k, v)
                neuf["heros"]["avatar"] = av
        e.clear()
        e.update(neuf)
    partage.ETAT.sauver_eleves()
    return {"ok": True, "n": len(cibles)}


def eleves_groupe(d):
    el = partage.ETAT.eleves["eleves"]
    gid = d.get("groupe") or ""
    if gid and not partage.ETAT.groupe(gid):
        raise ErreurAPI("classe inconnue")
    n = 0
    for i in d.get("ids", []):
        e = el.get(i)
        if not e:
            continue
        if gid and any(x is not e and x["pseudo"].lower() == e["pseudo"].lower() for x in eleves_du_groupe(gid)):
            raise ErreurAPI("« %s » existe déjà dans cette classe : renommez l'un des deux" % e["pseudo"])
        if gid:
            e["groupe"] = gid
        else:
            e.pop("groupe", None)
        n += 1
    partage.ETAT.sauver_eleves()
    return {"ok": True, "n": n}


def groupes_creer(d):
    nom = nom_groupe(d.get("nom"))
    groupes = partage.ETAT.config.setdefault("groupes", [])
    if any(g["nom"].lower() == nom.lower() for g in groupes):
        raise ErreurAPI("cette classe existe déjà")
    # la nouvelle classe part des cartes ouvertes actuelles : rien ne change pour les élèves qu'on y range
    g = {"id": "g" + secrets.token_hex(3), "nom": nom, "cartes_ouvertes": list(partage.ETAT.config.get("cartes_ouvertes", []))}
    groupes.append(g)
    partage.ETAT.sauver_config()
    return {"ok": True, "groupe": g}


def groupe_modifier(d, action):
    g = partage.ETAT.groupe(d.get("id"))
    if not g:
        raise ErreurAPI("classe introuvable")
    if action == "groupes/renommer":
        nom = nom_groupe(d.get("nom"))
        if any(x is not g and x["nom"].lower() == nom.lower() for x in partage.ETAT.config["groupes"]):
            raise ErreurAPI("une autre classe porte déjà ce nom")
        g["nom"] = nom
    else:
        for e in eleves_du_groupe(g["id"]):     # les élèves restent, sans classe, avec leur progression
            e.pop("groupe", None)
        partage.ETAT.config["groupes"] = [x for x in partage.ETAT.config["groupes"] if x is not g]
        partage.ETAT.sauver_eleves()
    partage.ETAT.sauver_config()
    return {"ok": True}


def eleve_modifier(d, action):
    el = partage.ETAT.eleves["eleves"]
    e = el.get(d.get("id"))
    if not e:
        raise ErreurAPI("élève introuvable")
    if action == "eleves/supprimer":
        del el[e["id"]]
    elif action == "eleves/pin":
        e["pin"] = "%04d" % random.randint(0, 9999)
    elif action == "eleves/tentative":
        zid = d.get("zone")
        e["bonus_tentatives"][zid] = e["bonus_tentatives"].get(zid, 0) + 1
    elif action == "eleves/reinit_heros":
        e["heros"] = None
    partage.ETAT.sauver_eleves()
    return {"ok": True}


def reglages(d):
    pun = d.get("punition") or {}
    for k in CONFIG_DEFAUT["punition"]:
        if k in pun:
            try:
                v = int(pun[k])
            except (TypeError, ValueError):
                raise ErreurAPI("valeur invalide pour %s" % k)
            if not 0 <= v <= 1000:
                raise ErreurAPI("valeur hors limites pour %s" % k)
            partage.ETAT.config["punition"][k] = v
    if partage.ETAT.config["punition"]["pv_eleve"] < 1:
        partage.ETAT.config["punition"]["pv_eleve"] = 1
    rec = d.get("recompenses") or {}
    for k in CONFIG_DEFAUT["recompenses"]:
        if k in rec:
            try:
                v = int(rec[k])
            except (TypeError, ValueError):
                raise ErreurAPI("valeur invalide pour %s" % k)
            if not 0 <= v <= 10000:
                raise ErreurAPI("valeur hors limites pour %s" % k)
            partage.ETAT.config["recompenses"][k] = v
    bq = d.get("boutique") or {}
    if "coffres_actifs" in bq:
        partage.ETAT.config["boutique"]["coffres_actifs"] = bool(bq["coffres_actifs"])
    for k in ("prix_petit", "prix_gros"):
        if k in bq:
            try:
                v = int(bq[k])
            except (TypeError, ValueError):
                raise ErreurAPI("valeur invalide pour %s" % k)
            if not 1 <= v <= 10000:
                raise ErreurAPI("prix de coffre hors limites (1 à 10000)")
            partage.ETAT.config["boutique"][k] = v
    r = d.get("raid") or {}
    if "nom" in r:
        partage.ETAT.config["raid"]["nom"] = str(r["nom"])[:60]
    if "pv_max" in r:
        partage.ETAT.config["raid"]["pv_max"] = max(1, int(r["pv_max"]))
    if "actif" in r:
        partage.ETAT.config["raid"]["actif"] = bool(r["actif"])
    if r.get("remettre_a_zero"):
        partage.ETAT.config["raid"]["degats"] = 0
    if d.get("mot_de_passe"):
        if len(d["mot_de_passe"]) < 6:
            raise ErreurAPI("le mot de passe doit faire au moins 6 caractères")
        partage.ETAT.config["mot_de_passe_prof"] = d["mot_de_passe"]
    partage.ETAT.sauver_config()
    return {"ok": True}
