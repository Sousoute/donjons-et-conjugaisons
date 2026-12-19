"""Boutique du Magicien Berbra : achats, potions et coffres."""

from . import partage
from .catalogue import CATALOGUE, PRIX_POTION, TAUX_COFFRES, pool_coffres, restants_coffres, tirer_coffre
from .eleves import est_prof, etat_public
from .outils import ErreurAPI

def ouvrir_coffre(e, taille):
    b = partage.ETAT.config["boutique"]
    if taille not in TAUX_COFFRES:
        raise ErreurAPI("coffre inconnu")
    if not b["coffres_actifs"] and not est_prof(e):
        raise ErreurAPI("le Magicien Berbra a rangé ses coffres : ton professeur les a fermés")
    prix = b["prix_" + taille]
    if est_prof(e):     # démonstration : gratuit, tiré parmi tous les objets, rien n'est enregistré
        (cat, it), _ = tirer_coffre(taille, pool_coffres())
        return {"etat": etat_public(e), "gain": {"cat": cat, "id": it["id"], "nom": it["nom"], "rarete": it["rarete"]}, "demo": True}
    candidats = restants_coffres(e)
    if not candidats:
        raise ErreurAPI("tu possèdes déjà tous les objets des coffres : bravo, collection complète !")
    if e["or"] < prix:
        raise ErreurAPI("pas assez d'or")
    (cat, it), _ = tirer_coffre(taille, candidats)
    e["or"] -= prix
    e["achats"].append(cat + ":" + it["id"])
    e.setdefault("coffres", 0)
    e["coffres"] += 1
    partage.ETAT.sauver_eleves()
    return {"etat": etat_public(e), "gain": {"cat": cat, "id": it["id"], "nom": it["nom"], "rarete": it["rarete"]}}

def acheter(e, d):
    if str(d.get("item", "")).startswith("coffre:"):
        return ouvrir_coffre(e, d["item"].split(":", 1)[1])
    if est_prof(e) and d.get("item") != "potion":
        raise ErreurAPI("le profil professeur possède déjà tout")
    if d.get("item") == "potion":
        if e["or"] < PRIX_POTION:
            raise ErreurAPI("pas assez d'or")
        if e["potions"] >= 3:
            raise ErreurAPI("ton sac ne peut contenir que 3 potions")
        e["or"] -= PRIX_POTION
        e["potions"] += 1
    else:
        cat, _, iid = str(d.get("item", "")).partition(":")
        it = next((i for i in CATALOGUE.get(cat, []) if i["id"] == iid), None)
        if not it or "or" not in it.get("cond", {}):
            raise ErreurAPI("objet introuvable")
        if d["item"] in e["achats"]:
            raise ErreurAPI("déjà acheté")
        if e["or"] < it["cond"]["or"]:
            raise ErreurAPI("pas assez d'or")
        e["or"] -= it["cond"]["or"]
        e["achats"].append(d["item"])
    partage.ETAT.sauver_eleves()
    return etat_public(e)
