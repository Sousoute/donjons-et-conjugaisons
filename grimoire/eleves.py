"""Élèves, classes et progression : ce que voit un élève de son état."""
import copy
import math
import re
import secrets

from . import partage
from .cartes import CARTES, TEXTES_CARTE, carte_de, cartes_def
from .medias import url_voix
from .catalogue import (AVATAR_DEFAUT, CATALOGUE, CLASSES_HEROS, PALETTES, PRIX_POTION,
    RECOMPENSES_CLASSE, TAUX_COFFRES, pool_coffres, restants_coffres)
from .config import ELEVE_VIDE, VERSION_JEU
from .grammaire import CLASSES
from .outils import ErreurAPI, aujourdhui, maintenant, norm
from .progression import info_niveau, niveau_xp, niveau_zone
from .village import village_public

# --------------------------------------------------------------------------
#  Logique élève
# --------------------------------------------------------------------------
def nouvel_eleve(pseudo):
    e = copy.deepcopy(ELEVE_VIDE)
    e.update({"id": secrets.token_hex(4), "pseudo": pseudo, "pin": "%04d" % secrets.randbelow(10000), "cree": aujourdhui()})
    return e


ID_PROF = "prof"


def profil_prof():
    """Profil de jeu de l'enseignant : hors liste des élèves, toutes cartes ouvertes, sans délai ni limite de tentatives,
    réponses non comptées dans les statistiques ni dans le raid."""
    e = partage.ETAT.eleves.get("prof")
    if not e:
        e = nouvel_eleve("Professeur")
        e.update({"id": ID_PROF, "pin": "", "prof": True})
        partage.ETAT.eleves["prof"] = e
        partage.ETAT.sauver_eleves()
    return e


def est_prof(e):
    return bool(e and e.get("prof"))

def verrou_progression(e, cid):
    """Progression linéaire : la carte du point N est fermée tant que le boss du point N−1 n'est pas vaincu.
    Renvoie None si la carte est accessible, sinon la phrase à montrer à l'élève.
    Exceptions : profil professeur, réglage désactivé, carte débloquée par l'enseignant pour cet élève."""
    if not e or est_prof(e) or not partage.ETAT.config.get("progression_lineaire", True):
        return None
    if cid in (e.get("cartes_debloquees") or []):
        return None
    defs = {c["id"]: c for c in cartes_def()}
    point = (defs.get(cid) or {}).get("point", 0)
    if point <= 1:
        return None
    prec = next((c for c in defs.values() if c.get("point") == point - 1), None)
    if not prec:
        return None
    boss = [z for z in partage.ETAT.contenu["zones"] if z["type"] in ("boss", "boss_lecon") and carte_de(z) == prec["id"]]
    manquants = [z for z in boss if not zone_vaincue(e, z["id"])]
    if not manquants:
        return None
    return "Bats d'abord le boss du point %d : « %s »." % (point - 1, manquants[0]["nom"])


def carte_accessible(e, cid):
    return partage.ETAT.carte_ouverte(cid, e) and verrou_progression(e, cid) is None


def cartes_publiques(e=None, prof=False):
    mus = partage.ETAT.config.get("musiques_cartes") or {}
    defauts = {c["id"]: c for c in CARTES}
    res = []
    for c in cartes_def():
        ouv = partage.ETAT.carte_ouverte(c["id"], e)
        verrou = verrou_progression(e, c["id"]) if ouv and e else None
        # « ouverte » = accessible pour cet élève ; « verrou » explique un blocage dû à la progression (et non au professeur)
        d = dict(c, ouverte=ouv and not verrou, verrou=verrou, musique=mus.get(c["id"]), memo_voix=url_voix(c.get("memo")))
        if prof:
            d["defaut"] = {k: defauts[c["id"]].get(k, "") for k in TEXTES_CARTE}
        res.append(d)
    return res


def eleves_du_groupe(gid):
    """gid : None ou "*" = tous les élèves ; "" = élèves sans classe ; sinon l'identifiant d'une classe."""
    tous = list(partage.ETAT.eleves["eleves"].values())
    if gid in (None, "*"):
        return tous
    if gid == "":
        return [e for e in tous if not partage.ETAT.groupe(e.get("groupe"))]
    return [e for e in tous if e.get("groupe") == gid]


def nom_groupe(nom):
    nom = re.sub(r"\s+", " ", str(nom or "")).strip()[:30]
    if not nom:
        raise ErreurAPI("donnez un nom à la classe (ex. : 6e A)")
    return nom


def niveau(e):
    return niveau_xp(e["xp"])


def classe_heros(e):
    return (e.get("heros") or {}).get("classe")


def notion_maitrisee(hist):
    dernieres = hist[-10:]
    if len(dernieres) < 8:
        return False
    ok = [d for d, r in dernieres if r]
    return len(ok) / len(dernieres) >= 0.8 and len(set(ok)) >= 2


def nb_maitrise(e):
    return sum(1 for n in CLASSES if notion_maitrisee(e["notions"].get(n, [])))


def zone_vaincue(e, zid):
    return e["zones"].get(zid, {}).get("victoires", 0) > 0


def item_disponible(e, cat, item_id):
    if est_prof(e):         # le profil professeur a tout débloqué
        return any(it["id"] == item_id for it in CATALOGUE[cat])
    for it in CATALOGUE[cat]:
        if it["id"] == item_id:
            c = it.get("cond")
            if not c:
                return True
            if "or" in c or "coffre" in c:
                return (cat + ":" + item_id) in e["achats"]
            if "maitrise" in c:
                return nb_maitrise(e) >= c["maitrise"]
            if "boss" in c:
                return zone_vaincue(e, c["boss"])
            if "niveau" in c:
                if c.get("classe") and c["classe"] != classe_heros(e):
                    return False
                return niveau(e) >= c["niveau"]
    return False


def tentatives_max(e, z):
    return z.get("tentatives", 2) + e["bonus_tentatives"].get(z["id"], 0)


def regle_boss(z):
    """(bonnes réponses exigées, nombre de questions). Si le boss a moins de questions que prévu, le seuil suit en proportion."""
    b = partage.ETAT.config["boss"]
    n = max(1, min(b["questions"], len(partage.ETAT.questions.get(z["id"], []))))
    return max(1, min(n, math.ceil(b["seuil"] * n / b["questions"]))), n


def statut_zone(e, z):
    s = e["zones"].get(z["id"], {})
    prerequis = [] if est_prof(e) else [p for p in z.get("prerequis", []) if not zone_vaincue(e, p)]
    scellee = not partage.ETAT.carte_ouverte(carte_de(z), e)
    verrou = None if scellee else verrou_progression(e, carte_de(z))
    info = {"victoires": s.get("victoires", 0), "defaites": s.get("defaites", 0),
            "verrouillee": bool(prerequis) or scellee or bool(verrou), "scellee": scellee, "verrou": verrou,
            "manque": ["la carte est scellée par ton professeur"] if scellee else [verrou] if verrou else
                      [partage.ETAT.zone(p)["nom"] for p in prerequis if partage.ETAT.zone(p)]}
    if z["type"] in ("boss", "boss_lecon"):
        info["tentatives_restantes"] = max(0, tentatives_max(e, z) - s.get("tentatives", 0))
        info["meilleur"] = s.get("meilleur")
        info["but"], info["sur"] = regle_boss(z)
    else:
        auj = maintenant()
        info["rappels"] = sum(1 for q in partage.ETAT.questions.get(z["id"], [])
                              if q["id"] in e["leitner"] and e["leitner"][q["id"]]["b"] < 5
                              and e["leitner"][q["id"]]["due"] <= auj)
    attente = partage.ETAT.config["punition"]["delai_apres_defaite_min"] * 60 - (maintenant() - s.get("derniere_defaite", 0))
    info["attente_s"] = int(attente) if attente > 0 and not est_prof(e) else 0
    return info


def presence_publique():
    from .presence import presence_publique as pp
    return pp()


def raid_public():
    from .raid import raid_public as rp      # import différé : raid.py dépend de ce module par combat.py
    return rp()


def etat_revision(e):
    from .revision import etat               # import différé : revision.py dépend de ce module
    return etat(e)


def etat_public(e):
    cfg = partage.ETAT.config
    catalogue = {}
    cl = classe_heros(e)
    for cat, items in CATALOGUE.items():
        # un élève ne voit que les récompenses de sa propre classe (le professeur les voit toutes)
        catalogue[cat] = [dict(it, dispo=item_disponible(e, cat, it["id"])) for it in items
                          if est_prof(e) or not (it.get("cond") or {}).get("classe") or it["cond"]["classe"] == cl]
    return {
        "eleve": {"id": e["id"], "pseudo": e["pseudo"], "heros": e["heros"], "xp": e["xp"],
                  "niveau": niveau(e), "niveau_info": info_niveau(e["xp"]), "or": e["or"], "potions": e["potions"],
                  "maitrise": {n: notion_maitrisee(e["notions"].get(n, [])) for n in CLASSES},
                  "progression": {n: e["notions"].get(n, [])[-10:] for n in CLASSES},
                  "nb_maitrise": nb_maitrise(e), "prof": est_prof(e)},
        "cartes": cartes_publiques(e),
        "zones": [{"id": z["id"], "nom": z["nom"], "type": z["type"], "region": z.get("region", ""), "carte": carte_de(z),
                   "description": z.get("description", ""), "monstre": z.get("monstre", {}),
                   "image": z.get("image"), "musique": z.get("musique"),
                   "pv": z.get("pv", 100), "niveau": niveau_zone(z), "nb_questions": len(partage.ETAT.questions.get(z["id"], [])),
                   "statut": statut_zone(e, z)} for z in partage.ETAT.contenu["zones"]],
        "raid": raid_public(), "revision": etat_revision(e),
        "boss": {"aides": bool(cfg["boss"].get("aides"))},
        "presence": presence_publique(),
        "catalogue": catalogue, "palettes": PALETTES, "classes": CLASSES_HEROS,
        "recompenses_classe": {k: [{"niveau": n, "cat": c, "id": i, "nom": nom} for n, c, i, nom in v]
                               for k, v in RECOMPENSES_CLASSE.items()},
        "prix_potion": PRIX_POTION, "punition": cfg["punition"], "version": VERSION_JEU,
        "coffres": {"actifs": bool(cfg["boutique"]["coffres_actifs"]),
                    "prix": {"petit": cfg["boutique"]["prix_petit"], "gros": cfg["boutique"]["prix_gros"]},
                    "taux": TAUX_COFFRES, "restants": len(pool_coffres()) if est_prof(e) else len(restants_coffres(e)),
                    "total": len(pool_coffres())},
        "village": village_public(e),
    }

def maj_profil(e, d):
    classe = d.get("classe")
    if classe not in CLASSES_HEROS:
        raise ErreurAPI("classe de héros inconnue")
    if classe_heros(e) and classe != classe_heros(e) and not est_prof(e):
        # 2.18 : la classe est choisie une fois pour toutes (seul l'enseignant peut la changer)
        raise ErreurAPI("ta classe de héros est définitive : seul ton professeur peut la changer")
    nom = re.sub(r"\s+", " ", str(d.get("nom", ""))).strip()[:20] or e["pseudo"]
    av_in = d.get("avatar") or {}
    av = dict(AVATAR_DEFAUT)
    for cle, pal in (("teint", "teint"), ("yeux", "yeux"), ("cheveux", "cheveux"),
                     ("couleur_tenue", "tenue"), ("bas", "bas")):
        v = av_in.get(cle, av[cle])
        if not isinstance(v, int) or not 0 <= v < len(PALETTES[pal]):
            raise ErreurAPI("couleur invalide : %s" % cle)
        av[cle] = v
    for cat in CATALOGUE:
        v = av_in.get(cat, av[cat])
        if not item_disponible(e, cat, v):
            raise ErreurAPI("« %s » n'est pas encore débloqué" % v)
        av[cat] = v
    e["heros"] = {"nom": nom, "classe": classe, "avatar": av}
    partage.ETAT.sauver_eleves()
    return etat_public(e)



def nettoyer_avatar(e):
    """Retire de l'avatar les objets qui ne sont plus disponibles (classe changée, objet supprimé…)."""
    av = (e.get("heros") or {}).get("avatar")
    if not av:
        return
    for cat in CATALOGUE:
        if not item_disponible(e, cat, av.get(cat, AVATAR_DEFAUT[cat])):
            av[cat] = AVATAR_DEFAUT[cat]


def changer_classe(e, classe):
    """Changement de classe décidé par l'enseignant : les récompenses de l'ancienne classe ne sont plus portables."""
    if classe not in CLASSES_HEROS:
        raise ErreurAPI("classe de héros inconnue")
    if not e.get("heros"):
        raise ErreurAPI("cet élève n'a pas encore créé son héros")
    e["heros"]["classe"] = classe
    nettoyer_avatar(e)


def interagir_village(e, d):
    """Une découverte du village : l'or n'est donné qu'une fois, et seulement après une bonne réponse s'il y a une question."""
    it = partage.ETAT.interaction(str(d.get("id", "")))
    if not it:
        raise ErreurAPI("cette découverte n'existe plus", 404)
    fait = e.setdefault("village", [])
    res = {"ok": True, "gain": 0, "deja": it["id"] in fait}
    q = it.get("question")
    if q:
        if "reponse" not in d:
            raise ErreurAPI("réponse manquante")
        res["ok"] = norm(d.get("reponse")) == norm(q["bonne"])
        res["explication"] = q.get("explication", "")
        if not res["ok"]:
            # une mauvaise réponse coûte de l'or (jamais en dessous de zéro), à chaque erreur
            res["perte"] = min(e["or"], it.get("perte", 0))
            if res["perte"]:
                e["or"] -= res["perte"]
                partage.ETAT.sauver_eleves()
            return dict(res, etat=etat_public(e))
        res["bonne"] = q["bonne"]
    if not res["deja"]:
        fait.append(it["id"])
        res["gain"] = it.get("or", 0)
        e["or"] += res["gain"]
        partage.ETAT.sauver_eleves()
    return dict(res, etat=etat_public(e))
