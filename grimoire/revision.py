"""Révision du jour : quelques questions arrivées à échéance, prises dans tous les points déjà étudiés et mélangées.

Pas de points de vie, pas de défaite, pas d'or perdu : on y récupère en mémoire, on n'y est pas évalué.
Une question ratée est reposée une fois à la fin de la séance."""
import random

from . import partage
from .cartes import carte_de
from .eleves import carte_accessible, est_prof, zone_vaincue
from .memoire import ACQUISE
from .outils import aujourdhui, maintenant

BOSS = ("boss", "boss_lecon")


def cfg():
    return partage.ETAT.config["revision"]


def zone():
    """La révision vue comme un lieu de combat (identifiant réservé « revision »)."""
    return {"id": "revision", "type": "revision", "nom": "Révision du jour", "carte": "village",
            "monstre": {"type": "spectre", "couleur": "#7f8fd6", "nom": "L'Ombre de l'Oubli"}}


def dues(e):
    """Questions arrivées à échéance : [(identifiant de carte, boîte, échéance, identifiant de question)]."""
    maint, lieux, res = maintenant(), {}, []
    for qid, L in e.get("leitner", {}).items():
        if L["due"] > maint or not L["b"]:
            continue
        zid = qid.split(":")[0]
        if zid not in lieux:
            z = partage.ETAT.zone(zid)
            # les questions d'un boss pas encore vaincu ne sont pas révisées : il doit rester une évaluation
            ok = z and carte_accessible(e, carte_de(z)) and not (z["type"] in BOSS and not zone_vaincue(e, zid))
            lieux[zid] = carte_de(z) if ok else None
        if lieux[zid] and partage.ETAT.q_par_id(qid):
            res.append((lieux[zid], L["b"], L["due"], qid))
    return res


def _du_jour(e):
    r = e.get("revision") or {}
    return r if r.get("jour") == aujourdhui() else {"jour": aujourdhui(), "n": 0, "prime": False}


def etat(e):
    c = cfg()
    if not c.get("actif"):
        return {"actif": False, "n": 0, "total": 0, "a_faire": False, "obligatoire": False}
    total, reste = len(dues(e)), max(0, c["nb"] - _du_jour(e)["n"])
    a_faire = total > 0 and reste > 0
    return {"actif": True, "total": total, "n": min(total, reste or c["nb"]), "a_faire": a_faire,
            "obligatoire": bool(c.get("obligatoire")) and a_faire and not est_prof(e),
            "prime": 0 if _du_jour(e)["prime"] else partage.ETAT.config["recompenses"].get("or_revision", 0)}


def file_revision(e):
    """Au plus « nb » questions : on pioche tour à tour dans chaque point (les notions se mélangent),
    en commençant par les plus fragiles, puis les plus en retard."""
    par_carte = {}
    for carte, b, due, qid in dues(e):
        par_carte.setdefault(carte, []).append((b >= ACQUISE, b, due, qid))
    tas = [sorted(v) for v in par_carte.values()]
    random.shuffle(tas)
    n, choisies = etat(e)["n"], []
    while tas and len(choisies) < n:
        for t in list(tas):
            choisies.append(t.pop(0)[3])
            if not t:
                tas.remove(t)
            if len(choisies) >= n:
                break
    return choisies


def compter(e):
    """Une question du jour de plus (les reprises ne comptent pas)."""
    r = dict(_du_jour(e))
    r["n"] += 1
    e["revision"] = r


def prime(e):
    """Or donné une fois par jour, quand la révision du jour est terminée."""
    r = dict(_du_jour(e))
    if r["prime"] or not r["n"] or etat(e)["a_faire"]:
        return 0
    r["prime"] = True
    e["revision"] = r
    return partage.ETAT.config["recompenses"].get("or_revision", 0)
