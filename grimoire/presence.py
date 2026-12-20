"""Présence des camarades sur une carte, et paroles choisies dans une liste fixée par l'enseignant.
Tout reste en mémoire (rien n'est écrit sur le disque, rien n'est journalisé) : positions et bulles s'effacent seules.
Un élève ne voit que les camarades de sa classe ; tout le monde voit le profil professeur, qui voit tout le monde."""
import time

from . import partage
from .outils import ErreurAPI

PAROLES_DEFAUT = ["Bonjour !", "Bravo !", "Courage !", "Merci !", "Qui vient au donjon ?", "J'ai vaincu le boss !",
                  "Je suis bloqué(e)…", "Relis le mémo de la leçon !", "On charge le dragon ensemble ?", "À bientôt !"]
DUREE_VISIBLE = 6        # s sans nouvelles : le camarade disparaît (sauf s'il est en combat)
DUREE_COMBAT = 900       # s : un camarade en combat reste visible, immobile, avec ⚔
DUREE_BULLE = 5
DELAI_PAROLE = 3         # s entre deux paroles d'un même élève
POSITIONS = {}           # élève → {carte, x, y, vue, dir, bouge, t}
BULLES = {}              # élève → {texte, t}


def reglages():
    cfg = partage.ETAT.config
    return cfg.setdefault("presence", {"actif": True, "paroles_actives": True}), cfg.setdefault("paroles", list(PAROLES_DEFAUT))


def presence_publique():
    p, paroles = reglages()
    return {"actif": bool(p.get("actif")), "paroles": list(paroles) if p.get("actif") and p.get("paroles_actives") else []}


def en_combat(eid):
    return any(c["eleve"] == eid and not c["fini"] for c in partage.ETAT.combats.values())


def visible_par(moi, autre):
    if moi.get("prof") or autre.get("prof"):
        return True
    return moi.get("groupe") == autre.get("groupe")


def eleve_de(eid):
    return partage.ETAT.eleves.get("prof") if eid == (partage.ETAT.eleves.get("prof") or {}).get("id") else partage.ETAT.eleves["eleves"].get(eid)


def maj_presence(e, d):
    d = d if isinstance(d, dict) else {}
    p, _ = reglages()
    if not p.get("actif"):
        POSITIONS.pop(e["id"], None)
        return {"autres": []}
    try:
        x, y = float(d.get("x")), float(d.get("y"))
    except (TypeError, ValueError):
        raise ErreurAPI("position invalide")
    carte = str(d.get("carte") or "")[:20]
    maint = time.time()
    POSITIONS[e["id"]] = {"carte": carte, "x": round(x, 2), "y": round(y, 2), "t": maint,
                          "vue": d.get("vue") if d.get("vue") in ("face", "dos", "profil") else "face",
                          "dir": -1 if d.get("dir") == -1 else 1, "bouge": bool(d.get("bouge"))}
    autres = []
    for eid, pos in list(POSITIONS.items()):
        if eid == e["id"] or pos["carte"] != carte:
            continue
        combat = en_combat(eid)
        if maint - pos["t"] > (DUREE_COMBAT if combat else DUREE_VISIBLE):
            if maint - pos["t"] > DUREE_COMBAT:
                POSITIONS.pop(eid, None)
            continue
        autre = eleve_de(eid)
        if not autre or not autre.get("heros") or not visible_par(e, autre):
            continue
        b = BULLES.get(eid)
        autres.append({"id": eid, "pseudo": "Professeur" if autre.get("prof") else autre["pseudo"], "prof": bool(autre.get("prof")),
                       "avatar": autre["heros"]["avatar"], "x": pos["x"], "y": pos["y"], "vue": pos["vue"], "dir": pos["dir"],
                       "bouge": pos["bouge"] and not combat, "combat": combat,
                       "bulle": b["texte"] if b and maint - b["t"] < DUREE_BULLE else None})
    return {"autres": autres}


def parler(e, d):
    d = d if isinstance(d, dict) else {}
    p, paroles = reglages()
    if not (p.get("actif") and p.get("paroles_actives")):
        raise ErreurAPI("les paroles sont désactivées par ton professeur")
    i = d.get("i")
    if not isinstance(i, int) or isinstance(i, bool) or not 0 <= i < len(paroles):
        raise ErreurAPI("parole inconnue")
    maint = time.time()
    b = BULLES.get(e["id"])
    if b and maint - b["t"] < DELAI_PAROLE:
        raise ErreurAPI("attends un peu avant de reparler", 429)
    BULLES[e["id"]] = {"texte": paroles[i], "t": maint}
    return {"ok": True, "texte": paroles[i]}


def regler(cfg, d):
    """Réglages de l'enseignant (appliqués sur la copie de travail de la configuration)."""
    pr = d.get("presence")
    if isinstance(pr, dict):
        cible = cfg.setdefault("presence", {"actif": True, "paroles_actives": True})
        for k in ("actif", "paroles_actives"):
            if k in pr:
                cible[k] = bool(pr[k])
    if "paroles" in d:
        lignes = d["paroles"] if isinstance(d["paroles"], list) else []
        propres = []
        for l in lignes:
            l = " ".join(str(l).split())
            if l and l not in propres:
                if len(l) > 60:
                    raise ErreurAPI("une parole fait au plus 60 caractères : « %s… »" % l[:30])
                propres.append(l)
        if len(propres) > 20:
            raise ErreurAPI("20 paroles au plus")
        if not propres:
            raise ErreurAPI("gardez au moins une parole (ou désactivez les paroles)")
        cfg["paroles"] = propres
