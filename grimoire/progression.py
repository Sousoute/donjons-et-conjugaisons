"""Progression du héros, niveaux 1 → 100, à la manière des RPG de monstres (courbe et formule d'XP « à l'échelle »).

- Courbe croissante : il faut xp_total(n) points d'XP cumulés pour atteindre le niveau n (≈ 100 000 au niveau 100).
- Chaque monstre a un niveau (déduit de sa carte et de sa place dans la carte, ou fixé par l'enseignant).
- Gain d'XP : proportionnel au niveau du monstre, et pondéré par l'écart de niveau — battre plus fort que soi
  rapporte davantage, écraser plus faible que soi rapporte peu (on ne monte pas en « farmant » la première carte).
"""
from . import partage
from .cartes import CARTES, carte_de

NIVEAU_MAX = 100
PALIER_RECOMPENSE = 10


def xp_total(n):
    """XP cumulée nécessaire pour être au niveau n (niveau 1 = 0 XP)."""
    n = max(1, min(NIVEAU_MAX, int(n)))
    return round(n ** 2.5 - 1)


XP_MAX = xp_total(NIVEAU_MAX)
_SEUILS = [xp_total(n) for n in range(1, NIVEAU_MAX + 1)]


def niveau_xp(xp):
    n = 1
    while n < NIVEAU_MAX and xp >= _SEUILS[n]:
        n += 1
    return n


def info_niveau(xp):
    n = niveau_xp(xp)
    return {"niveau": n, "xp": xp, "debut": xp_total(n),
            "suivant": xp_total(n + 1) if n < NIVEAU_MAX else None, "max": NIVEAU_MAX}


def gain(base, niv_monstre, niv_heros):
    """Formule à l'échelle : base × Lm / 5 × ((2Lm + 10) / (Lm + Lh + 10))^2,5, + 1."""
    lm, lh = max(1, niv_monstre), max(1, niv_heros)
    return int(base * lm / 5 * ((2 * lm + 10) / (lm + lh + 10)) ** 2.5) + 1


def gain_reponse(base, niv_monstre, niv_heros, acquise):
    g = gain(base, niv_monstre, niv_heros)
    return max(1, g // 30) if acquise else max(1, g // 10)


def _point(z):
    cid = carte_de(z)
    return next((c["point"] for c in CARTES if c["id"] == cid), 0)


def niveau_zone(z):
    """Niveau du monstre : fixé par l'enseignant (« niveau ») ou déduit de la carte (point × 6,5) et de la place du donjon."""
    v = z.get("niveau")
    if isinstance(v, int) and not isinstance(v, bool) and 1 <= v <= NIVEAU_MAX:
        return v
    if z.get("type") == "raid":
        return niveau_raid()
    point = _point(z)
    l0 = max(2.0, 2 + (point - 1) * 6.5)
    if z.get("type") in ("boss", "boss_lecon"):
        return min(NIVEAU_MAX, round(l0 + 7))
    if z.get("type") == "gardien":
        return min(NIVEAU_MAX, round(l0 + 5))
    meme = [x["id"] for x in partage.ETAT.contenu.get("zones", [])
            if x.get("type") == "donjon" and carte_de(x) == carte_de(z)]
    i = meme.index(z["id"]) if z.get("id") in meme else 0
    return min(NIVEAU_MAX, round(l0 + min(i, 4) * 1.2))


def niveau_raid():
    """Le dragon du raid est un peu plus fort que le boss de la carte la plus avancée ouverte à la classe."""
    ouvertes = set(partage.ETAT.config.get("cartes_ouvertes") or [])
    for g in partage.ETAT.config.get("groupes") or []:
        ouvertes |= set(g.get("cartes_ouvertes") or [])
    point = max([c["point"] for c in CARTES if c["id"] in ouvertes] or [1])
    return min(NIVEAU_MAX, round(max(2.0, 2 + (point - 1) * 6.5) + 10))


def base_zone(z):
    rc = partage.ETAT.config["recompenses"]
    t = z.get("type")
    if t in ("boss", "boss_lecon", "raid"):
        return rc.get("base_boss", 120)
    if t == "gardien":
        return rc.get("base_gardien", 80)
    return rc.get("base_donjon", 40)


def ajouter_xp(e, n):
    e["xp"] = max(0, min(XP_MAX, e["xp"] + int(n)))
