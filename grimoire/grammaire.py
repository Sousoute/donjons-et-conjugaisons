"""Référentiel grammatical et format des questions : lecture des lignes, vérification des réponses."""
import hashlib
import re

from .outils import norm, norm_phrase

# --------------------------------------------------------------------------
#  Référentiel grammatical
# --------------------------------------------------------------------------
CLASSES = ["nom", "déterminant", "adjectif", "pronom", "verbe", "adverbe",
           "préposition", "conjonction de coordination"]

EXPLI_CLASSES = {
    "nom": "Un nom désigne une personne, un animal, une chose ou une idée. "
           "Test : on peut placer un déterminant devant (le, un, ce…). Le nom propre prend une majuscule.",
    "déterminant": "Le déterminant se place devant le nom et l'introduit (le, un, du, mon, ce, trois, quel…). "
                   "Test : on peut le remplacer par un autre déterminant.",
    "adjectif": "L'adjectif précise le nom auquel il se rapporte et s'accorde avec lui. "
                "Test : on peut souvent le supprimer, ou le remplacer par « grand » ou « petit ».",
    "pronom": "Le pronom remplace un nom ou un groupe nominal (il, nous, la, les, leur, celui-ci, qui…). "
              "Placés devant un verbe, « le, la, les, leur » sont des pronoms.",
    "verbe": "Le verbe se conjugue : il change selon la personne et le temps. "
             "Test : on peut l'encadrer par « ne… pas » ou changer le temps de la phrase.",
    "adverbe": "L'adverbe est invariable. Il modifie le sens d'un verbe, d'un adjectif ou d'un autre adverbe "
               "(très, bien, vite, demain, jamais, prudemment…).",
    "préposition": "La préposition est invariable et introduit un complément "
                   "(à, de, dans, par, pour, en, vers, avec, sans, sous, sur…).",
    "conjonction de coordination": "La conjonction de coordination relie deux mots ou deux groupes de même fonction : "
                                   "mais, ou, et, donc, or, ni, car.",
}


ELISIONS = {"l", "d", "j", "m", "t", "s", "n", "c", "qu", "jusqu", "lorsqu", "puisqu", "quoiqu"}


def tokeniser(phrase):
    """Découpe une phrase en jetons. [mot] ou {mot} marquent les cibles."""
    propre, zones, ouvert = "", [], None
    for ch in phrase:
        if ch in "[{":
            ouvert = len(propre)
        elif ch in "]}":
            if ouvert is not None:
                zones.append((ouvert, len(propre)))
            ouvert = None
        else:
            propre += ch
    jetons, cibles = [], []
    for m in re.finditer(r"[\w'’\-]+|[^\s\w]", propre):
        a, mot = m.start(), m.group()
        morceaux = [(a, mot)]
        mm = re.match(r"^([^\W\d_]+)(['’])(.+)$", mot)
        if mm and mm.group(1).lower() in ELISIONS:
            p = mm.group(1) + mm.group(2)
            morceaux = [(a, p), (a + len(p), mot[len(p):])]
        for debut, t in morceaux:
            fin = debut + len(t)
            est_mot = bool(re.match(r"\w", t))
            if est_mot and any(za <= debut and fin <= zb for za, zb in zones):
                cibles.append(len(jetons))
            jetons.append({"t": t, "e": debut > 0 and propre[debut - 1].isspace(), "m": est_mot})
    return propre, jetons, cibles


def notion_depuis_texte(txt, defaut):
    if defaut and defaut not in CLASSES:   # zone hors classes grammaticales : sa notion prime
        return defaut
    t = txt.lower()
    for c in sorted(CLASSES, key=len, reverse=True):
        if c in t:
            return c
    return defaut


# nombre de champs qui définissent une question ; le suivant est l'explication
CHAMPS_UTILES = {"classe": 3, "trouver": 3, "qcm": 4, "saisie": 3}


def identifiant(ligne, zid):
    """Identifiant d'une question. L'explication n'y entre pas : la réécrire ne fait pas oublier les révisions des élèves."""
    champs = [c.strip() for c in ligne.split("|")]
    utile = "|".join(norm(c) for c in champs[:CHAMPS_UTILES.get(champs[0].lower(), len(champs))])
    return zid + ":" + hashlib.sha1(utile.encode("utf-8")).hexdigest()[:10]


def ancien_identifiant(ligne, zid):
    """Avant la 2.25, toute la ligne comptait, explication comprise (sert à la migration)."""
    return zid + ":" + hashlib.sha1(norm(ligne).encode("utf-8")).hexdigest()[:10]


def parser_ligne(ligne, zone):
    champs = [c.strip() for c in ligne.split("|")]
    typ = champs[0].lower()
    qid = identifiant(ligne, zone["id"])
    choix_zone = zone.get("choix_classes") or CLASSES
    if typ == "classe":
        if len(champs) < 3:
            raise ValueError("format attendu : classe | phrase avec [mot] | réponse | explication")
        propre, jetons, cibles = tokeniser(champs[1])
        if not cibles:
            raise ValueError("mettez le mot à identifier entre crochets [ ]")
        rep = norm(champs[2])
        if rep not in CLASSES:
            raise ValueError("réponse inconnue « %s » (attendu : %s)" % (champs[2], ", ".join(CLASSES)))
        choix = list(choix_zone)
        if rep not in choix:
            choix.append(rep)
        return {"id": qid, "type": "classe", "texte": propre, "jetons": jetons, "cibles": cibles,
                "reponse": rep, "choix": choix, "notion": rep,
                "expl": champs[3] if len(champs) > 3 else ""}
    if typ == "trouver":
        if len(champs) < 3:
            raise ValueError("format attendu : trouver | consigne | phrase avec {mots} | explication")
        propre, jetons, cibles = tokeniser(champs[2])
        if not cibles:
            raise ValueError("mettez les mots à trouver entre accolades { }")
        return {"id": qid, "type": "trouver", "consigne": champs[1], "texte": propre, "jetons": jetons,
                "cibles": cibles, "notion": notion_depuis_texte(champs[1], zone.get("notion", "")),
                "expl": champs[3] if len(champs) > 3 else ""}
    if typ == "qcm":
        if len(champs) < 4:
            raise ValueError("format attendu : qcm | question | bonne réponse | mauvaise ; mauvaise ; … | explication")
        mauvaises = [m.strip() for m in champs[3].split(";") if m.strip()]
        if not mauvaises:
            raise ValueError("il faut au moins une mauvaise réponse")
        if norm(champs[2]) in {norm(m) for m in mauvaises}:
            raise ValueError("la bonne réponse figure aussi parmi les mauvaises")
        if len({norm(m) for m in mauvaises}) != len(mauvaises):
            raise ValueError("une mauvaise réponse est écrite deux fois")
        return {"id": qid, "type": "qcm", "enonce": champs[1], "reponse": champs[2],
                "choix": [champs[2]] + mauvaises, "notion": zone.get("notion", ""),
                "expl": champs[4] if len(champs) > 4 else ""}
    if typ == "saisie":
        if len(champs) < 3:
            raise ValueError("format attendu : saisie | question | réponse ; variante ; … | explication")
        reps = [r.strip() for r in champs[2].split(";") if r.strip()]
        if not reps:
            raise ValueError("il faut au moins une réponse acceptée")
        return {"id": qid, "type": "saisie", "enonce": champs[1], "reponses": reps,
                "notion": zone.get("notion", ""), "expl": champs[3] if len(champs) > 3 else ""}
    raise ValueError("type inconnu « %s » (classe, trouver, qcm ou saisie)" % champs[0])


def parser_zone(zone):
    questions, erreurs = [], []
    for i, ligne in enumerate(zone.get("texte", "").splitlines(), 1):
        if not ligne.strip() or ligne.strip().startswith("#"):
            continue
        try:
            questions.append(parser_ligne(ligne, zone))
        except ValueError as e:
            erreurs.append({"ligne": i, "texte": ligne, "erreur": str(e)})
    return questions, erreurs


def verifier(q, rep):
    if q["type"] in ("classe", "qcm"):
        return norm(rep) == norm(q["reponse"])
    if q["type"] == "trouver":
        try:
            return sorted(set(int(x) for x in rep)) == sorted(q["cibles"])
        except (TypeError, ValueError):
            return False
    return norm_phrase(rep) in [norm_phrase(r) for r in q["reponses"]]


def intitule(q):
    """La question en une ligne, pour les écrans de l'enseignant."""
    if q["type"] == "trouver":
        return q["consigne"] + " " + q["texte"]
    if q["type"] == "classe":
        return " ".join("[" + j["t"] + "]" if i in q["cibles"] else j["t"] for i, j in enumerate(q["jetons"]))
    return q["enonce"]


def solution(q):
    if q["type"] in ("classe", "qcm"):
        return q["reponse"]
    if q["type"] == "trouver":
        return " · ".join(q["jetons"][i]["t"] for i in q["cibles"])
    return q["reponses"][0]


def explication(q):
    if q.get("expl"):
        return q["expl"]
    if q["type"] in ("classe", "trouver") and q.get("notion") in EXPLI_CLASSES:
        return EXPLI_CLASSES[q["notion"]]
    return ""

def texte_voix_question(q):
    """Ce que l'enseignant lit pour une question (et ce qu'il voit en enregistrant)."""
    if q["type"] == "classe":
        mots = " ".join(q["jetons"][i]["t"] for i in q["cibles"])
        return "Quelle est la classe grammaticale du mot « %s » ? %s" % (mots, q["texte"])
    if q["type"] == "trouver":
        return "%s %s" % (q["consigne"], q["texte"])
    return q["enonce"]
