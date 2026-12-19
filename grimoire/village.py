"""Le village de l'Encrier : zone d'entraînement (personnages, maisons, objets)."""
import base64
import copy
import os
import random
import re
import time
import unicodedata

from . import partage
from .config import MEDIAS, TAILLE_MAX_SON
from .medias import est_mp3, fichier_son_village, url_voix
from .outils import ErreurAPI, texte_propre, norm

# --------------------------------------------------------------------------
#  Le village de l'Encrier : zone d'entraînement (se déplacer, parler, entrer, écouter)
#  Interactions modifiables par l'enseignant ; enregistrées dans village.json.
# --------------------------------------------------------------------------

PLACES_MAISONS = ["M%d" % i for i in range(1, 9)]
PLACES_EXTERIEUR = ["E%d" % i for i in range(1, 17)]
APPARENCES_PERSOS = ("villageois", "villageoise", "forgeron", "boulangere", "garde", "enfant", "vieille", "barde",
                     "archiviste", "herboriste", "sage", "pecheur", "chat", "chien", "poule")
APPARENCES_OBJETS = ("panneau", "puits", "fontaine", "cloche", "boite", "statue", "tonneau", "coffre",
                     "epouvantail", "feu", "etal", "pierre")
STYLES_INTERIEUR = ("chaumiere", "forge", "bibliotheque", "taverne", "chapelle", "boulangerie", "herboristerie")
BRUITAGES = ("porte", "cloche", "eau", "marteau", "piece", "magie", "miaou", "ouaf", "cot", "oiseau", "pages", "feu")
TYPES_INTERACTION = ("pnj", "maison", "objet")
OR_MAX_VILLAGE = 50


def _vi(i, t, nom, place, apparence, texte, son="", question=None, or_=5, interieur=""):
    return {"id": i, "type": t, "nom": nom, "place": place, "apparence": apparence, "interieur": interieur,
            "texte": texte, "son": son, "question": question, "or": or_}


def _q(enonce, bonne, fausses, explication=""):
    return {"enonce": enonce, "bonne": bonne, "fausses": fausses, "explication": explication}


VILLAGE_DEFAUT = [
    _vi("panneau-accueil", "objet", "Panneau d'accueil", "E1", "panneau",
        "Bienvenue au village de l'Encrier !\n\nPour marcher : les flèches, ou Z Q S D. Tu peux aussi cliquer sur le sol.\n\n"
        "Pour parler à quelqu'un ou toucher un objet : approche-toi, puis appuie sur E (ou Entrée, ou Espace). Tu peux aussi cliquer dessus.\n\n"
        "Un point d'exclamation « ! » au-dessus d'une tête ou d'un objet signale une découverte que tu n'as pas encore faite.",
        son="pages", or_=5),
    _vi("garde", "pnj", "Garde Aubin", "E2", "garde",
        "Halte, voyageur ! Je garde la route de l'est, celle qui mène au Royaume de la Grammaire.\n\n"
        "Avant de partir, explore le village : chaque habitant t'apprendra quelque chose d'utile.",
        son="", question=_q("Quelle touche sert à parler aux habitants ?", "E", ["M", "Échap"],
                            "E (ou Entrée, ou Espace) pour agir. M ouvre la carte, Échap met le jeu en pause."), or_=10),
    _vi("forge", "maison", "La forge", "M1", "forgeron",
        "Bienvenue à la forge ! Ici, on frappe le fer… et les mots.\n\n"
        "Dans un donjon, chaque bonne réponse est un coup porté au monstre. Chaque erreur, c'est toi qui encaisses.\n\n"
        "Reviens me voir quand tu auras gagné ton premier combat !",
        son="marteau", or_=5, interieur="forge"),
    _vi("boulangerie", "maison", "La boulangerie", "M2", "boulangere",
        "Ça sent bon le pain chaud, hein ? Goûte cette brioche… dorée et moelleuse !\n\n"
        "Petite devinette avant de partir.",
        son="porte", question=_q("Dans « une brioche dorée », quelle est la classe du mot « dorée » ?",
                                 "adjectif", ["nom", "verbe"],
                                 "« dorée » précise le nom « brioche » : c'est un adjectif qualificatif."),
        or_=10, interieur="boulangerie"),
    _vi("bibliotheque", "maison", "La bibliothèque", "M3", "archiviste",
        "Chut… On lit, ici.\n\n"
        "Ton Grimoire garde les questions que tu as ratées. Elles reviennent le lendemain, puis quelques jours plus tard : "
        "c'est en se rappelant une réponse plusieurs fois, à des jours différents, qu'on la retient pour longtemps.\n\n"
        "Ouvre-le souvent : quelques minutes par jour valent mieux qu'une heure la veille.",
        son="pages", or_=5, interieur="bibliotheque"),
    _vi("puits", "objet", "Le vieux puits", "E5", "puits",
        "Tu te penches au-dessus du puits… Plouf ! Une pièce tombe dans l'eau sombre.\n\nOn dit qu'un vœu fait ici aide à bien réviser.",
        son="eau", or_=3),
    _vi("chat", "pnj", "Mistigri", "E3", "chat",
        "Miaou !\n\nLe chat se frotte contre tes jambes, puis file vers la boutique du Magicien Berbra.",
        son="miaou", or_=2),
    _vi("enfant", "pnj", "Petit Léon", "E6", "enfant",
        "Eh ! Tu veux jouer aux devinettes ? J'en ai une super dure !",
        question=_q("Dans « Le chat dort sur le muret », quel mot est le verbe ?", "dort", ["chat", "muret", "sur"],
                    "« dort » se conjugue : il dormait, il dormira… C'est le verbe."), or_=10),
    _vi("taverne", "maison", "La taverne du Pot d'Encre", "M6", "barde",
        "Assieds-toi, voyageur, je vais te chanter la ballade des héros prudents.\n\n"
        "En combat, choisis « Je suis sûr(e) » si tu es certain : ta bonne réponse frappe plus fort… mais une erreur fait plus mal.\n\n"
        "Si tu doutes, choisis « J'hésite » : moins de dégâts dans les deux cas. Savoir ce qu'on sait, c'est déjà une force !",
        son="porte", question=_q("Tu n'es pas certain de ta réponse. Quel bouton choisis-tu ?", "J'hésite",
                                 ["Je suis sûr(e)"], "Être honnête sur son doute protège tes points de vie."),
        or_=10, interieur="taverne"),
    _vi("cloche", "objet", "La cloche du village", "E9", "cloche",
        "DONG… DONG… La cloche résonne dans tout le village.\n\nLes oiseaux s'envolent des toits.",
        son="cloche", or_=3),
    _vi("vieille", "pnj", "Mère Ursule", "E7", "vieille",
        "Approche, mon petit. Écoute une vieille femme qui en a vu, des héros.\n\n"
        "Si tu perds un combat, tu perds une partie de ton or et tu dois attendre un peu avant de retenter.\n\n"
        "Alors ne fonce pas tête baissée : relis la leçon de la carte avant d'entrer dans un donjon.",
        son="", or_=5),
    _vi("boite", "objet", "Boîte aux lettres du professeur", "E10", "boite",
        "Une lettre dépasse de la boîte. Elle est signée de ton professeur :\n\n"
        "« Bienvenue dans Donjons et Conjugaisons ! Prends ton temps, lis bien chaque question, et n'aie pas peur de te tromper : "
        "c'est en se trompant qu'on apprend. »",
        son="pages", or_=5),
    _vi("fontaine", "objet", "La fontaine", "E4", "fontaine",
        "L'eau claire chante doucement. Tu te rafraîchis le visage.\n\nTes idées sont plus claires.",
        son="eau", or_=3),
    _vi("herboristerie", "maison", "L'herboristerie", "M7", "herboriste",
        "Des fioles partout, des herbes qui sèchent… Bienvenue !\n\n"
        "Une potion te rend des points de vie pendant un combat. Le Magicien Berbra en vend à sa boutique.\n\n"
        "Garde-en toujours une pour les boss !",
        son="magie", question=_q("À quoi sert une potion pendant un combat ?", "À regagner des points de vie",
                                 ["À sauter une question", "À changer de donjon"]),
        or_=10, interieur="herboristerie"),
    _vi("statue", "objet", "Statue du Héros de l'Encrier", "E14", "statue",
        "Sur le socle, on peut lire :\n\n« Au premier héros du village, qui vainquit le silence en apprenant à écrire. »",
        son="magie", or_=3),
    _vi("pecheur", "pnj", "Gaspard le pêcheur", "E12", "pecheur",
        "Pas un poisson depuis ce matin… Mais la patience, c'est comme la grammaire : ça finit toujours par payer.\n\n"
        "Appuie sur M pour ouvrir la carte du monde : tu verras quelles régions ton professeur a ouvertes.",
        son="oiseau", or_=5),
    _vi("poule", "pnj", "Cocotte", "E11", "poule",
        "Cot ! Cot cot cot ! La poule te regarde de travers, puis retourne picorer.",
        son="cot", or_=2),
    _vi("chapelle", "maison", "La chapelle", "M8", "sage",
        "Paix à toi, voyageur. Ici, on vient se calmer avant les grandes épreuves.\n\n"
        "Respire profondément. Un esprit calme lit mieux les questions.",
        son="cloche", or_=5, interieur="chapelle"),
]
# 2.9.1 : seule une bonne réponse rapporte de l'or ; une mauvaise en coûte. Parler, entrer, examiner ne rapporte rien.
OR_QUESTION, PERTE_QUESTION = 10, 5
OR_VILLAGE_290 = {it["id"]: it["or"] for it in VILLAGE_DEFAUT}     # valeurs de la 2.9.0, pour la mise à jour
for _it in VILLAGE_DEFAUT:
    _it["or"], _it["perte"] = (OR_QUESTION, PERTE_QUESTION) if _it["question"] else (0, 0)


def migrer_village(village):
    """2.9.0 → 2.9.1 : les interactions sans « perte » viennent de la 2.9.0. Celles d'origine dont l'enseignant
    n'a pas changé l'or prennent les nouvelles valeurs ; les autres gardent leur or et ne coûtent rien."""
    change = False
    for it in village:
        if "perte" in it:
            continue
        change = True
        if it.get("id") in OR_VILLAGE_290 and it.get("or") == OR_VILLAGE_290[it["id"]]:
            it["or"], it["perte"] = (OR_QUESTION, PERTE_QUESTION) if it.get("question") else (0, 0)
        else:
            it["perte"] = 0
    return change

def pages_dialogue(texte):
    return [p.strip() for p in re.split(r"\n\s*\n", str(texte or "")) if p.strip()]

def interaction_publique(it):
    q = it.get("question")
    d = {k: it[k] for k in ("id", "type", "nom", "place", "apparence", "interieur", "texte", "son", "or")}
    d["perte"] = it.get("perte", 0) if q else 0
    d["son_v"] = it.get("son_v")
    d["voix"] = [url_voix(p) for p in pages_dialogue(it["texte"])]
    if q:
        choix = [q["bonne"]] + list(q["fausses"])
        random.Random(it["id"] + q["enonce"]).shuffle(choix)   # ordre stable d'une fois sur l'autre
        d["question"] = {"enonce": q["enonce"], "choix": choix, "voix": url_voix(q["enonce"])}
    else:
        d["question"] = None
    return d


def village_public(e):
    fait = set(e.get("village") or [])
    return {"interactions": [dict(interaction_publique(it), fait=it["id"] in fait) for it in partage.ETAT.village]}

def valider_interaction(din, ancien=None):
    t = din.get("type")
    if t not in TYPES_INTERACTION:
        raise ErreurAPI("type d'interaction invalide")
    nom = texte_propre(din.get("nom"), 50, "nom", True)
    iid = (ancien or {}).get("id")
    if not iid:
        base = re.sub(r"[^a-z0-9]+", "-", "".join(ch for ch in unicodedata.normalize("NFD", nom.lower())
                                                    if not unicodedata.combining(ch))).strip("-")[:30] or "interaction"
        iid, k = base, 2
        while any(x["id"] == iid for x in partage.ETAT.village):
            iid, k = "%s-%d" % (base, k), k + 1
    place = din.get("place")
    if place not in (PLACES_MAISONS if t == "maison" else PLACES_EXTERIEUR):
        raise ErreurAPI("emplacement invalide pour ce type (maisons : M1 à M8 ; dehors : E1 à E16)")
    if any(x["place"] == place and x["id"] != iid for x in partage.ETAT.village):
        raise ErreurAPI("l'emplacement %s est déjà occupé" % place)
    app = din.get("apparence")
    permises = APPARENCES_OBJETS if t == "objet" else APPARENCES_PERSOS
    if app not in permises:
        raise ErreurAPI("apparence inconnue pour ce type")
    interieur = ""
    if t == "maison":
        interieur = din.get("interieur")
        if interieur not in STYLES_INTERIEUR:
            raise ErreurAPI("style d'intérieur inconnu")
    son = din.get("son") or ""
    if son not in BRUITAGES + ("", "mp3"):
        raise ErreurAPI("son inconnu")
    texte = re.sub(r"\n{3,}", "\n\n", texte_propre(din.get("texte"), 2000, "dialogue", True))
    q, qin = None, din.get("question")
    if qin:
        fausses = [texte_propre(f, 80, "mauvaise réponse") for f in (qin.get("fausses") or [])]
        fausses = [f for f in fausses if f]
        q = {"enonce": texte_propre(qin.get("enonce"), 200, "question", True),
             "bonne": texte_propre(qin.get("bonne"), 80, "bonne réponse", True),
             "fausses": fausses, "explication": texte_propre(qin.get("explication"), 300, "explication")}
        if not 1 <= len(fausses) <= 3:
            raise ErreurAPI("une question demande 1 à 3 mauvaises réponses")
        if len({norm(x) for x in [q["bonne"]] + fausses}) != len(fausses) + 1:
            raise ErreurAPI("deux réponses proposées sont identiques")
    try:
        or_ = int(din.get("or", 0))
    except (TypeError, ValueError):
        raise ErreurAPI("récompense en or invalide")
    if not 0 <= or_ <= OR_MAX_VILLAGE:
        raise ErreurAPI("récompense en or : de 0 à %d" % OR_MAX_VILLAGE)
    try:
        perte = int(din.get("perte", 0) or 0) if q else 0     # sans question, rien à perdre
    except (TypeError, ValueError):
        raise ErreurAPI("perte en or invalide")
    if not 0 <= perte <= OR_MAX_VILLAGE:
        raise ErreurAPI("or perdu par erreur : de 0 à %d" % OR_MAX_VILLAGE)
    res = {"id": iid, "type": t, "nom": nom, "place": place, "apparence": app, "interieur": interieur,
           "texte": texte, "son": son, "question": q, "or": or_, "perte": perte}
    if ancien and ancien.get("son_v") and son == "mp3":
        res["son_v"] = ancien["son_v"]
    return res


def village_enregistrer(d):
    din = d.get("interaction") or {}
    ancien = partage.ETAT.interaction(str(din.get("id") or "")) if din.get("id") else None
    it = valider_interaction(din, ancien)
    if ancien:
        partage.ETAT.village[partage.ETAT.village.index(ancien)] = it
        if it["son"] != "mp3" and os.path.isfile(fichier_son_village(it["id"])):
            os.remove(fichier_son_village(it["id"]))
    else:
        if len(partage.ETAT.village) >= len(PLACES_MAISONS) + len(PLACES_EXTERIEUR):
            raise ErreurAPI("le village est plein")
        partage.ETAT.village.append(it)
    partage.ETAT.sauver_village()
    return {"ok": True, "id": it["id"], "village": partage.ETAT.village}


def village_supprimer(d):
    it = partage.ETAT.interaction(str(d.get("id", "")))
    if not it:
        raise ErreurAPI("interaction introuvable")
    partage.ETAT.village.remove(it)
    if os.path.isfile(fichier_son_village(it["id"])):
        os.remove(fichier_son_village(it["id"]))
    partage.ETAT.sauver_village()
    return {"ok": True, "village": partage.ETAT.village}


def village_defaut(d):
    for it in partage.ETAT.village:
        if os.path.isfile(fichier_son_village(it["id"])):
            os.remove(fichier_son_village(it["id"]))
    partage.ETAT.village = copy.deepcopy(VILLAGE_DEFAUT)
    partage.ETAT.sauver_village()
    return {"ok": True, "village": partage.ETAT.village}


def village_son(d):
    it = partage.ETAT.interaction(str(d.get("id", "")))
    if not it:
        raise ErreurAPI("enregistrez d'abord l'interaction, puis importez son MP3")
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
    os.makedirs(MEDIAS, exist_ok=True)
    f = fichier_son_village(it["id"])
    with open(f + ".tmp", "wb") as fh:
        fh.write(b)
    os.replace(f + ".tmp", f)
    it["son"], it["son_v"] = "mp3", int(time.time() * 1000)
    partage.ETAT.sauver_village()
    return {"ok": True, "village": partage.ETAT.village}
