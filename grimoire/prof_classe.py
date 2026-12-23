"""Espace enseignant : élèves, classes, profil professeur et réglages."""
import copy
import re
import secrets

from . import partage, presence, raid
from .cartes import IDS_CARTES
from .catalogue import AVATAR_DEFAUT, CATALOGUE
from .config import CONFIG_DEFAUT
from .eleves import ID_PROF, changer_classe, eleves_du_groupe, item_disponible, nom_groupe, nouvel_eleve, profil_prof
from .outils import ErreurAPI, entier, hacher_mdp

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
    # on vérifie tout avant de déplacer qui que ce soit : pas de changement à moitié fait
    choisis = [el[i] for i in dict.fromkeys(d.get("ids", [])) if i in el]
    if gid:
        deja = {x["pseudo"].lower() for x in eleves_du_groupe(gid) if all(x is not e for e in choisis)}
        for e in choisis:
            if e["pseudo"].lower() in deja:
                raise ErreurAPI("« %s » existe déjà dans cette classe : renommez l'un des deux" % e["pseudo"])
            deja.add(e["pseudo"].lower())
    for e in choisis:
        if gid:
            e["groupe"] = gid
        else:
            e.pop("groupe", None)
    n = len(choisis)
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
        e["pin"] = "%04d" % secrets.randbelow(10000)
    elif action == "eleves/tentative":
        zid = d.get("zone")
        e["bonus_tentatives"][zid] = e["bonus_tentatives"].get(zid, 0) + 1
    elif action == "eleves/reinit_heros":
        e["heros"] = None
    elif action == "eleves/classe_heros":
        changer_classe(e, d.get("classe"))
    elif action == "eleves/debloquer_carte":
        # soupape de la progression linéaire : l'élève accède à cette carte sans avoir vaincu le boss précédent
        cid = d.get("carte")
        if cid not in IDS_CARTES or cid == "village":
            raise ErreurAPI("carte inconnue")
        lst = e.setdefault("cartes_debloquees", [])
        if d.get("annuler"):
            if cid in lst:
                lst.remove(cid)
        elif cid not in lst:
            lst.append(cid)
    partage.ETAT.sauver_eleves()
    return {"ok": True}


def reglages(d):
    """Onglet Réglages. Tout est vérifié sur une copie : une valeur invalide ne laisse rien à moitié modifié."""
    cfg = copy.deepcopy(partage.ETAT.config)
    pun = d.get("punition") or {}
    for k in CONFIG_DEFAUT["punition"]:
        if k in pun:
            cfg["punition"][k] = entier(pun[k], k, 0, 1000)
    cfg["punition"]["pv_eleve"] = max(1, cfg["punition"]["pv_eleve"])
    rec = d.get("recompenses") or {}
    for k in CONFIG_DEFAUT["recompenses"]:
        if k in rec:
            cfg["recompenses"][k] = entier(rec[k], k, 0, 10000)
    bq = d.get("boutique") or {}
    if "coffres_actifs" in bq:
        cfg["boutique"]["coffres_actifs"] = bool(bq["coffres_actifs"])
    for k in ("prix_petit", "prix_gros"):
        if k in bq:
            cfg["boutique"][k] = entier(bq[k], "prix du coffre", 1, 10000)
    r = d.get("raid") or {}
    if "nom" in r:
        cfg["raid"]["nom"] = str(r["nom"])[:60]
    if "pv_max" in r:
        cfg["raid"]["pv_max"] = entier(r["pv_max"], "PV du raid", 1, 1_000_000)
    if "actif" in r:
        cfg["raid"]["actif"] = bool(r["actif"])
    for cle, nom, mini, maxi in (("seuil_pct", "seuil d'apparition", 0, 90), ("bonus_or", "bonus d'or", 0, 10000),
                                 ("bonus_xp", "bonus d'XP", 0, 10000), ("nb_questions", "questions par charge", 3, 30)):
        if cle in r:
            cfg["raid"][cle] = entier(r[cle], nom, mini, maxi)
    if r.get("remettre_a_zero"):
        raid.remettre_a_zero(cfg["raid"])
    cfg["raid"]["degats"] = min(cfg["raid"].get("degats", 0), cfg["raid"]["pv_max"])
    if r.get("declencher_assaut") and raid.phase(cfg["raid"]) == "siege":
        cfg["raid"]["degats"] = raid.limite_siege(cfg["raid"])
    rv = d.get("revision") or {}
    for k in ("actif", "obligatoire"):
        if k in rv:
            cfg["revision"][k] = bool(rv[k])
    if "nb" in rv:
        cfg["revision"]["nb"] = entier(rv["nb"], "questions de révision", 3, 20)
    bo = d.get("boss") or {}
    if "aides" in bo:
        cfg["boss"]["aides"] = bool(bo["aides"])
    if "questions" in bo:
        cfg["boss"]["questions"] = entier(bo["questions"], "questions d'un boss", 5, 40)
    if "seuil" in bo:
        cfg["boss"]["seuil"] = entier(bo["seuil"], "bonnes réponses exigées", 1, 40)
    if cfg["boss"]["seuil"] > cfg["boss"]["questions"]:
        raise ErreurAPI("boss : le seuil ne peut pas dépasser le nombre de questions")
    presence.regler(cfg, d)
    if "progression_lineaire" in d:
        cfg["progression_lineaire"] = bool(d["progression_lineaire"])
    if "maj_postes" in d:
        cfg["maj_postes"] = bool(d["maj_postes"])
    if d.get("mot_de_passe"):
        mdp = str(d["mot_de_passe"])
        if len(mdp) < 6:
            raise ErreurAPI("le mot de passe doit faire au moins 6 caractères")
        cfg["mot_de_passe_prof"] = hacher_mdp(mdp)
    partage.ETAT.config.clear()
    partage.ETAT.config.update(cfg)
    partage.ETAT.sauver_config()
    return {"ok": True}
