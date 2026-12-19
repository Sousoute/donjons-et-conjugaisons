#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Donjons et Conjugaisons — serveur de classe.

À lancer sur le poste de l'enseignant :  python3 serveur.py
Les élèves ouvrent ensuite, dans Firefox, l'adresse affichée (http://192.168.x.x:8000).

Aucune dépendance : uniquement la bibliothèque standard de Python 3 (≥ 3.8).
Toutes les données restent dans le dossier « donnees/ » de ce poste.
"""
import csv
import hashlib
import io
import json
import os
import random
import re
import secrets
import socket
import sys
import threading
import time
import unicodedata
from datetime import date, datetime, timedelta
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

BASE = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.join(BASE, "web")
# Dans l'AppImage (lecture seule), les données vont dans ~/.local/share/… (variable GRIMOIRE_DONNEES)
DONNEES = os.environ.get("GRIMOIRE_DONNEES") or os.path.join(BASE, "donnees")
CONTENU_DEFAUT = os.environ.get("GRIMOIRE_CONTENU_DEFAUT") or os.path.join(BASE, "contenu_defaut.json")
PORT_DECOUVERTE = 47800
SONS = os.path.join(DONNEES, "sons")
NOMS_SONS = ("menu", "clic", "victoire", "defaite", "monde", "combat", "boss", "boutique", "coffre")
TAILLE_MAX_SON = 20 * 1024 * 1024
MEDIAS = os.path.join(DONNEES, "medias")          # images et musiques propres à une zone
TAILLE_MAX_IMAGE = 5 * 1024 * 1024
VERSION_JEU = os.environ.get("GRIMOIRE_VERSION") or "2.10.0"


def type_image(b):
    if b[:8] == b"\x89PNG\r\n\x1a\n":
        return "png"
    if b[:3] == b"\xff\xd8\xff":
        return "jpg"
    if b[:6] in (b"GIF87a", b"GIF89a"):
        return "gif"
    if b[:4] == b"RIFF" and b[8:12] == b"WEBP":
        return "webp"
    return None


TYPES_IMAGE = {"png": "image/png", "jpg": "image/jpeg", "gif": "image/gif", "webp": "image/webp"}


def fichier_media(zid, sorte, ext=None):
    if sorte == "musique":
        return os.path.join(MEDIAS, "mus-%s.mp3" % zid)
    return os.path.join(MEDIAS, "img-%s.%s" % (zid, ext))


def fichier_musique_carte(cid):
    return os.path.join(MEDIAS, "carte-%s.mp3" % cid)


def supprimer_medias(z):
    for sorte in ("image", "musique"):
        m = z.pop(sorte, None)
        if m:
            f = fichier_media(z["id"], sorte, m.get("ext"))
            if os.path.isfile(f):
                os.remove(f)


def etat_sons():
    """Sons déposés par l'enseignant : {nom: version} (la version change à chaque dépôt)."""
    res = {}
    for n in NOMS_SONS:
        f = os.path.join(SONS, n + ".mp3")
        if os.path.isfile(f):
            st = os.stat(f)
            res[n] = {"v": int(st.st_mtime), "taille": st.st_size}
    return res


def est_mp3(b):
    return b[:3] == b"ID3" or (len(b) > 1 and b[0] == 0xFF and (b[1] & 0xE0) == 0xE0)
F_CONTENU = os.path.join(DONNEES, "contenu.json")
F_ELEVES = os.path.join(DONNEES, "eleves.json")
F_CONFIG = os.path.join(DONNEES, "config.json")
F_JOURNAL = os.path.join(DONNEES, "journal.jsonl")

VERROU = threading.RLock()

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

CLASSES_HEROS = {
    "guerrier": {"nom": "Guerrier", "competence": "Cri de guerre",
                 "desc": "Une fois par combat : ta prochaine bonne réponse inflige des dégâts doublés."},
    "mage": {"nom": "Mage", "competence": "Clairvoyance",
             "desc": "Une fois par combat : fait disparaître la moitié des mauvaises réponses."},
    "voleur": {"nom": "Voleur", "competence": "Esquive",
               "desc": "Une fois par combat : la prochaine erreur ne te fait pas perdre de PV."},
    "druide": {"nom": "Druide", "competence": "Régénération",
               "desc": "Une fois par combat : récupère 25 PV."},
}

# --------------------------------------------------------------------------
#  Catalogue de l'avatar.  « cond » : or (achat), maitrise (nb de notions), boss (id de zone), niveau
# --------------------------------------------------------------------------
PALETTES = {
    "teint": ["#ffe0c7", "#f5c9a0", "#e0a878", "#c68652", "#8d5a34", "#5c3920", "#b9d98c", "#a9c4f0"],
    "yeux": ["#3b2a1a", "#2e6bd1", "#2f9e57", "#7b4fc9", "#c2362f", "#9a9a9a"],
    "cheveux": ["#1d1a1a", "#5b3a1e", "#a0612c", "#e3b34c", "#f3e7b5", "#d0532c", "#c8c8d0",
                "#3a63d8", "#d94fa0", "#45b36b", "#8e44ad", "#ffffff"],
    "tenue": ["#c0392b", "#e67e22", "#f1c40f", "#27ae60", "#16a085", "#2980b9", "#3742fa",
              "#8e44ad", "#e84393", "#7f8c8d", "#2d3436", "#ecf0f1", "#8b5a2b"],
    "bas": ["#4a3b2c", "#2d3436", "#34495e", "#6d4c41", "#556b2f", "#7f8c8d", "#2c3e8f"],
}

# Rareté : commun < rare < épique < légendaire. Sans rareté : objet de base, offert à tous.
# Conditions : {"or": n} s'achète chez Berbra (et peut sortir d'un coffre) ; {"coffre": True} ne sort que des coffres ;
# {"maitrise"|"boss"|"niveau": …} se mérite en jouant (jamais dans les coffres).
RARETES = ("commun", "rare", "epique", "legendaire")


def _o(i, nom, rarete, prix):
    return {"id": i, "nom": nom, "rarete": rarete, "cond": {"or": prix}}


def _c(i, nom, rarete):
    return {"id": i, "nom": nom, "rarete": rarete, "cond": {"coffre": True}}


def _m(i, nom, rarete, cond):
    return {"id": i, "nom": nom, "rarete": rarete, "cond": cond}


CATALOGUE = {
    "coiffure": [
        {"id": "court", "nom": "Courte"}, {"id": "long", "nom": "Longue"},
        {"id": "meche", "nom": "Mèche"}, {"id": "queue", "nom": "Queue de cheval"},
        {"id": "couettes", "nom": "Couettes"}, {"id": "tresse", "nom": "Tresse"},
        {"id": "boucles", "nom": "Bouclée"}, {"id": "herisse", "nom": "Hérissée"},
        {"id": "chignon", "nom": "Chignon"}, {"id": "rase", "nom": "Rasée"},
        _o("afro", "Afro", "commun", 30), _o("carre", "Carré", "commun", 30),
        _o("crete", "Crête", "commun", 40),
        _c("givre", "Cheveux de givre", "epique"), _c("arcenciel", "Arc-en-ciel", "epique"),
        _c("etoilee", "Chevelure étoilée", "legendaire"),
        _m("flamme", "Flamboyante", "epique", {"maitrise": 3}),
    ],
    "tenue": [
        {"id": "tunique", "nom": "Tunique"}, {"id": "robe", "nom": "Robe de mage"},
        {"id": "veste", "nom": "Veste d'aventurier"}, {"id": "armure", "nom": "Armure"},
        _o("rayee", "Tunique rayée", "commun", 45),
        _o("manteau", "Manteau à capuche", "rare", 60), _o("chevalier", "Tabard de chevalier", "rare", 90),
        _c("ombre", "Tenue d'ombre", "rare"),
        _c("druide", "Robe de druide", "epique"), _c("ecailles", "Armure d'écailles", "epique"),
        _c("etoiles", "Robe des étoiles", "legendaire"), _c("givre", "Armure de givre", "legendaire"),
        _m("royale", "Tenue royale", "legendaire", {"maitrise": 6}),
    ],
    "chapeau": [
        {"id": "aucun", "nom": "Aucun"}, {"id": "bandeau", "nom": "Bandeau"},
        {"id": "capuche", "nom": "Capuche"}, {"id": "casque", "nom": "Casque"},
        {"id": "sorcier", "nom": "Chapeau pointu"},
        _o("beret", "Béret", "commun", 30), _o("bonnet", "Bonnet", "commun", 30),
        _o("paille", "Chapeau de paille", "commun", 35), _o("plume", "Chapeau à plume", "commun", 50),
        _o("hautforme", "Haut-de-forme", "rare", 70), _o("tricorne", "Tricorne de pirate", "rare", 80),
        _c("diademe", "Diadème", "rare"),
        _c("aile", "Casque ailé", "epique"), _c("demon", "Cornes de démon", "epique"),
        _c("couronne_givre", "Couronne de givre", "epique"),
        _c("aureole", "Auréole", "legendaire"),
        _m("cornes", "Heaume à cornes", "epique", {"maitrise": 4}),
        _m("couronne", "Couronne", "legendaire", {"maitrise": 8}),
    ],
    "arme": [
        {"id": "epee", "nom": "Épée"}, {"id": "baton", "nom": "Bâton"}, {"id": "dague", "nom": "Dague"},
        {"id": "arc", "nom": "Arc"},
        _o("lance", "Lance", "commun", 40), _o("hache", "Hache", "commun", 45), _o("marteau", "Marteau", "commun", 50),
        _o("baguette", "Baguette magique", "rare", 70), _o("rapiere", "Rapière", "rare", 80),
        _c("trident", "Trident", "rare"),
        _c("epee_glace", "Épée de givre", "epique"), _c("plume_or", "Plume d'or", "epique"),
        _c("faux_lune", "Faux lunaire", "legendaire"), _c("grimoire", "Grimoire vivant", "legendaire"),
        _m("plume_geante", "Plume d'écrivain", "epique", {"maitrise": 2}),
        _m("epee_feu", "Épée de feu", "legendaire", {"boss": "p12-boss"}),
        _m("baton_etoile", "Bâton étoilé", "legendaire", {"boss": "citadelle"}),
    ],
    "cape": [
        {"id": "aucune", "nom": "Aucune"},
        _o("rouge", "Cape rouge", "commun", 30), _o("bleue", "Cape bleue", "commun", 30),
        _o("verte", "Cape verte", "commun", 30), _o("noire", "Cape noire", "commun", 30),
        _o("violette", "Cape violette", "commun", 30), _o("blanche", "Cape blanche", "commun", 30),
        _o("orange", "Cape orange", "commun", 30),
        _o("royale", "Cape royale", "rare", 80), _c("ombre", "Cape d'ombre", "rare"),
        _c("etoilee", "Cape étoilée", "epique"), _c("flammes", "Cape de flammes", "epique"),
        _c("aurore", "Cape de l'aurore", "legendaire"),
        _m("doree", "Cape dorée", "legendaire", {"maitrise": 5}),
    ],
    "accessoire": [
        {"id": "aucun", "nom": "Aucun"}, {"id": "taches", "nom": "Taches de rousseur"},
        {"id": "joues", "nom": "Joues roses"},
        _o("lunettes", "Lunettes", "commun", 20), _o("echarpe", "Écharpe", "commun", 25),
        _o("barbe", "Barbe", "commun", 25), _o("moustache", "Moustache", "commun", 25),
        _o("monocle", "Monocle", "commun", 30), _o("cache_oeil", "Cache-œil", "commun", 30),
        _o("collier", "Collier d'or", "rare", 60), _o("masque", "Masque de bal", "rare", 70),
        _c("peinture", "Peintures de guerre", "rare"),
        _c("yeux_etoiles", "Yeux étoilés", "epique"),
        _m("cicatrice", "Cicatrice", "rare", {"niveau": 3}),
        _m("bouclier", "Bouclier", "rare", {"maitrise": 1}),
    ],
    "familier": [
        {"id": "aucun", "nom": "Aucun"},
        _o("grenouille", "Grenouille", "commun", 60), _o("poussin", "Poussin", "commun", 60),
        _o("slime", "Petit slime", "rare", 80), _o("renard", "Renardeau", "rare", 120),
        _c("corbeau", "Corbeau", "rare"),
        _c("fantome", "Petit fantôme", "epique"), _c("golem", "Petit golem", "epique"),
        _c("phenix", "Phénix", "legendaire"), _c("licorne", "Licorneau", "legendaire"),
        _m("hibou", "Hibou savant", "epique", {"maitrise": 2}),
        _m("chat", "Chat noir", "epique", {"maitrise": 4}),
        _m("lapin", "Lapin lunaire", "legendaire", {"boss": "p09-boss"}),
        _m("dragonnet", "Dragonnet", "legendaire", {"boss": "citadelle"}),
    ],
    "aura": [
        {"id": "aucune", "nom": "Aucune"},
        _c("etincelles", "Étincelles", "rare"),
        _c("braises", "Braises", "epique"), _c("flocons", "Flocons", "epique"), _c("ombres", "Volutes d'ombre", "epique"),
        _c("divine", "Lumière divine", "legendaire"), _c("prisme", "Prisme", "legendaire"),
    ],
}

AVATAR_DEFAUT = {"teint": 1, "yeux": 0, "cheveux": 1, "coiffure": "court", "tenue": "tunique",
                 "couleur_tenue": 5, "bas": 0, "chapeau": "aucun", "arme": "epee", "cape": "aucune",
                 "accessoire": "aucun", "familier": "aucun", "aura": "aucune"}

PRIX_POTION = 40

# Coffres du Magicien Berbra : chances par rareté (en %), affichées aux élèves.
# Un coffre ne donne jamais un objet déjà possédé ; si la rareté tirée est épuisée, on prend la plus proche.
TAUX_COFFRES = {
    "petit": {"commun": 65, "rare": 27, "epique": 7, "legendaire": 1},
    "gros": {"commun": 0, "rare": 55, "epique": 35, "legendaire": 10},
}
HASARD = random.SystemRandom()


def dans_coffres(it):
    c = it.get("cond") or {}
    return "or" in c or "coffre" in c


def pool_coffres():
    return [(cat, it) for cat, items in CATALOGUE.items() for it in items if dans_coffres(it)]


def restants_coffres(e):
    return [(cat, it) for cat, it in pool_coffres() if (cat + ":" + it["id"]) not in e["achats"]]


def tirer_coffre(taille, candidats):
    """Tire une rareté selon les chances du coffre, puis un objet de cette rareté parmi les candidats.
    Rareté épuisée : on descend d'un cran, puis on monte, et ainsi de suite."""
    taux = TAUX_COFFRES[taille]
    r = HASARD.choices(RARETES, weights=[taux[k] for k in RARETES])[0]
    i0 = RARETES.index(r)
    ordre = [i0]
    for k in range(1, len(RARETES)):
        ordre += [i for i in (i0 - k, i0 + k) if 0 <= i < len(RARETES)]
    for i in ordre:
        lot = [c for c in candidats if c[1]["rarete"] == RARETES[i]]
        if lot:
            return HASARD.choice(lot), RARETES[i] != r
    return None, False

# --------------------------------------------------------------------------
#  Le monde : un village + une carte par point de grammaire, en grille 4 × 4.
#  Disposition en serpentin : chaque point est voisin du suivant.
# --------------------------------------------------------------------------
CARTES = [
    {"id": "village", "point": 0, "nom": "Le Village de l'Encrier", "biome": "village", "gx": 0, "gy": 0,
     "memo": "Le village : boutique, vestiaire, stèle de progression, table des cartes. Les habitants, les maisons et les objets marqués « ! » t'apprennent à jouer."},
    {"id": "p01", "point": 1, "nom": "La Forêt des Classes", "lecon": "Les classes grammaticales", "biome": "foret", "gx": 1, "gy": 0,
     "memo": "La classe d'un mot ne change pas selon la phrase… sauf exceptions : c'est ce qu'il est (nom, déterminant, adjectif, pronom, verbe, adverbe, préposition, conjonction). Test du nom : on peut mettre un déterminant devant. Test du verbe : il se conjugue."},
    {"id": "p02", "point": 2, "nom": "Les Monts des Fonctions", "lecon": "Les fonctions grammaticales", "biome": "montagne", "gx": 2, "gy": 0,
     "memo": "La fonction, c'est le rôle d'un mot dans la phrase. Sujet : « Qui est-ce qui ? » + verbe. COD : verbe + « qui ? / quoi ? ». COI : verbe + « à qui ? de quoi ? ». Attribut du sujet : après un verbe d'état (être, paraître, sembler, devenir, rester…). Compléments circonstanciels : où, quand, comment ; on peut les déplacer ou les supprimer."},
    {"id": "p03", "point": 3, "nom": "Les Ruines du Temps", "lecon": "Les temps de l'indicatif", "biome": "ruines", "gx": 3, "gy": 0,
     "memo": "Présent : je chante. Imparfait : je chantais (-ais, -ais, -ait, -ions, -iez, -aient). Futur : je chanterai (-rai, -ras, -ra, -rons, -rez, -ront). Passé simple : il chanta, il finit, il courut. Passé composé : avoir ou être au présent + participe passé (j'ai chanté, je suis parti)."},
    {"id": "p04", "point": 4, "nom": "Le Marais des Phrases", "lecon": "Les types de phrase", "biome": "marais", "gx": 3, "gy": 1,
     "memo": "Déclarative : elle donne une information (.). Interrogative : elle pose une question (?). Injonctive : elle donne un ordre ou un conseil (souvent à l'impératif, . ou !). Exclamative : elle exprime une émotion (!). Toute phrase est aussi affirmative ou négative (ne… pas, ne… jamais, ne… plus, ne… rien)."},
    {"id": "p05", "point": 5, "nom": "Les Glaciers de l'Accord", "lecon": "L'accord grammatical", "biome": "neige", "gx": 2, "gy": 1,
     "memo": "Le verbe s'accorde avec son sujet (cherche-le même s'il est loin ou inversé). Dans le groupe nominal, le déterminant et l'adjectif s'accordent en genre et en nombre avec le nom. L'attribut s'accorde avec le sujet. Avec « être », le participe passé s'accorde avec le sujet : elles sont parties."},
    {"id": "p06", "point": 6, "nom": "Le Cimetière des Échos", "lecon": "Les homophones grammaticaux", "biome": "cimetiere", "gx": 1, "gy": 1,
     "memo": "Remplace pour choisir. a → avait ; à → ne se remplace pas. est → était ; et → et puis. sont → étaient ; son → mon. ont → avaient ; on → il. où → lieu ou temps ; ou → ou bien."},
    {"id": "p07", "point": 7, "nom": "Le Lac des Reflets", "lecon": "Synonymes, antonymes, paronymes", "biome": "lac", "gx": 0, "gy": 1,
     "memo": "Synonymes : sens proche (content / joyeux). Antonymes : sens contraire (chaud / froid). Paronymes : mots qui se ressemblent mais n'ont pas le même sens (éruption / irruption). Un synonyme doit être de la même classe grammaticale."},
    {"id": "p08", "point": 8, "nom": "Le Bois des Métaphores", "lecon": "Sens propre, sens figuré", "biome": "enchante", "gx": 0, "gy": 2,
     "memo": "Sens propre : le sens premier, concret (une tête de chat). Sens figuré : un sens imagé (la tête de la course). Un même mot peut avoir plusieurs sens : c'est la polysémie. Le contexte permet de choisir le bon sens."},
    {"id": "p09", "point": 9, "nom": "Les Jardins du Lexique", "lecon": "Champ lexical, mots génériques et spécifiques", "biome": "jardin", "gx": 1, "gy": 2,
     "memo": "Mot générique : il englobe d'autres mots (fruit). Mots spécifiques : ils sont inclus dedans (pomme, poire). Champ lexical : ensemble des mots d'un texte qui se rapportent à un même thème (mer : vague, sable, marin, sel…), quelle que soit leur classe."},
    {"id": "p10", "point": 10, "nom": "Le Désert des Racines", "lecon": "Préfixes et suffixes", "biome": "desert", "gx": 2, "gy": 2,
     "memo": "Un mot dérivé = préfixe + radical + suffixe (im-mang-eable). Le préfixe se place avant le radical et change le sens (in-, dé-, re-, pré-, mal-). Le suffixe se place après et change souvent la classe (-eur, -ment, -able, -ette). Les mots d'une même famille partagent un radical."},
    {"id": "p11", "point": 11, "nom": "L'Archipel des Liens", "lecon": "Les connecteurs logiques", "biome": "archipel", "gx": 3, "gy": 2,
     "memo": "Les connecteurs relient des idées. Cause : car, parce que, puisque. Conséquence : donc, alors, c'est pourquoi. Opposition : mais, pourtant, cependant. Temps : d'abord, ensuite, puis, enfin. Addition : de plus, aussi, et. But : pour, afin de."},
    {"id": "p12", "point": 12, "nom": "Les Terres Volcaniques des Paroles", "lecon": "Discours direct, discours indirect", "biome": "volcan", "gx": 3, "gy": 3,
     "memo": "Discours direct : on rapporte les paroles telles quelles, avec deux-points et guillemets (ou tirets) : Il dit : « J'ai faim. » Discours indirect : les paroles sont intégrées au récit avec un verbe de parole + que, si, ce que… : Il dit qu'il a faim. Les pronoms changent (je → il)."},
    {"id": "p13", "point": 13, "nom": "La Lande des Récits", "lecon": "Le schéma narratif", "biome": "lande", "gx": 2, "gy": 3,
     "memo": "1. Situation initiale (avant, tout est stable). 2. Élément perturbateur (« un jour… » : un événement change tout). 3. Péripéties (les actions, les épreuves). 4. Dénouement (l'événement qui met fin aux péripéties). 5. Situation finale (le nouvel équilibre)."},
    {"id": "p14", "point": 14, "nom": "Le Bois Pourpre du Passé", "lecon": "Les temps du récit", "biome": "automne", "gx": 1, "gy": 3,
     "memo": "Dans un récit au passé : le passé simple raconte les actions principales, brèves, qui font avancer l'histoire (premier plan). L'imparfait décrit le décor, les personnages, les habitudes, les actions en cours (arrière-plan)."},
    {"id": "p15", "point": 15, "nom": "La Citadelle des Expansions", "lecon": "Les expansions du nom", "biome": "citadelle", "gx": 0, "gy": 3,
     "memo": "Le nom noyau peut être enrichi par des expansions : l'adjectif épithète (un chat noir), le complément du nom introduit par une préposition (un chat de gouttière), la proposition subordonnée relative introduite par qui, que, dont, où (un chat qui ronronne). On peut les supprimer sans rendre la phrase fausse."},
]
IDS_CARTES = [c["id"] for c in CARTES]
VERSION_CONTENU = 5
# 2.9 : la fable « Le Loup et l'Agneau » quitte le village (devenu zone d'entraînement)
ZONES_RETIREES = ("fable-1", "fable-2", "fable-boss")

# --------------------------------------------------------------------------
#  Le village de l'Encrier : zone d'entraînement (se déplacer, parler, entrer, écouter)
#  Interactions modifiables par l'enseignant ; enregistrées dans village.json.
# --------------------------------------------------------------------------
F_VILLAGE = os.path.join(DONNEES, "village.json")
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


# --------------------------------------------------------------------------
#  Lecture à voix haute : l'enseignant enregistre sa voix pour une question, un mémo ou une page du village.
#  Un enregistrement est rattaché au TEXTE lu (empreinte) : si le texte change, l'ancienne voix ne s'applique plus.
# --------------------------------------------------------------------------
F_VOIX = os.path.join(DONNEES, "voix.json")
TAILLE_MAX_VOIX = 5 * 1024 * 1024
TYPES_VOIX = {"webm": "audio/webm", "ogg": "audio/ogg", "mp3": "audio/mpeg", "wav": "audio/wav"}


def cle_voix(texte):
    return hashlib.sha1(re.sub(r"\s+", " ", str(texte or "")).strip().encode("utf-8")).hexdigest()[:16]


def fichier_voix(cle, ext):
    return os.path.join(MEDIAS, "voix-%s.%s" % (cle, ext))


def type_voix(b):
    if b[:4] == b"\x1a\x45\xdf\xa3":
        return "webm"
    if b[:4] == b"OggS":
        return "ogg"
    if b[:4] == b"RIFF" and b[8:12] == b"WAVE":
        return "wav"
    if est_mp3(b):
        return "mp3"
    return None


def url_voix(texte):
    info = ETAT.voix.get(cle_voix(texte)) if texte else None
    return "/medias/voix-%s?v=%s" % (cle_voix(texte), info["v"]) if info else None


def texte_voix_question(q):
    """Ce que l'enseignant lit pour une question (et ce qu'il voit en enregistrant)."""
    if q["type"] == "classe":
        mots = " ".join(q["jetons"][i]["t"] for i in q["cibles"])
        return "Quelle est la classe grammaticale du mot « %s » ? %s" % (mots, q["texte"])
    if q["type"] == "trouver":
        return "%s %s" % (q["consigne"], q["texte"])
    return q["enonce"]


def pages_dialogue(texte):
    return [p.strip() for p in re.split(r"\n\s*\n", str(texte or "")) if p.strip()]


def textes_a_lire(cid):
    """Tous les textes d'une carte qui peuvent être lus à voix haute, rangés par rubrique."""
    c = next((c for c in cartes_def() if c["id"] == cid), None)
    if not c:
        raise ErreurAPI("carte inconnue")
    rubriques = []
    if c.get("memo"):
        rubriques.append({"titre": "📜 Mémo de la carte", "textes": [c["memo"]]})
    for z in ETAT.contenu["zones"]:
        if carte_de(z) == cid and ETAT.questions.get(z["id"]):
            rubriques.append({"titre": ("👑 " if z["type"] in ("boss", "boss_lecon") else "⚔ ") + z["nom"],
                              "textes": list(dict.fromkeys(texte_voix_question(q) for q in ETAT.questions[z["id"]]))})
    if cid == "village":
        for it in ETAT.village:
            t = pages_dialogue(it["texte"]) + ([it["question"]["enonce"]] if it.get("question") else [])
            rubriques.append({"titre": "🏘 " + it["nom"], "textes": t})
    for r in rubriques:
        r["textes"] = [{"texte": t, "cle": cle_voix(t), "voix": ETAT.voix.get(cle_voix(t))} for t in r["textes"]]
    return rubriques


def toutes_cles_voix():
    return {t["cle"] for c in CARTES for r in textes_a_lire(c["id"]) for t in r["textes"]}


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
    return {"interactions": [dict(interaction_publique(it), fait=it["id"] in fait) for it in ETAT.village]}


def fichier_son_village(iid):
    return os.path.join(MEDIAS, "vil-%s.mp3" % iid)


def _texte(v, n, champ, requis=False):
    v = re.sub(r"[ \t]+", " ", str(v or "")).replace("\r", "").strip()
    if requis and not v:
        raise ErreurAPI("champ « %s » vide" % champ)
    if len(v) > n:
        raise ErreurAPI("champ « %s » trop long (%d caractères maximum)" % (champ, n))
    return v


def valider_interaction(din, ancien=None):
    t = din.get("type")
    if t not in TYPES_INTERACTION:
        raise ErreurAPI("type d'interaction invalide")
    nom = _texte(din.get("nom"), 50, "nom", True)
    iid = (ancien or {}).get("id")
    if not iid:
        base = re.sub(r"[^a-z0-9]+", "-", "".join(ch for ch in unicodedata.normalize("NFD", nom.lower())
                                                    if not unicodedata.combining(ch))).strip("-")[:30] or "interaction"
        iid, k = base, 2
        while any(x["id"] == iid for x in ETAT.village):
            iid, k = "%s-%d" % (base, k), k + 1
    place = din.get("place")
    if place not in (PLACES_MAISONS if t == "maison" else PLACES_EXTERIEUR):
        raise ErreurAPI("emplacement invalide pour ce type (maisons : M1 à M8 ; dehors : E1 à E16)")
    if any(x["place"] == place and x["id"] != iid for x in ETAT.village):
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
    texte = re.sub(r"\n{3,}", "\n\n", _texte(din.get("texte"), 2000, "dialogue", True))
    q, qin = None, din.get("question")
    if qin:
        fausses = [_texte(f, 80, "mauvaise réponse") for f in (qin.get("fausses") or [])]
        fausses = [f for f in fausses if f]
        q = {"enonce": _texte(qin.get("enonce"), 200, "question", True),
             "bonne": _texte(qin.get("bonne"), 80, "bonne réponse", True),
             "fausses": fausses, "explication": _texte(qin.get("explication"), 300, "explication")}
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


def empreinte_texte(t):
    """Empreinte des questions d'une zone : sert à savoir si l'enseignant les a modifiées."""
    return hashlib.sha1("\n".join(l.rstrip() for l in (t or "").strip().split("\n")).encode("utf-8")).hexdigest()

CONFIG_DEFAUT = {
    "mot_de_passe_prof": "grimoire",
    "port": 8000,
    "punition": {
        "pv_eleve": 100,
        "degats_erreur": 20,
        "degats_erreur_sur": 30,
        "degats_bonne_sur": 20,
        "degats_bonne_hesitant": 12,
        "perte_or_pct": 50,
        "perte_xp": 40,
        "delai_apres_defaite_min": 2,
        "delai_min_reponse_s": 3,
    },
    "raid": {"nom": "Le Dragon de l'Ignorance", "pv_max": 1500, "degats": 0, "actif": True},
    "cartes_ouvertes": ["p01"],
    "recompenses": {
        "xp_donjon": 30, "or_donjon": 20,
        "xp_gardien": 50, "or_gardien": 30,
        "xp_boss": 150, "or_boss": 100,
        "xp_bonne_reponse": 5,
        "pct_rejouer": 33,          # gain d'une zone déjà vaincue, en % du gain de la première victoire
    },
    "boutique": {"coffres_actifs": True, "prix_petit": 50, "prix_gros": 100},
}

# --------------------------------------------------------------------------
#  Outils
# --------------------------------------------------------------------------
def maintenant():
    return time.time()


def aujourdhui():
    return date.today().isoformat()


def norm(s):
    s = unicodedata.normalize("NFC", str(s)).strip().lower().replace("’", "'")
    s = re.sub(r"\s+", " ", s)
    return s.strip(" .!?;:,«»\"")


def ecrire_json(chemin, obj):
    tmp = chemin + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)
    os.replace(tmp, chemin)


def lire_json(chemin, defaut):
    if not os.path.exists(chemin):
        return defaut
    with open(chemin, encoding="utf-8") as f:
        return json.load(f)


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


def parser_ligne(ligne, zone):
    champs = [c.strip() for c in ligne.split("|")]
    typ = champs[0].lower()
    qid = zone["id"] + ":" + hashlib.sha1(norm(ligne).encode("utf-8")).hexdigest()[:10]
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
        return {"id": qid, "type": "qcm", "enonce": champs[1], "reponse": champs[2],
                "choix": [champs[2]] + mauvaises, "notion": zone.get("notion", ""),
                "expl": champs[4] if len(champs) > 4 else ""}
    if typ == "saisie":
        if len(champs) < 3:
            raise ValueError("format attendu : saisie | question | réponse ; variante ; … | explication")
        reps = [r.strip() for r in champs[2].split(";") if r.strip()]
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


def question_publique(q, mage_retire=None):
    if q["type"] == "classe":
        return {"type": "classe", "jetons": q["jetons"], "cibles": q["cibles"], "choix": q["choix"], "voix": url_voix(texte_voix_question(q))}
    if q["type"] == "trouver":
        return {"type": "trouver", "consigne": q["consigne"], "jetons": q["jetons"], "nb": len(q["cibles"]), "voix": url_voix(texte_voix_question(q))}
    if q["type"] == "qcm":
        choix = list(q["choix"])
        random.shuffle(choix)
        return {"type": "qcm", "enonce": q["enonce"], "choix": choix, "voix": url_voix(q["enonce"])}
    return {"type": "saisie", "enonce": q["enonce"], "voix": url_voix(q["enonce"])}


def verifier(q, rep):
    if q["type"] in ("classe", "qcm"):
        return norm(rep) == norm(q["reponse"])
    if q["type"] == "trouver":
        try:
            return sorted(set(int(x) for x in rep)) == sorted(q["cibles"])
        except (TypeError, ValueError):
            return False
    return norm(rep) in [norm(r) for r in q["reponses"]]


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


# --------------------------------------------------------------------------
#  État global
# --------------------------------------------------------------------------
class Etat:
    def __init__(self):
        os.makedirs(DONNEES, exist_ok=True)
        self.config = lire_json(F_CONFIG, None)
        if self.config is None:
            self.config = json.loads(json.dumps(CONFIG_DEFAUT))
            ecrire_json(F_CONFIG, self.config)
        for k, v in CONFIG_DEFAUT["punition"].items():
            self.config["punition"].setdefault(k, v)
        self.config.setdefault("recompenses", {})
        for k, v in CONFIG_DEFAUT["recompenses"].items():
            self.config["recompenses"].setdefault(k, v)
        self.config.setdefault("boutique", {})
        for k, v in CONFIG_DEFAUT["boutique"].items():
            self.config["boutique"].setdefault(k, v)
        if not os.path.exists(F_CONTENU) and os.path.exists(CONTENU_DEFAUT):
            with open(CONTENU_DEFAUT, encoding="utf-8") as f:
                ecrire_json(F_CONTENU, json.load(f))
        self.config.setdefault("cartes_ouvertes", list(CONFIG_DEFAUT["cartes_ouvertes"]))
        # classes de l'enseignant (6e A, 6e B…) : chacune a ses cartes ouvertes ; un élève sans classe suit « cartes_ouvertes »
        self.config.setdefault("groupes", [])
        self.contenu = lire_json(F_CONTENU, {"zones": []})
        self.migrer_contenu()
        self.eleves = lire_json(F_ELEVES, {"eleves": {}})
        for e in list(self.eleves["eleves"].values()) + [self.eleves.get("prof") or {}]:
            av = (e.get("heros") or {}).get("avatar") or {}
            if av.get("familier") == "agneau":      # 2.9 : l'agneau de la fable n'existe plus
                av["familier"] = "aucun"
        self.village = lire_json(F_VILLAGE, None)
        if not isinstance(self.village, list):
            import copy
            self.village = copy.deepcopy(VILLAGE_DEFAUT)
        elif migrer_village(self.village):
            ecrire_json(F_VILLAGE, self.village)
        self.voix = lire_json(F_VOIX, {})
        self.questions = {}   # zone_id -> [questions]
        self.erreurs_contenu = {}
        self.reindexer()
        self.jetons_eleves = {}
        self.jetons_prof = set()
        self.combats = {}

    def migrer_contenu(self):
        """Installations antérieures : ajoute les nouvelles zones par défaut et range chaque zone sur une carte,
        sans toucher aux zones modifiées ou créées par l'enseignant."""
        c = self.contenu
        if c.get("version", 1) >= VERSION_CONTENU:
            return
        defaut = lire_json(CONTENU_DEFAUT, {"zones": []}) if os.path.exists(CONTENU_DEFAUT) else {"zones": []}
        par_id = {z["id"]: z for z in defaut.get("zones", [])}
        # 2.3 : les zones fournies que l'enseignant n'a pas modifiées reçoivent les nouvelles questions
        for z in c["zones"]:
            d = par_id.get(z["id"])
            if d and empreinte_texte(z.get("texte")) in d.get("empreintes", []):
                z["texte"] = d.get("texte", "")
        for z in [z for z in c["zones"] if z["id"] in ZONES_RETIREES]:
            supprimer_medias(z)
            c["zones"].remove(z)
        for z in c["zones"]:
            z["prerequis"] = [p for p in z.get("prerequis", []) if p not in ZONES_RETIREES]
        presents = {z["id"] for z in c["zones"]}
        for z in c["zones"]:
            if not z.get("carte") and z["id"] in par_id:
                z["carte"] = par_id[z["id"]].get("carte", "village")
        for z in defaut.get("zones", []):
            if z["id"] not in presents and z["id"] not in ZONES_RETIREES:
                c["zones"].append(z)
        for z in c["zones"]:
            if z.get("carte") not in IDS_CARTES:
                z["carte"] = carte_par_region(z.get("region", ""))
        c["version"] = VERSION_CONTENU
        ecrire_json(F_CONTENU, c)

    def groupe(self, gid):
        for g in self.config.get("groupes", []):
            if g["id"] == gid:
                return g
        return None

    def carte_ouverte(self, cid, e=None):
        """Une carte est ouverte pour la classe de l'élève (ou, sans classe, selon la liste générale)."""
        if cid == "village" or (e and e.get("prof")):
            return True
        g = self.groupe(e.get("groupe")) if e else None
        return cid in (g["cartes_ouvertes"] if g else self.config.get("cartes_ouvertes", []))

    def reindexer(self):
        self.questions, self.erreurs_contenu = {}, {}
        for z in self.contenu["zones"]:
            qs, errs = parser_zone(z)
            self.questions[z["id"]] = qs
            if errs:
                self.erreurs_contenu[z["id"]] = errs

    def zone(self, zid):
        for z in self.contenu["zones"]:
            if z["id"] == zid:
                return z
        return None

    def q_par_id(self, qid):
        zid = qid.split(":")[0]
        for q in self.questions.get(zid, []):
            if q["id"] == qid:
                return q
        return None

    def sauver_eleves(self):
        ecrire_json(F_ELEVES, self.eleves)

    def sauver_village(self):
        ecrire_json(F_VILLAGE, self.village)

    def interaction(self, iid):
        for it in self.village:
            if it["id"] == iid:
                return it
        return None

    def sauver_contenu(self):
        ecrire_json(F_CONTENU, self.contenu)

    def sauver_config(self):
        ecrire_json(F_CONFIG, self.config)


ETAT = None


def journaliser(entree):
    with open(F_JOURNAL, "a", encoding="utf-8") as f:
        f.write(json.dumps(entree, ensure_ascii=False) + "\n")


def lire_journal():
    res = []
    if os.path.exists(F_JOURNAL):
        with open(F_JOURNAL, encoding="utf-8") as f:
            for ligne in f:
                try:
                    res.append(json.loads(ligne))
                except ValueError:
                    pass
    return res


# --------------------------------------------------------------------------
#  Logique élève
# --------------------------------------------------------------------------
def nouvel_eleve(pseudo):
    return {"id": secrets.token_hex(4), "pseudo": pseudo, "pin": "%04d" % random.randint(0, 9999),
            "cree": aujourdhui(), "heros": None, "xp": 0, "or": 0, "potions": 0, "achats": [],
            "zones": {}, "leitner": {}, "notions": {}, "serie_defaites": 0, "village": [], "bonus_tentatives": {},
            "stats": {"rep": 0, "ok": 0, "sur": 0, "sur_faux": 0, "hes": 0, "hes_ok": 0}}


ID_PROF = "prof"


def profil_prof():
    """Profil de jeu de l'enseignant : hors liste des élèves, toutes cartes ouvertes, sans délai ni limite de tentatives,
    réponses non comptées dans les statistiques ni dans le raid."""
    e = ETAT.eleves.get("prof")
    if not e:
        e = nouvel_eleve("Professeur")
        e.update({"id": ID_PROF, "pin": "", "prof": True})
        ETAT.eleves["prof"] = e
        ETAT.sauver_eleves()
    return e


def est_prof(e):
    return bool(e and e.get("prof"))


def carte_par_region(region):
    r = norm(region)
    for c in CARTES:
        if r and (r == norm(c["nom"]) or r == norm(c.get("lecon", ""))):
            return c["id"]
    return "p01" if r == norm("Royaume de la Grammaire") else "village"


def carte_de(z):
    return z.get("carte") if z.get("carte") in IDS_CARTES else "village"


def liste_medias():
    """Tous les fichiers que le jeu peut demander, avec leur version.
    Les postes élèves en gardent une copie : sur un Wi-Fi faible, rien ne repasse par le réseau tant qu'un fichier ne change pas."""
    res = []
    for nom, info in etat_sons().items():
        if nom != "menu":           # la musique du menu ne sert pas dans le jeu (elle est déjà copiée à part)
            res.append({"chemin": "/sons/%s.mp3" % nom, "v": info["v"], "taille": info["taille"]})
    for cid, info in (ETAT.config.get("musiques_cartes") or {}).items():
        f = fichier_musique_carte(cid)
        if cid in IDS_CARTES and os.path.isfile(f):
            res.append({"chemin": "/medias/carte-" + cid, "v": info["v"], "taille": os.path.getsize(f)})
    for cle, info in ETAT.voix.items():
        f = fichier_voix(cle, info["ext"])
        if os.path.isfile(f):
            res.append({"chemin": "/medias/voix-" + cle, "v": info["v"], "taille": os.path.getsize(f)})
    for it in ETAT.village:
        f = fichier_son_village(it["id"])
        if it.get("son") == "mp3" and it.get("son_v") and os.path.isfile(f):
            res.append({"chemin": "/medias/vil-" + it["id"], "v": it["son_v"], "taille": os.path.getsize(f)})
    for z in ETAT.contenu["zones"]:
        for sorte, prefixe in (("image", "img"), ("musique", "mus")):
            info = z.get(sorte)
            f = info and fichier_media(z["id"], sorte, info.get("ext"))
            if f and os.path.isfile(f):
                res.append({"chemin": "/medias/%s-%s" % (prefixe, z["id"]), "v": info["v"], "taille": os.path.getsize(f)})
    return res


TEXTES_CARTE = {"nom": 60, "lecon": 80, "memo": 700}   # champs d'une carte que l'enseignant peut réécrire (longueur max)


def cartes_def():
    """Les cartes, avec les noms, titres de leçon et mémos réécrits par l'enseignant."""
    perso = ETAT.config.get("cartes_textes") or {}
    return [dict(c, **{k: v for k, v in (perso.get(c["id"]) or {}).items() if k in TEXTES_CARTE and v}) for c in CARTES]


def cartes_publiques(e=None, prof=False):
    mus = ETAT.config.get("musiques_cartes") or {}
    defauts = {c["id"]: c for c in CARTES}
    res = []
    for c in cartes_def():
        d = dict(c, ouverte=ETAT.carte_ouverte(c["id"], e), musique=mus.get(c["id"]), memo_voix=url_voix(c.get("memo")))
        if prof:
            d["defaut"] = {k: defauts[c["id"]].get(k, "") for k in TEXTES_CARTE}
        res.append(d)
    return res


def eleves_du_groupe(gid):
    """gid : None ou "*" = tous les élèves ; "" = élèves sans classe ; sinon l'identifiant d'une classe."""
    tous = list(ETAT.eleves["eleves"].values())
    if gid in (None, "*"):
        return tous
    if gid == "":
        return [e for e in tous if not ETAT.groupe(e.get("groupe"))]
    return [e for e in tous if e.get("groupe") == gid]


def nom_groupe(nom):
    nom = re.sub(r"\s+", " ", str(nom or "")).strip()[:30]
    if not nom:
        raise ErreurAPI("donnez un nom à la classe (ex. : 6e A)")
    return nom


def niveau(e):
    return 1 + e["xp"] // 100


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
                return niveau(e) >= c["niveau"]
    return False


def tentatives_max(e, z):
    return z.get("tentatives", 2) + e["bonus_tentatives"].get(z["id"], 0)


def statut_zone(e, z):
    s = e["zones"].get(z["id"], {})
    prerequis = [] if est_prof(e) else [p for p in z.get("prerequis", []) if not zone_vaincue(e, p)]
    scellee = not ETAT.carte_ouverte(carte_de(z), e)
    info = {"victoires": s.get("victoires", 0), "defaites": s.get("defaites", 0),
            "verrouillee": bool(prerequis) or scellee, "scellee": scellee,
            "manque": ["la carte est scellée par ton professeur"] if scellee else
                      [ETAT.zone(p)["nom"] for p in prerequis if ETAT.zone(p)]}
    if z["type"] in ("boss", "boss_lecon"):
        info["tentatives_restantes"] = max(0, tentatives_max(e, z) - s.get("tentatives", 0))
        info["meilleur"] = s.get("meilleur")
    else:
        auj = maintenant()
        info["rappels"] = sum(1 for q in ETAT.questions.get(z["id"], [])
                              if q["id"] in e["leitner"] and e["leitner"][q["id"]]["b"] < 5
                              and e["leitner"][q["id"]]["due"] <= auj)
    attente = ETAT.config["punition"]["delai_apres_defaite_min"] * 60 - (maintenant() - s.get("derniere_defaite", 0))
    info["attente_s"] = int(attente) if attente > 0 and not est_prof(e) else 0
    return info


def etat_public(e):
    cfg = ETAT.config
    catalogue = {}
    for cat, items in CATALOGUE.items():
        catalogue[cat] = [dict(it, dispo=item_disponible(e, cat, it["id"])) for it in items]
    return {
        "eleve": {"id": e["id"], "pseudo": e["pseudo"], "heros": e["heros"], "xp": e["xp"],
                  "niveau": niveau(e), "or": e["or"], "potions": e["potions"],
                  "maitrise": {n: notion_maitrisee(e["notions"].get(n, [])) for n in CLASSES},
                  "progression": {n: e["notions"].get(n, [])[-10:] for n in CLASSES},
                  "nb_maitrise": nb_maitrise(e), "prof": est_prof(e)},
        "cartes": cartes_publiques(e),
        "zones": [{"id": z["id"], "nom": z["nom"], "type": z["type"], "region": z.get("region", ""), "carte": carte_de(z),
                   "description": z.get("description", ""), "monstre": z.get("monstre", {}),
                   "image": z.get("image"), "musique": z.get("musique"),
                   "pv": z.get("pv", 100), "nb_questions": len(ETAT.questions.get(z["id"], [])),
                   "statut": statut_zone(e, z)} for z in ETAT.contenu["zones"]],
        "raid": cfg["raid"],
        "catalogue": catalogue, "palettes": PALETTES, "classes": CLASSES_HEROS,
        "prix_potion": PRIX_POTION, "punition": cfg["punition"], "version": VERSION_JEU,
        "coffres": {"actifs": bool(cfg["boutique"]["coffres_actifs"]),
                    "prix": {"petit": cfg["boutique"]["prix_petit"], "gros": cfg["boutique"]["prix_gros"]},
                    "taux": TAUX_COFFRES, "restants": len(pool_coffres()) if est_prof(e) else len(restants_coffres(e)),
                    "total": len(pool_coffres())},
        "village": village_public(e),
    }


def maj_leitner(e, qid, ok):
    INTERVALLES = [0, 1, 2, 4, 7, 14]
    L = e["leitner"].get(qid, {"b": 0, "due": 0})
    if ok:
        L["b"] = min(5, max(1, L["b"]) + 1)
    else:
        L["b"] = 1
    L["due"] = maintenant() + INTERVALLES[L["b"]] * 86400 - 3600  # marge d'une heure
    e["leitner"][qid] = L


def construire_file(e, z):
    qs = list(ETAT.questions.get(z["id"], []))
    random.shuffle(qs)
    if z["type"] in ("boss", "boss_lecon"):
        return [q["id"] for q in qs]
    auj = maintenant()
    dus = [q for q in qs if q["id"] in e["leitner"] and e["leitner"][q["id"]]["b"] < 5
           and e["leitner"][q["id"]]["due"] <= auj]
    autres = [q for q in qs if q not in dus]
    # les questions déjà acquises passent en dernier
    autres.sort(key=lambda q: e["leitner"].get(q["id"], {}).get("b", 0) >= 5)
    return [q["id"] for q in dus + autres]


def pv_heros(e):
    return ETAT.config["punition"]["pv_eleve"]


def combat_public(c):
    q = ETAT.q_par_id(c["file"][c["idx"]]) if c["idx"] < len(c["file"]) else None
    pub = question_publique(q) if q else None
    if pub is not None:
        pub["rappel"] = c["idx"] < c["nb_rappels"]
    return {"cid": c["cid"], "zone": c["zone"], "pv_e": c["pv_e"], "pv_e_max": c["pv_e_max"],
            "pv_m": c["pv_m"], "pv_m_max": c["pv_m_max"], "question": pub,
            "competence_utilisee": c["competence_utilisee"], "potion_utilisee": c["potion_utilisee"],
            "esquive": c["esquive"], "cri": c["cri"], "n": c["n"], "ok": c["ok"],
            "retires": c.get("retires", [])}


def fin_combat(e, c, victoire, motif=""):
    z = ETAT.zone(c["zone"])
    p = ETAT.config["punition"]
    s = e["zones"].setdefault(c["zone"], {"victoires": 0, "defaites": 0, "tentatives": 0})
    res = {"victoire": victoire, "motif": motif, "n": c["n"], "ok": c["ok"],
           "xp_avant": e["xp"], "or_avant": e["or"], "niveau_avant": niveau(e)}
    boss = z["type"] in ("boss", "boss_lecon")
    if boss:
        score = round(100 * c["ok"] / c["n"]) if c["n"] else 0
        s.setdefault("scores", []).append({"date": aujourdhui(), "score": score, "victoire": victoire,
                                           "n": c["n"], "ok": c["ok"]})
        if s.get("meilleur") is None or score > s["meilleur"]:
            s["meilleur"] = score
        res["score"] = score
    if victoire:
        premiere = s["victoires"] == 0
        rc = ETAT.config["recompenses"]
        cle = {"donjon": "donjon", "gardien": "gardien"}.get(z["type"], "boss")
        gain_xp, gain_or = rc["xp_" + cle], rc["or_" + cle]
        if not premiere:
            gain_xp, gain_or = gain_xp * rc["pct_rejouer"] // 100, gain_or * rc["pct_rejouer"] // 100
        e["xp"] += gain_xp + c["xp_gagne"]
        e["or"] += gain_or
        s["victoires"] += 1
        e["serie_defaites"] = 0
        res["premiere"] = premiere
    else:
        perte_or = e["or"] * p["perte_or_pct"] // 100
        e["or"] -= perte_or
        plancher = (niveau(e) - 1) * 100
        e["xp"] = max(plancher, e["xp"] + c["xp_gagne"] - p["perte_xp"])
        s["defaites"] += 1
        s["derniere_defaite"] = maintenant()
        e["serie_defaites"] += 1
        res["perte_or"] = perte_or
    s["derniere"] = aujourdhui()
    res.update({"xp": e["xp"], "or": e["or"], "niveau": niveau(e)})
    c["fini"] = True
    c["resultat"] = res
    ETAT.sauver_eleves()
    return res


# --------------------------------------------------------------------------
#  Gestionnaire HTTP
# --------------------------------------------------------------------------
TYPES = {".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8",
         ".css": "text/css; charset=utf-8", ".png": "image/png", ".svg": "image/svg+xml",
         ".ico": "image/x-icon", ".json": "application/json; charset=utf-8"}


class ErreurAPI(Exception):
    def __init__(self, msg, code=400):
        super().__init__(msg)
        self.code = code


class Gestionnaire(BaseHTTPRequestHandler):
    server_version = "Grimoire/1.0"

    def log_message(self, fmt, *args):
        pass  # console silencieuse

    # ---- envoi
    def envoyer(self, code, corps, type_="application/json; charset=utf-8", extra=None):
        if isinstance(corps, (dict, list)):
            corps = json.dumps(corps, ensure_ascii=False).encode("utf-8")
        elif isinstance(corps, str):
            corps = corps.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", type_)
        self.send_header("Content-Length", str(len(corps)))
        self.send_header("Cache-Control", "no-store")
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(corps)

    def corps_json(self):
        n = int(self.headers.get("Content-Length") or 0)
        chemin = urlparse(self.path).path
        limite = (TAILLE_MAX_SON * 4 // 3 + 10_000 if chemin in ("/api/prof/son", "/api/prof/media", "/api/prof/carte/musique", "/api/prof/village/son")
                  else TAILLE_MAX_VOIX * 4 // 3 + 10_000 if chemin == "/api/prof/voix/enregistrer"
                  else 2_000_000)
        if n > limite:
            # On lit (et jette) le corps pour pouvoir répondre proprement au lieu de couper la connexion.
            reste = min(n, 60_000_000)
            while reste > 0:
                bloc = self.rfile.read(min(reste, 1 << 20))
                if not bloc:
                    break
                reste -= len(bloc)
            raise ErreurAPI("fichier trop gros (maximum %d Mo)" % ((limite * 3 // 4) // 1_000_000 or 2))
        if not n:
            return {}
        try:
            return json.loads(self.rfile.read(n).decode("utf-8"))
        except ValueError:
            raise ErreurAPI("JSON invalide")

    def eleve(self):
        jeton = self.headers.get("X-Jeton", "")
        eid = ETAT.jetons_eleves.get(jeton)
        if eid == ID_PROF:
            return profil_prof()
        if not eid or eid not in ETAT.eleves["eleves"]:
            raise ErreurAPI("session expirée, reconnecte-toi", 401)
        return ETAT.eleves["eleves"][eid]

    def prof(self, jeton=None):
        jeton = jeton or self.headers.get("X-Jeton", "")
        if jeton not in ETAT.jetons_prof:
            raise ErreurAPI("accès enseignant requis", 401)

    def est_local(self):
        ip = self.client_address[0]
        if ip.startswith("::ffff:"):
            ip = ip[7:]
        return ip.startswith("127.") or ip == "::1"

    # ---- routes
    def do_GET(self):
        u = urlparse(self.path)
        try:
            if u.path.startswith("/api/"):
                with VERROU:
                    self.route_get(u)
            else:
                self.statique(u.path)
        except ErreurAPI as ex:
            self.envoyer(ex.code, {"erreur": str(ex)})
        except Exception as ex:  # pragma: no cover
            import traceback
            traceback.print_exc()
            self.envoyer(500, {"erreur": "erreur interne : %s" % ex})

    def do_POST(self):
        u = urlparse(self.path)
        try:
            data = self.corps_json()
            with VERROU:
                self.route_post(u.path, data)
        except ErreurAPI as ex:
            self.envoyer(ex.code, {"erreur": str(ex)})
        except Exception as ex:  # pragma: no cover
            import traceback
            traceback.print_exc()
            self.envoyer(500, {"erreur": "erreur interne : %s" % ex})

    def statique(self, chemin):
        if chemin in ("/", ""):
            chemin = "/index.html"
        if chemin == "/prof":
            chemin = "/prof.html"
        m = re.fullmatch(r"/sons/([a-z]+)\.mp3", chemin)
        if m:
            f = os.path.join(SONS, m.group(1) + ".mp3")
            if m.group(1) not in NOMS_SONS or not os.path.isfile(f):
                return self.envoyer(404, "Introuvable", "text/plain; charset=utf-8")
            with open(f, "rb") as fh:
                return self.envoyer(200, fh.read(), "audio/mpeg")
        m = re.fullmatch(r"/medias/carte-([a-z0-9]+)", chemin)
        if m:
            f = fichier_musique_carte(m.group(1))
            if m.group(1) not in IDS_CARTES or not os.path.isfile(f):
                return self.envoyer(404, "Introuvable", "text/plain; charset=utf-8")
            with open(f, "rb") as fh:
                return self.envoyer(200, fh.read(), "audio/mpeg")
        m = re.fullmatch(r"/medias/voix-([0-9a-f]{16})", chemin)
        if m:
            info = ETAT.voix.get(m.group(1))
            f = info and fichier_voix(m.group(1), info["ext"])
            if not f or not os.path.isfile(f):
                return self.envoyer(404, "Introuvable", "text/plain; charset=utf-8")
            with open(f, "rb") as fh:
                return self.envoyer(200, fh.read(), TYPES_VOIX[info["ext"]])
        m = re.fullmatch(r"/medias/vil-([a-z0-9\-]+)", chemin)
        if m:
            f = fichier_son_village(m.group(1))
            if not ETAT.interaction(m.group(1)) or not os.path.isfile(f):
                return self.envoyer(404, "Introuvable", "text/plain; charset=utf-8")
            with open(f, "rb") as fh:
                return self.envoyer(200, fh.read(), "audio/mpeg")
        m = re.fullmatch(r"/medias/(img|mus)-([a-z0-9\-]+)", chemin)
        if m:
            z = ETAT.zone(m.group(2))
            sorte = "image" if m.group(1) == "img" else "musique"
            info = z and z.get(sorte)
            f = info and fichier_media(z["id"], sorte, info.get("ext"))
            if not f or not os.path.isfile(f):
                return self.envoyer(404, "Introuvable", "text/plain; charset=utf-8")
            with open(f, "rb") as fh:
                return self.envoyer(200, fh.read(), "audio/mpeg" if sorte == "musique" else TYPES_IMAGE[info["ext"]])
        f = os.path.normpath(os.path.join(WEB, chemin.lstrip("/")))
        if not f.startswith(WEB) or not os.path.isfile(f):
            self.envoyer(404, "Introuvable", "text/plain; charset=utf-8")
            return
        with open(f, "rb") as fh:
            self.envoyer(200, fh.read(), TYPES.get(os.path.splitext(f)[1], "application/octet-stream"))

    def route_get(self, u):
        p = u.path
        if p == "/api/eleves":
            rangs = {g["id"]: (i, g["nom"]) for i, g in enumerate(ETAT.config.get("groupes", []))}
            liste = sorted(({"id": e["id"], "pseudo": e["pseudo"], "classe": rangs.get(e.get("groupe"), (999, ""))[1],
                             "rang": rangs.get(e.get("groupe"), (999, ""))[0]} for e in ETAT.eleves["eleves"].values()),
                           key=lambda x: x["pseudo"].lower())
            return self.envoyer(200, liste)
        if p == "/api/etat":
            return self.envoyer(200, etat_public(self.eleve()))
        if p == "/api/sons":
            return self.envoyer(200, etat_sons())
        if p == "/api/medias":
            return self.envoyer(200, {"fichiers": liste_medias()})
        if p == "/api/version":
            return self.envoyer(200, {"version": VERSION_JEU})
        if p == "/api/prof/local":
            return self.envoyer(200, {"local": self.est_local(), "port": self.server.server_address[1]})
        if p == "/api/prof/etat":
            self.prof()
            return self.envoyer(200, self.etat_prof())
        if p == "/api/prof/erreurs":
            self.prof()
            return self.envoyer(200, self.erreurs_frequentes((parse_qs(u.query, keep_blank_values=True).get("groupe") or [None])[0]))
        if p == "/api/prof/export.csv":
            q = parse_qs(u.query, keep_blank_values=True)
            self.prof((q.get("jeton") or [""])[0])
            gid = (q.get("groupe") or [None])[0]
            g = ETAT.groupe(gid)
            suffixe = ("_" + re.sub(r"[^A-Za-z0-9]+", "-", "".join(ch for ch in unicodedata.normalize("NFD", g["nom"]) if not unicodedata.combining(ch))).strip("-")) if g else ("_sans-classe" if gid == "" else "")
            return self.envoyer(200, self.export_csv(gid), "text/csv; charset=utf-8",
                                {"Content-Disposition": 'attachment; filename="grimoire_resultats%s_%s.csv"' % (suffixe, aujourdhui())})
        raise ErreurAPI("route inconnue", 404)

    def route_post(self, p, d):
        # ---------------- élèves
        if p == "/api/connexion":
            e = ETAT.eleves["eleves"].get(d.get("id"))
            if not e or str(d.get("pin", "")) != e["pin"]:
                time.sleep(0.6)
                raise ErreurAPI("code secret incorrect", 403)
            jeton = secrets.token_urlsafe(18)
            ETAT.jetons_eleves[jeton] = e["id"]
            return self.envoyer(200, {"jeton": jeton, "etat": etat_public(e)})
        if p == "/api/deconnexion":
            # Révoque côté serveur la session de jeu présentée et, si le poste la détenait,
            # la session enseignant ouverte dans le même onglet (retour au menu, déconnexion).
            eid = ETAT.jetons_eleves.pop(self.headers.get("X-Jeton", ""), None)
            jp = str(d.get("jeton_prof") or "")
            if jp:
                ETAT.jetons_prof.discard(jp)
            return self.envoyer(200, {"ok": True, "prof": eid == ID_PROF})
        if p == "/api/profil":
            e = self.eleve()
            return self.envoyer(200, self.maj_profil(e, d))
        if p == "/api/acheter":
            e = self.eleve()
            return self.envoyer(200, self.acheter(e, d))
        if p == "/api/village/interagir":
            e = self.eleve()
            return self.envoyer(200, self.interagir_village(e, d))
        if p.startswith("/api/combat/"):
            e = self.eleve()
            return self.envoyer(200, self.combat(e, p.rsplit("/", 1)[1], d))
        # ---------------- enseignant
        if p == "/api/prof/connexion":
            if d.get("mot_de_passe") != ETAT.config["mot_de_passe_prof"]:
                time.sleep(0.8)
                raise ErreurAPI("mot de passe incorrect", 403)
            jeton = secrets.token_urlsafe(24)
            ETAT.jetons_prof.add(jeton)
            return self.envoyer(200, {"jeton": jeton})
        if p == "/api/prof/reinitialiser":
            # Mot de passe oublié : autorisé UNIQUEMENT depuis le PC qui héberge le serveur.
            # Qui a la main sur ce PC a de toute façon accès aux fichiers de données.
            if not self.est_local():
                time.sleep(0.8)
                raise ErreurAPI("Réinitialisation impossible depuis ce poste : faites-la sur le PC "
                                "qui héberge la partie (menu Héberger → Mot de passe oublié).", 403)
            mdp = str(d.get("mot_de_passe") or "")
            if len(mdp) < 6:
                raise ErreurAPI("le mot de passe doit faire au moins 6 caractères")
            ETAT.config["mot_de_passe_prof"] = mdp
            ETAT.sauver_config()
            ETAT.jetons_prof.clear()
            jeton = secrets.token_urlsafe(24)
            ETAT.jetons_prof.add(jeton)
            print("[grimoire] Mot de passe enseignant réinitialisé depuis ce poste (%s)." % aujourdhui(), flush=True)
            return self.envoyer(200, {"jeton": jeton})
        if p == "/api/prof/jouer":
            if "mot_de_passe" in d:
                if d.get("mot_de_passe") != ETAT.config["mot_de_passe_prof"]:
                    time.sleep(0.8)
                    raise ErreurAPI("mot de passe incorrect", 403)
            else:
                self.prof()
            e = profil_prof()
            jeton = secrets.token_urlsafe(18)
            ETAT.jetons_eleves[jeton] = ID_PROF
            return self.envoyer(200, {"jeton": jeton, "etat": etat_public(e)})
        if p.startswith("/api/prof/"):
            self.prof()
            return self.envoyer(200, self.action_prof(p[len("/api/prof/"):], d))
        raise ErreurAPI("route inconnue", 404)

    # ---- profil / boutique
    def maj_profil(self, e, d):
        classe = d.get("classe")
        if classe not in CLASSES_HEROS:
            raise ErreurAPI("classe de héros inconnue")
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
        ETAT.sauver_eleves()
        return etat_public(e)

    def interagir_village(self, e, d):
        """Une découverte du village : l'or n'est donné qu'une fois, et seulement après une bonne réponse s'il y a une question."""
        it = ETAT.interaction(str(d.get("id", "")))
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
                    ETAT.sauver_eleves()
                return dict(res, etat=etat_public(e))
            res["bonne"] = q["bonne"]
        if not res["deja"]:
            fait.append(it["id"])
            res["gain"] = it.get("or", 0)
            e["or"] += res["gain"]
            ETAT.sauver_eleves()
        return dict(res, etat=etat_public(e))

    def ouvrir_coffre(self, e, taille):
        b = ETAT.config["boutique"]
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
        ETAT.sauver_eleves()
        return {"etat": etat_public(e), "gain": {"cat": cat, "id": it["id"], "nom": it["nom"], "rarete": it["rarete"]}}

    def acheter(self, e, d):
        if str(d.get("item", "")).startswith("coffre:"):
            return self.ouvrir_coffre(e, d["item"].split(":", 1)[1])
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
        ETAT.sauver_eleves()
        return etat_public(e)

    # ---- combat
    def combat(self, e, action, d):
        p = ETAT.config["punition"]
        if action == "debut":
            if not e["heros"]:
                raise ErreurAPI("crée d'abord ton héros")
            z = ETAT.zone(d.get("zone"))
            if not z:
                raise ErreurAPI("zone inconnue")
            st = statut_zone(e, z)
            if st["scellee"]:
                raise ErreurAPI("cette carte est encore scellée : ton professeur ne l'a pas encore ouverte")
            if st["verrouillee"]:
                raise ErreurAPI("zone verrouillée : bats d'abord " + ", ".join(st["manque"]))
            if st["attente_s"] > 0:
                raise ErreurAPI("tu dois récupérer après ta défaite : encore %d s" % st["attente_s"])
            if not ETAT.questions.get(z["id"]):
                raise ErreurAPI("cette zone ne contient pas encore de questions")
            for cid, c in list(ETAT.combats.items()):   # un seul combat à la fois
                if c["eleve"] == e["id"] and not c["fini"]:
                    fin_combat(e, c, False, "Combat abandonné")
            if z["type"] in ("boss", "boss_lecon") and not est_prof(e):
                if st["tentatives_restantes"] <= 0:
                    raise ErreurAPI("plus de tentative : demande à ton professeur")
                s = e["zones"].setdefault(z["id"], {"victoires": 0, "defaites": 0, "tentatives": 0})
                s["tentatives"] = s.get("tentatives", 0) + 1
                ETAT.sauver_eleves()
            file_q = construire_file(e, z)
            nb_rappels = 0 if z["type"] in ("boss", "boss_lecon") else st.get("rappels", 0)
            cid = secrets.token_hex(8)
            c = {"cid": cid, "eleve": e["id"], "zone": z["id"], "file": file_q, "idx": 0,
                 "nb_rappels": nb_rappels, "pv_e": pv_heros(e), "pv_e_max": pv_heros(e),
                 "pv_m": z.get("pv", 100), "pv_m_max": z.get("pv", 100), "servi": maintenant(),
                 "competence_utilisee": False, "potion_utilisee": False, "esquive": False, "cri": False,
                 "n": 0, "ok": 0, "xp_gagne": 0, "fini": False, "debut": maintenant()}
            ETAT.combats[cid] = c
            return combat_public(c)

        c = ETAT.combats.get(d.get("cid"))
        if not c or c["eleve"] != e["id"]:
            raise ErreurAPI("combat introuvable (le serveur a peut-être redémarré)", 404)
        if c["fini"]:
            return {"fini": True, "resultat": c["resultat"]}
        z = ETAT.zone(c["zone"])

        if action == "abandon":
            res = fin_combat(e, c, False, "Tu as fui le combat : c'est une défaite.")
            return {"fini": True, "resultat": res}

        if action == "potion":
            if c["potion_utilisee"] or e["potions"] <= 0:
                raise ErreurAPI("pas de potion disponible")
            e["potions"] -= 1
            c["potion_utilisee"] = True
            c["pv_e"] = min(c["pv_e_max"], c["pv_e"] + 30)
            ETAT.sauver_eleves()
            return combat_public(c)

        if action == "competence":
            if c["competence_utilisee"]:
                raise ErreurAPI("compétence déjà utilisée dans ce combat")
            cl = e["heros"]["classe"]
            q = ETAT.q_par_id(c["file"][c["idx"]])
            if cl == "mage":
                if q["type"] not in ("classe", "qcm"):
                    raise ErreurAPI("la Clairvoyance ne marche que sur une question à choix")
                fausses = [x for x in q["choix"] if norm(x) != norm(q["reponse"])]
                random.shuffle(fausses)
                c["retires"] = fausses[:max(1, len(fausses) // 2)]
            elif cl == "voleur":
                c["esquive"] = True
            elif cl == "guerrier":
                c["cri"] = True
            elif cl == "druide":
                c["pv_e"] = min(c["pv_e_max"], c["pv_e"] + 25)
            c["competence_utilisee"] = True
            return combat_public(c)

        if action == "repondre":
            if not est_prof(e) and maintenant() - c["servi"] < p["delai_min_reponse_s"] - 0.3:
                raise ErreurAPI("Prends le temps de lire la question !", 429)
            q = ETAT.q_par_id(c["file"][c["idx"]])
            certitude = "sur" if d.get("certitude") == "sur" else "hesitant"
            ok = verifier(q, d.get("reponse"))
            deja_acquise = e["leitner"].get(q["id"], {}).get("b", 0) >= 5
            maj_leitner(e, q["id"], ok)
            if q.get("notion") in CLASSES:
                h = e["notions"].setdefault(q["notion"], [])
                h.append([aujourdhui(), 1 if ok else 0])
                del h[:-20]
            st = e["stats"]
            st["rep"] += 1
            st["ok"] += ok
            if certitude == "sur":
                st["sur"] += 1
                st["sur_faux"] += (not ok)
            else:
                st["hes"] += 1
                st["hes_ok"] += ok
            c["n"] += 1
            degats_m = degats_e = 0
            esquive = False
            if ok:
                c["ok"] += 1
                degats_m = p["degats_bonne_sur"] if certitude == "sur" else p["degats_bonne_hesitant"]
                if c["cri"]:
                    degats_m *= 2
                    c["cri"] = False
                c["pv_m"] = max(0, c["pv_m"] - degats_m)
                c["xp_gagne"] += 1 if deja_acquise else ETAT.config["recompenses"]["xp_bonne_reponse"]
                if ETAT.config["raid"].get("actif") and not est_prof(e):
                    ETAT.config["raid"]["degats"] = min(ETAT.config["raid"]["pv_max"],
                                                       ETAT.config["raid"]["degats"] + 1)
                    ETAT.sauver_config()
            else:
                degats_e = p["degats_erreur_sur"] if certitude == "sur" else p["degats_erreur"]
                if c["esquive"]:
                    esquive, degats_e, c["esquive"] = True, 0, False
                c["pv_e"] = max(0, c["pv_e"] - degats_e)
            if not est_prof(e):
                journaliser({"t": datetime.now().isoformat(timespec="seconds"), "e": e["id"], "z": c["zone"],
                             "q": q["id"], "ok": ok, "c": certitude,
                             "r": d.get("reponse") if q["type"] != "trouver"
                             else " ".join(q["jetons"][int(i)]["t"] for i in (d.get("reponse") or [])
                                           if str(i).isdigit() and int(i) < len(q["jetons"]))})
            retour = {"correct": ok, "solution": solution(q), "explication": explication(q),
                      "degats_m": degats_m, "degats_e": degats_e, "esquive": esquive,
                      "cibles": q.get("cibles") if q["type"] == "trouver" else None}
            c["idx"] += 1
            c["retires"] = []
            res = None
            if c["pv_m"] <= 0:
                res = fin_combat(e, c, True)
            elif c["pv_e"] <= 0:
                res = fin_combat(e, c, False, "Tes points de vie sont tombés à zéro.")
            elif c["idx"] >= len(c["file"]):
                if z["type"] in ("boss", "boss_lecon"):
                    res = fin_combat(e, c, False, "Le boss s'est enfui : plus aucune question disponible.")
                else:
                    c["file"] = construire_file(e, z)
                    c["idx"], c["nb_rappels"] = 0, 0
            if res is None:
                ETAT.sauver_eleves()
                c["servi"] = maintenant()
                retour["etat"] = combat_public(c)
            else:
                retour["fini"] = True
                retour["resultat"] = res
                retour["etat"] = combat_public(c)
            return retour
        raise ErreurAPI("action inconnue", 404)

    # ---- enseignant
    def etat_prof(self):
        eleves = []
        for e in sorted(ETAT.eleves["eleves"].values(), key=lambda x: x["pseudo"].lower()):
            st = e["stats"]
            eleves.append({
                "id": e["id"], "pseudo": e["pseudo"], "pin": e["pin"],
                "groupe": e.get("groupe") if ETAT.groupe(e.get("groupe")) else "",
                "heros": e["heros"], "niveau": niveau(e), "xp": e["xp"], "or": e["or"],
                "serie_defaites": e["serie_defaites"],
                "maitrise": {n: notion_maitrisee(e["notions"].get(n, [])) for n in CLASSES},
                "taux_notions": {n: (round(100 * sum(r for _, r in e["notions"][n][-10:]) /
                                           len(e["notions"][n][-10:])) if e["notions"].get(n) else None)
                                 for n in CLASSES},
                "zones": {zid: {k: v for k, v in s.items() if k != "derniere_defaite"}
                          for zid, s in e["zones"].items()},
                "bonus_tentatives": e["bonus_tentatives"],
                "stats": st,
                "taux": round(100 * st["ok"] / st["rep"]) if st["rep"] else None,
                "fausses_certitudes": round(100 * st["sur_faux"] / st["sur"]) if st["sur"] else None,
            })
        zones = []
        for z in ETAT.contenu["zones"]:
            zz = dict(z)
            zz["nb_questions"] = len(ETAT.questions.get(z["id"], []))
            zz["erreurs"] = ETAT.erreurs_contenu.get(z["id"], [])
            zones.append(zz)
        return {"eleves": eleves, "zones": zones, "config": {k: v for k, v in ETAT.config.items()
                                                             if k != "mot_de_passe_prof"},
                "classes": CLASSES, "cartes": cartes_publiques(prof=True), "version": VERSION_JEU,
                "village": ETAT.village,
                "profil_prof": (lambda e: {"heros": (e.get("heros") or {}).get("nom"), "niveau": niveau(e), "or": e["or"]}
                                if e else None)(ETAT.eleves.get("prof")),
                "groupes": [dict(g, n=len(eleves_du_groupe(g["id"]))) for g in ETAT.config.get("groupes", [])],
                "sans_groupe": len(eleves_du_groupe(""))}

    def erreurs_frequentes(self, groupe=None):
        par_q, par_notion = {}, {}
        ids = None if groupe in (None, "*") else {e["id"] for e in eleves_du_groupe(groupe)}
        for j in lire_journal():
            if ids is not None and j.get("e") not in ids:
                continue
            qj = ETAT.q_par_id(j["q"])
            if qj:
                pn = par_notion.setdefault(qj.get("notion") or "—", {"n": 0, "faux": 0})
                pn["n"] += 1
                pn["faux"] += not j["ok"]
            s = par_q.setdefault(j["q"], {"n": 0, "faux": 0, "sur_faux": 0, "reponses": {}})
            s["n"] += 1
            if not j["ok"]:
                s["faux"] += 1
                s["sur_faux"] += j.get("c") == "sur"
                r = str(j.get("r"))
                s["reponses"][r] = s["reponses"].get(r, 0) + 1
        res = []
        for qid, s in par_q.items():
            q = ETAT.q_par_id(qid)
            if not q or s["n"] < 2:
                continue
            z = ETAT.zone(qid.split(":")[0])
            intitule = q.get("enonce") or ((q.get("consigne", "") + " ") if q["type"] == "trouver" else "")
            if q["type"] in ("classe", "trouver"):
                intitule += " ".join(("[" + j["t"] + "]") if (q["type"] == "classe" and i in q["cibles"])
                                     else j["t"] for i, j in enumerate(q["jetons"]))
            frequente = max(s["reponses"].items(), key=lambda kv: kv[1])[0] if s["reponses"] else ""
            res.append({"qid": qid, "zone": z["nom"] if z else "", "question": intitule,
                        "solution": solution(q), "notion": q.get("notion", ""), "n": s["n"],
                        "faux": s["faux"], "taux_erreur": round(100 * s["faux"] / s["n"]),
                        "sur_faux": s["sur_faux"], "erreur_frequente": frequente})
        res.sort(key=lambda r: (-r["taux_erreur"], -r["n"]))
        return {"questions": res[:80], "notions": par_notion}

    def export_csv(self, groupe=None):
        sortie = io.StringIO()
        w = csv.writer(sortie, delimiter=";")
        zones = ETAT.contenu["zones"]
        noms = {g["id"]: g["nom"] for g in ETAT.config.get("groupes", [])}
        garder = {e["id"] for e in eleves_du_groupe(groupe)}
        entete = ["Pseudo", "Classe", "Héros", "Classe du héros", "Niveau", "Réponses", "% réussite", "% fausses certitudes",
                  "Défaites d'affilée"] + ["Maîtrise " + n for n in CLASSES]
        for z in zones:
            if z["type"] in ("boss", "boss_lecon"):
                entete += [z["nom"] + " : meilleur score %", z["nom"] + " : vaincu", z["nom"] + " : tentatives"]
            else:
                entete += [z["nom"] + " : victoires", z["nom"] + " : défaites"]
        w.writerow(entete)
        for e in self.etat_prof()["eleves"]:
            if e["id"] not in garder:
                continue
            ligne = [e["pseudo"], noms.get(e["groupe"], ""), (e["heros"] or {}).get("nom", ""), (e["heros"] or {}).get("classe", ""),
                     e["niveau"], e["stats"]["rep"], e["taux"] if e["taux"] is not None else "",
                     e["fausses_certitudes"] if e["fausses_certitudes"] is not None else "",
                     e["serie_defaites"]] + ["oui" if e["maitrise"][n] else "non" for n in CLASSES]
            for z in zones:
                s = e["zones"].get(z["id"], {})
                if z["type"] in ("boss", "boss_lecon"):
                    ligne += [s.get("meilleur", ""), "oui" if s.get("victoires") else "non", s.get("tentatives", 0)]
                else:
                    ligne += [s.get("victoires", 0), s.get("defaites", 0)]
            w.writerow(ligne)
        return "﻿" + sortie.getvalue()

    def action_prof(self, action, d):
        el = ETAT.eleves["eleves"]
        if action == "eleves/ajouter":
            gid = d.get("groupe") or ""
            if gid and not ETAT.groupe(gid):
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
            ETAT.sauver_eleves()
            return {"ajoutes": ajoutes}
        if action == "profil_prof/remise_a_zero":
            e = profil_prof()
            neuf = nouvel_eleve("Professeur")
            neuf.update({"id": ID_PROF, "pin": "", "prof": True, "heros": e.get("heros") if d.get("garder_heros", True) else None})
            e.clear()
            e.update(neuf)
            ETAT.sauver_eleves()
            return {"ok": True}
        if action == "eleves/remise_a_zero":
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
            ETAT.sauver_eleves()
            return {"ok": True, "n": len(cibles)}
        if action == "eleves/groupe":
            gid = d.get("groupe") or ""
            if gid and not ETAT.groupe(gid):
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
            ETAT.sauver_eleves()
            return {"ok": True, "n": n}
        if action == "groupes/creer":
            nom = nom_groupe(d.get("nom"))
            groupes = ETAT.config.setdefault("groupes", [])
            if any(g["nom"].lower() == nom.lower() for g in groupes):
                raise ErreurAPI("cette classe existe déjà")
            # la nouvelle classe part des cartes ouvertes actuelles : rien ne change pour les élèves qu'on y range
            g = {"id": "g" + secrets.token_hex(3), "nom": nom, "cartes_ouvertes": list(ETAT.config.get("cartes_ouvertes", []))}
            groupes.append(g)
            ETAT.sauver_config()
            return {"ok": True, "groupe": g}
        if action in ("groupes/renommer", "groupes/supprimer"):
            g = ETAT.groupe(d.get("id"))
            if not g:
                raise ErreurAPI("classe introuvable")
            if action == "groupes/renommer":
                nom = nom_groupe(d.get("nom"))
                if any(x is not g and x["nom"].lower() == nom.lower() for x in ETAT.config["groupes"]):
                    raise ErreurAPI("une autre classe porte déjà ce nom")
                g["nom"] = nom
            else:
                for e in eleves_du_groupe(g["id"]):     # les élèves restent, sans classe, avec leur progression
                    e.pop("groupe", None)
                ETAT.config["groupes"] = [x for x in ETAT.config["groupes"] if x is not g]
                ETAT.sauver_eleves()
            ETAT.sauver_config()
            return {"ok": True}
        if action in ("eleves/supprimer", "eleves/pin", "eleves/tentative", "eleves/reinit_heros"):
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
            ETAT.sauver_eleves()
            return {"ok": True}
        if action == "config":
            pun = d.get("punition") or {}
            for k in CONFIG_DEFAUT["punition"]:
                if k in pun:
                    try:
                        v = int(pun[k])
                    except (TypeError, ValueError):
                        raise ErreurAPI("valeur invalide pour %s" % k)
                    if not 0 <= v <= 1000:
                        raise ErreurAPI("valeur hors limites pour %s" % k)
                    ETAT.config["punition"][k] = v
            if ETAT.config["punition"]["pv_eleve"] < 1:
                ETAT.config["punition"]["pv_eleve"] = 1
            rec = d.get("recompenses") or {}
            for k in CONFIG_DEFAUT["recompenses"]:
                if k in rec:
                    try:
                        v = int(rec[k])
                    except (TypeError, ValueError):
                        raise ErreurAPI("valeur invalide pour %s" % k)
                    if not 0 <= v <= 10000:
                        raise ErreurAPI("valeur hors limites pour %s" % k)
                    ETAT.config["recompenses"][k] = v
            bq = d.get("boutique") or {}
            if "coffres_actifs" in bq:
                ETAT.config["boutique"]["coffres_actifs"] = bool(bq["coffres_actifs"])
            for k in ("prix_petit", "prix_gros"):
                if k in bq:
                    try:
                        v = int(bq[k])
                    except (TypeError, ValueError):
                        raise ErreurAPI("valeur invalide pour %s" % k)
                    if not 1 <= v <= 10000:
                        raise ErreurAPI("prix de coffre hors limites (1 à 10000)")
                    ETAT.config["boutique"][k] = v
            r = d.get("raid") or {}
            if "nom" in r:
                ETAT.config["raid"]["nom"] = str(r["nom"])[:60]
            if "pv_max" in r:
                ETAT.config["raid"]["pv_max"] = max(1, int(r["pv_max"]))
            if "actif" in r:
                ETAT.config["raid"]["actif"] = bool(r["actif"])
            if r.get("remettre_a_zero"):
                ETAT.config["raid"]["degats"] = 0
            if d.get("mot_de_passe"):
                if len(d["mot_de_passe"]) < 6:
                    raise ErreurAPI("le mot de passe doit faire au moins 6 caractères")
                ETAT.config["mot_de_passe_prof"] = d["mot_de_passe"]
            ETAT.sauver_config()
            return {"ok": True}
        if action == "voix/liste":
            return {"rubriques": textes_a_lire(str(d.get("carte", ""))),
                    "orphelines": len(set(ETAT.voix) - toutes_cles_voix())}
        if action == "voix/enregistrer":
            texte = re.sub(r"\s+", " ", str(d.get("texte") or "")).strip()
            if not texte or len(texte) > 2000:
                raise ErreurAPI("texte à lire manquant ou trop long")
            import base64
            try:
                b = base64.b64decode(str(d.get("donnees") or ""), validate=True)
            except ValueError:
                raise ErreurAPI("enregistrement illisible")
            if not b:
                raise ErreurAPI("enregistrement vide")
            if len(b) > TAILLE_MAX_VOIX:
                raise ErreurAPI("enregistrement trop long (5 Mo maximum, environ 5 minutes)")
            ext = type_voix(b)
            if not ext:
                raise ErreurAPI("format audio non reconnu (MP3, OGG, WEBM ou WAV)")
            cle, ancien = cle_voix(texte), ETAT.voix.get(cle_voix(texte))
            if ancien and os.path.isfile(fichier_voix(cle, ancien["ext"])):
                os.remove(fichier_voix(cle, ancien["ext"]))
            os.makedirs(MEDIAS, exist_ok=True)
            with open(fichier_voix(cle, ext) + ".tmp", "wb") as fh:
                fh.write(b)
            os.replace(fichier_voix(cle, ext) + ".tmp", fichier_voix(cle, ext))
            ETAT.voix[cle] = {"v": int(time.time() * 1000), "ext": ext, "texte": texte[:120]}
            ecrire_json(F_VOIX, ETAT.voix)
            return {"ok": True, "cle": cle, "voix": ETAT.voix[cle]}
        if action == "voix/supprimer":
            cle = str(d.get("cle", ""))
            info = ETAT.voix.pop(cle, None)
            if info and os.path.isfile(fichier_voix(cle, info["ext"])):
                os.remove(fichier_voix(cle, info["ext"]))
            ecrire_json(F_VOIX, ETAT.voix)
            return {"ok": True}
        if action == "voix/nettoyer":
            utiles, n = toutes_cles_voix(), 0
            for cle in [k for k in ETAT.voix if k not in utiles]:
                info = ETAT.voix.pop(cle)
                if os.path.isfile(fichier_voix(cle, info["ext"])):
                    os.remove(fichier_voix(cle, info["ext"]))
                n += 1
            ecrire_json(F_VOIX, ETAT.voix)
            return {"ok": True, "supprimees": n}
        if action == "village/enregistrer":
            din = d.get("interaction") or {}
            ancien = ETAT.interaction(str(din.get("id") or "")) if din.get("id") else None
            it = valider_interaction(din, ancien)
            if ancien:
                ETAT.village[ETAT.village.index(ancien)] = it
                if it["son"] != "mp3" and os.path.isfile(fichier_son_village(it["id"])):
                    os.remove(fichier_son_village(it["id"]))
            else:
                if len(ETAT.village) >= len(PLACES_MAISONS) + len(PLACES_EXTERIEUR):
                    raise ErreurAPI("le village est plein")
                ETAT.village.append(it)
            ETAT.sauver_village()
            return {"ok": True, "id": it["id"], "village": ETAT.village}
        if action == "village/supprimer":
            it = ETAT.interaction(str(d.get("id", "")))
            if not it:
                raise ErreurAPI("interaction introuvable")
            ETAT.village.remove(it)
            if os.path.isfile(fichier_son_village(it["id"])):
                os.remove(fichier_son_village(it["id"]))
            ETAT.sauver_village()
            return {"ok": True, "village": ETAT.village}
        if action == "village/defaut":
            import copy
            for it in ETAT.village:
                if os.path.isfile(fichier_son_village(it["id"])):
                    os.remove(fichier_son_village(it["id"]))
            ETAT.village = copy.deepcopy(VILLAGE_DEFAUT)
            ETAT.sauver_village()
            return {"ok": True, "village": ETAT.village}
        if action == "village/son":
            it = ETAT.interaction(str(d.get("id", "")))
            if not it:
                raise ErreurAPI("enregistrez d'abord l'interaction, puis importez son MP3")
            import base64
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
            ETAT.sauver_village()
            return {"ok": True, "village": ETAT.village}
        if action == "son":
            nom = d.get("nom")
            if nom not in NOMS_SONS:
                raise ErreurAPI("son inconnu")
            f = os.path.join(SONS, nom + ".mp3")
            if d.get("supprimer"):
                if os.path.isfile(f):
                    os.remove(f)
                return {"ok": True, "sons": etat_sons()}
            import base64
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
            os.makedirs(SONS, exist_ok=True)
            tmp = f + ".tmp"
            with open(tmp, "wb") as fh:
                fh.write(b)
            os.replace(tmp, f)
            return {"ok": True, "sons": etat_sons()}
        if action == "zone":
            zin = d.get("zone") or {}
            zid = re.sub(r"[^a-z0-9\-]", "", str(zin.get("id", "")).lower())
            if not zid:
                raise ErreurAPI("identifiant de zone manquant (lettres, chiffres, tirets)")
            if zin.get("type") not in ("donjon", "gardien", "boss", "boss_lecon"):
                raise ErreurAPI("type de zone invalide")
            z = ETAT.zone(zid)
            if z is None:
                z = {"id": zid}
                ETAT.contenu["zones"].append(z)
            for k in ("nom", "type", "region", "description", "notion", "texte"):
                if k in zin:
                    z[k] = str(zin[k])
            z["carte"] = zin.get("carte") if zin.get("carte") in IDS_CARTES else z.get("carte", "village")
            z["pv"] = max(10, int(zin.get("pv", z.get("pv", 100))))
            z["tentatives"] = max(1, int(zin.get("tentatives", z.get("tentatives", 2))))
            z["prerequis"] = [p for p in zin.get("prerequis", z.get("prerequis", [])) if ETAT.zone(p) and p != zid]
            choix = [c for c in zin.get("choix_classes", z.get("choix_classes", [])) if c in CLASSES]
            z["choix_classes"] = choix
            m = zin.get("monstre") or z.get("monstre") or {}
            z["monstre"] = {"type": str(m.get("type", "slime")), "nom": str(m.get("nom", "Monstre"))[:40],
                            "couleur": str(m.get("couleur", "#6ab04c"))[:9]}
            ETAT.sauver_contenu()
            ETAT.reindexer()
            return {"ok": True, "nb_questions": len(ETAT.questions.get(zid, [])),
                    "erreurs": ETAT.erreurs_contenu.get(zid, [])}
        if action == "zone/verifier":
            # Lecture des questions sans rien enregistrer : l'éditeur signale les lignes illisibles au fil de la frappe.
            zin = d.get("zone") or {}
            essai = {"id": "essai", "texte": str(zin.get("texte", "")), "notion": str(zin.get("notion", "")),
                     "choix_classes": [c for c in zin.get("choix_classes", []) if c in CLASSES]}
            qs, errs = parser_zone(essai)
            return {"ok": True, "nb_questions": len(qs), "erreurs": errs, "classes": CLASSES}
        if action == "carte/textes":
            cid = d.get("carte")
            if cid not in IDS_CARTES:
                raise ErreurAPI("carte inconnue")
            defaut = next(c for c in CARTES if c["id"] == cid)
            perso = ETAT.config.setdefault("cartes_textes", {})
            entree = dict(perso.get(cid) or {})
            for k, lim in TEXTES_CARTE.items():
                if k not in d:
                    continue
                v = re.sub(r"\s+", " ", str(d.get(k) or "")).strip()
                if len(v) > lim:
                    raise ErreurAPI("texte trop long (%d caractères maximum)" % lim)
                if k == "lecon" and cid == "village":
                    continue
                if not v or v == defaut.get(k, ""):
                    entree.pop(k, None)      # vide = retour au texte d'origine
                else:
                    entree[k] = v
            noms = {norm(c["nom"]) for c in cartes_def() if c["id"] != cid}
            if entree.get("nom") and norm(entree["nom"]) in noms:
                raise ErreurAPI("une autre carte porte déjà ce nom")
            if entree:
                perso[cid] = entree
            else:
                perso.pop(cid, None)
            ETAT.sauver_config()
            return {"ok": True, "cartes": cartes_publiques(prof=True)}
        if action == "media":
            z = ETAT.zone(d.get("zone"))
            sorte = d.get("sorte")
            if z is None:
                raise ErreurAPI("enregistrez d'abord la zone")
            if sorte not in ("image", "musique"):
                raise ErreurAPI("type de fichier inconnu")
            ancien = z.get(sorte)

            def effacer_ancien():
                if ancien:
                    f = fichier_media(z["id"], sorte, ancien.get("ext"))
                    if os.path.isfile(f):
                        os.remove(f)
                    z.pop(sorte, None)
            if d.get("supprimer"):
                effacer_ancien()
            else:
                import base64
                try:
                    b = base64.b64decode(str(d.get("donnees") or ""), validate=True)
                except ValueError:
                    raise ErreurAPI("fichier illisible")
                if not b:
                    raise ErreurAPI("fichier vide")
                if sorte == "image":
                    ext = type_image(b)
                    if not ext:
                        raise ErreurAPI("image non reconnue (PNG, JPEG, GIF ou WebP)")
                    if len(b) > TAILLE_MAX_IMAGE:
                        raise ErreurAPI("image trop grosse (5 Mo maximum)")
                else:
                    ext = "mp3"
                    if not est_mp3(b):
                        raise ErreurAPI("ce fichier n'est pas un MP3")
                    if len(b) > TAILLE_MAX_SON:
                        raise ErreurAPI("fichier trop gros (20 Mo maximum)")
                effacer_ancien()     # seulement maintenant : un fichier refusé ne fait rien perdre
                os.makedirs(MEDIAS, exist_ok=True)
                f = fichier_media(z["id"], sorte, ext)
                with open(f + ".tmp", "wb") as fh:
                    fh.write(b)
                os.replace(f + ".tmp", f)
                z[sorte] = {"ext": ext, "v": int(maintenant())}
            ETAT.sauver_contenu()
            return {"ok": True, "image": z.get("image"), "musique": z.get("musique")}
        if action == "zones/pv":
            carte = d.get("carte")
            n = 0
            for z in ETAT.contenu["zones"]:
                if carte and carte_de(z) != carte:
                    continue
                cle = "pv_boss" if z["type"] in ("boss", "boss_lecon") else "pv_donjon"
                if d.get(cle):
                    z["pv"] = max(10, min(5000, int(d[cle])))
                    n += 1
            ETAT.sauver_contenu()
            return {"ok": True, "n": n}
        if action == "carte/musique":
            cid = d.get("carte")
            if cid not in IDS_CARTES:
                raise ErreurAPI("carte inconnue")
            mus = ETAT.config.setdefault("musiques_cartes", {})
            f = fichier_musique_carte(cid)
            if d.get("supprimer"):
                if os.path.isfile(f):
                    os.remove(f)
                mus.pop(cid, None)
            else:
                import base64
                try:
                    b = base64.b64decode(str(d.get("donnees") or ""), validate=True)
                except ValueError:
                    raise ErreurAPI("fichier illisible")
                if not b:
                    raise ErreurAPI("fichier vide")
                if not est_mp3(b):
                    raise ErreurAPI("ce fichier n'est pas un MP3")
                if len(b) > TAILLE_MAX_SON:
                    raise ErreurAPI("fichier trop gros (20 Mo maximum)")
                os.makedirs(MEDIAS, exist_ok=True)
                with open(f + ".tmp", "wb") as fh:
                    fh.write(b)
                os.replace(f + ".tmp", f)     # l'ancien fichier n'est remplacé qu'une fois le nouveau validé
                mus[cid] = {"v": int(maintenant())}
            ETAT.sauver_config()
            return {"ok": True, "cartes": cartes_publiques(prof=True)}
        if action == "cartes":
            gid = d.get("groupe")
            if d.get("carte"):                # une seule carte, ouverte ou scellée, sans toucher aux autres
                cid = d["carte"]
                if cid not in IDS_CARTES or cid == "village":
                    raise ErreurAPI("carte inconnue")
                if gid and gid != "*" and not ETAT.groupe(gid):
                    raise ErreurAPI("classe introuvable")
                cibles = [ETAT.config["cartes_ouvertes"]] if not gid or gid == "*" else []
                cibles += [g["cartes_ouvertes"] for g in ETAT.config.get("groupes", []) if gid == "*" or g["id"] == gid]
                for liste in cibles:
                    if d.get("ouverte") and cid not in liste:
                        liste.append(cid)
                    elif not d.get("ouverte") and cid in liste:
                        liste.remove(cid)
                    liste.sort(key=IDS_CARTES.index)
                ETAT.sauver_config()
                return {"ok": True, "cartes": cartes_publiques(prof=True)}
            ouvertes = [c for c in d.get("ouvertes", []) if c in IDS_CARTES and c != "village"]
            liste = [c for c in IDS_CARTES if c in ouvertes]
            if gid and gid != "*":            # une seule classe
                g = ETAT.groupe(gid)
                if not g:
                    raise ErreurAPI("classe introuvable")
                g["cartes_ouvertes"] = liste
            else:                             # toutes les classes (et les élèves sans classe)
                ETAT.config["cartes_ouvertes"] = liste
                if gid == "*":
                    for g in ETAT.config.get("groupes", []):
                        g["cartes_ouvertes"] = list(liste)
            ETAT.sauver_config()
            return {"ok": True, "cartes": cartes_publiques(prof=True)}
        if action == "zone/supprimer":
            for z in ETAT.contenu["zones"]:
                if z["id"] == d.get("id"):
                    supprimer_medias(z)
            ETAT.contenu["zones"] = [z for z in ETAT.contenu["zones"] if z["id"] != d.get("id")]
            for z in ETAT.contenu["zones"]:
                z["prerequis"] = [p for p in z.get("prerequis", []) if p != d.get("id")]
            ETAT.sauver_contenu()
            ETAT.reindexer()
            return {"ok": True}
        if action == "zone/ordre":
            ids = d.get("ids", [])
            ETAT.contenu["zones"].sort(key=lambda z: ids.index(z["id"]) if z["id"] in ids else 999)
            ETAT.sauver_contenu()
            return {"ok": True}
        raise ErreurAPI("action inconnue", 404)


def ip_locales():
    ips = set()
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("10.255.255.255", 1))
        ips.add(s.getsockname()[0])
        s.close()
    except OSError:
        pass
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ips.add(info[4][0])
    except OSError:
        pass
    return sorted(i for i in ips if not i.startswith("127.")) or ["127.0.0.1"]


def repondeur_decouverte(port):
    """Répond aux postes élèves qui cherchent le serveur sur le réseau local (diffusion UDP)."""
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        s.bind(("0.0.0.0", PORT_DECOUVERTE))
    except OSError as ex:
        print("  (découverte automatique indisponible : %s)" % ex)
        return
    nom = socket.gethostname()
    while True:
        try:
            data, adr = s.recvfrom(256)
            if data.strip() == b"GRIMOIRE?":
                s.sendto(json.dumps({"grimoire": 1, "port": port, "nom": nom}).encode(), adr)
        except OSError:
            pass


def main():
    global ETAT
    ETAT = Etat()
    port = int(sys.argv[1]) if len(sys.argv) > 1 else ETAT.config.get("port", 8000)
    try:
        serveur = ThreadingHTTPServer(("0.0.0.0", port), Gestionnaire)
    except OSError:
        print("ERREUR : le port %d est déjà utilisé (le serveur est peut-être déjà lancé)." % port, flush=True)
        sys.exit(2)
    threading.Thread(target=repondeur_decouverte, args=(port,), daemon=True).start()
    parent = os.environ.get("GRIMOIRE_PARENT")
    if parent:  # lancé par l'application : s'arrêter si elle disparaît (plantage, arrêt forcé)
        def surveiller(pid):
            while True:
                time.sleep(2)
                try:
                    os.kill(pid, 0)
                except OSError:
                    os._exit(0)
        threading.Thread(target=surveiller, args=(int(parent),), daemon=True).start()
    print("=" * 62)
    print("  DONJONS ET CONJUGAISONS — serveur lancé")
    print("=" * 62)
    for ip in ip_locales():
        print("  Élèves     : http://%s:%d" % (ip, port))
        print("  Enseignant : http://%s:%d/prof" % (ip, port))
    print("  Sur ce poste : http://localhost:%d" % port)
    if ETAT.config["mot_de_passe_prof"] == CONFIG_DEFAUT["mot_de_passe_prof"]:
        print("\n  ⚠ Mot de passe enseignant par défaut : « grimoire » — changez-le dans Réglages.")
    for zid, errs in ETAT.erreurs_contenu.items():
        print("  ⚠ %d ligne(s) invalide(s) dans la zone %s" % (len(errs), zid))
    print("\n  Laissez cette fenêtre ouverte pendant la séance. Ctrl+C pour arrêter.")
    print("=" * 62)
    print("GRIMOIRE_PRET %d %s" % (port, " ".join(ip_locales())), flush=True)
    try:
        serveur.serve_forever()
    except KeyboardInterrupt:
        print("\nServeur arrêté. Les progressions sont enregistrées dans donnees/.")


if __name__ == "__main__":
    main()
