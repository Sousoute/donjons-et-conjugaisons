"""Raid de classe, en trois temps.
1. Le siège : chaque bonne réponse d'un élève, dans n'importe quel combat, retire 1 PV au boss collectif,
   jusqu'au seuil d'apparition (par défaut : 20 % de PV restants).
2. L'assaut : le boss apparaît. Chaque élève peut lancer des « charges » (10 questions mêlées des cartes ouvertes) ;
   seules ces charges l'entament encore (5 dégâts si sûr, 3 si hésitant). Les élèves en train de charger se voient
   côte à côte dans l'arène, et chaque coup de la classe s'affiche.
3. La victoire : quand il tombe, toute la classe reçoit le bonus (or et XP), et chaque élève voit l'écran de victoire.
Les réponses du profil professeur ne comptent jamais."""
import math
import random
import time
from collections import deque

from . import partage
from .cartes import carte_de
from .outils import aujourdhui
from .progression import ajouter_xp, niveau_raid

DEGATS_ASSAUT = {"sur": 5, "hesitant": 3}
PRESENCE = {}             # élève → dernier signe de vie dans une charge (mémoire seulement)
FIL = deque(maxlen=12)    # derniers coups portés au boss pendant l'assaut


def cfg():
    return partage.ETAT.config["raid"]


def limite_siege(r=None):
    """Dégâts que le siège peut infliger au plus ; au-delà, seul l'assaut entame le boss."""
    r = r or cfg()
    if not r.get("seuil_pct"):
        return r["pv_max"]
    return r["pv_max"] - math.ceil(r["pv_max"] * r["seuil_pct"] / 100)


def phase(r=None):
    r = r or cfg()
    if r["degats"] >= r["pv_max"]:
        return "vaincu"
    if r["degats"] >= limite_siege(r):
        return "assaut"
    return "siege"


def raid_public():
    r = cfg()
    pub = {k: r.get(k) for k in ("nom", "pv_max", "degats", "actif", "seuil_pct", "bonus_or", "bonus_xp",
                                 "id", "image", "musique", "vaincu_le", "vainqueur")}
    pub.update(phase=phase(r), limite_siege=limite_siege(r), niveau=niveau_raid(), nb_participants=len(r.get("participants", [])),
               nb_questions=r.get("nb_questions", 10))
    return pub


def zone_raid():
    """Le boss de raid vu comme un lieu de combat (identifiant réservé « raid »)."""
    r = cfg()
    return {"id": "raid", "type": "raid", "nom": "Antre du dragon", "carte": None,
            "monstre": {"type": "dragon", "couleur": "#6e1010", "nom": r["nom"]},
            "image": r.get("image"), "musique": r.get("musique")}


def victoire_collective(vainqueur):
    r = cfg()
    r["degats"] = r["pv_max"]
    r["vaincu_le"] = aujourdhui()
    r["vainqueur"] = vainqueur["pseudo"] if vainqueur and not vainqueur.get("prof") else None
    for e in partage.ETAT.eleves["eleves"].values():
        e["or"] += r.get("bonus_or", 0)
        ajouter_xp(e, r.get("bonus_xp", 0))
    partage.ETAT.sauver_eleves()


def coup_siege(e):
    """Bonne réponse dans un combat ordinaire. Renvoie les PV retirés (0 ou 1)."""
    r = cfg()
    if not r.get("actif") or (e and e.get("prof")) or phase(r) != "siege":
        return 0
    r["degats"] = min(limite_siege(r), r["degats"] + 1)
    if r["degats"] >= r["pv_max"]:          # sans assaut (seuil 0) : le siège l'achève
        victoire_collective(e)
    partage.ETAT.sauver_config()
    return 1


def coup_assaut(e, degats):
    """Bonne réponse pendant une charge. Renvoie les PV réellement retirés."""
    r = cfg()
    if not r.get("actif") or e.get("prof") or phase(r) != "assaut":
        return 0
    avant = r["degats"]
    r["degats"] = min(r["pv_max"], r["degats"] + degats)
    fait = r["degats"] - avant
    part = r.setdefault("participants", [])
    if e["id"] not in part:
        part.append(e["id"])
    FIL.append({"t": time.time(), "pseudo": e["pseudo"], "degats": fait, "eleve": e["id"]})
    if r["degats"] >= r["pv_max"]:
        victoire_collective(e)
    partage.ETAT.sauver_config()
    return fait


def pv_assaut():
    """PV restants et PV de départ de l'assaut (la barre du combat ne montre que cette dernière portion)."""
    r = cfg()
    return max(0, r["pv_max"] - r["degats"]), max(1, r["pv_max"] - limite_siege(r))


def signe_de_vie(e):
    if not e.get("prof"):
        PRESENCE[e["id"]] = time.time()


def depart(e):
    PRESENCE.pop(e["id"], None)


def bloc_combat(e):
    """Ce que voit un élève pendant sa charge : ses camarades en train de charger et les derniers coups."""
    maint = time.time()
    escouade = []
    for eid, t in sorted(PRESENCE.items(), key=lambda kv: -kv[1]):
        autre = partage.ETAT.eleves["eleves"].get(eid)
        if eid != e["id"] and maint - t < 90 and autre and autre.get("heros"):
            escouade.append({"pseudo": autre["pseudo"], "avatar": autre["heros"]["avatar"]})
        if len(escouade) >= 4:
            break
    pv, pv_max = pv_assaut()
    fil = [{"pseudo": f["pseudo"], "degats": f["degats"], "age": round(maint - f["t"], 1), "moi": f["eleve"] == e["id"],
            "n": int(f["t"] * 1000)} for f in list(FIL)[-6:]]
    return {"escouade": escouade, "fil": fil, "pv": pv, "pv_max": pv_max, "phase": phase()}


def file_raid(e):
    """Questions mêlées des donjons des cartes ouvertes : d'abord celles que l'élève n'a pas encore acquises."""
    qs = []
    for z in partage.ETAT.contenu["zones"]:
        if z["type"] in ("donjon", "gardien") and partage.ETAT.carte_ouverte(carte_de(z), e):
            qs.extend(partage.ETAT.questions.get(z["id"], []))
    random.shuffle(qs)
    qs.sort(key=lambda q: e["leitner"].get(q["id"], {}).get("b", 0) >= 5)
    return [q["id"] for q in qs[:cfg().get("nb_questions", 10)]]


def remettre_a_zero(r=None):
    r = r if r is not None else cfg()
    r.update(degats=0, id=r.get("id", 1) + 1, vaincu_le=None, vainqueur=None, participants=[])
    FIL.clear()
    PRESENCE.clear()
