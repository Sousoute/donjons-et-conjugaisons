"""Les 16 cartes du monde (village + 15 points de grammaire)."""

from . import partage
from .outils import norm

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

TEXTES_CARTE = {"nom": 60, "lecon": 80, "memo": 700}   # champs d'une carte que l'enseignant peut réécrire (longueur max)

def cartes_def():
    """Les cartes, avec les noms, titres de leçon et mémos réécrits par l'enseignant."""
    perso = partage.ETAT.config.get("cartes_textes") or {}
    return [dict(c, **{k: v for k, v in (perso.get(c["id"]) or {}).items() if k in TEXTES_CARTE and v}) for c in CARTES]

def carte_par_region(region):
    r = norm(region)
    for c in CARTES:
        if r and (r == norm(c["nom"]) or r == norm(c.get("lecon", ""))):
            return c["id"]
    return "p01" if r == norm("Royaume de la Grammaire") else "village"

def carte_de(z):
    return z.get("carte") if z.get("carte") in IDS_CARTES else "village"
