"""Classes de héros, objets de l'avatar, raretés et coffres du Magicien Berbra."""
import random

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
    # Les familiers ne s'achètent plus et ne sortent plus des coffres : ce sont les compagnons de la classe du héros,
    # gagnés aux niveaux 10, 40, 70 et 100 (voir RECOMPENSES_CLASSE).
    "familier": [
        {"id": "aucun", "nom": "Aucun"},
    ],
    "aura": [
        {"id": "aucune", "nom": "Aucune"},
        _c("etincelles", "Étincelles", "rare"),
        _c("braises", "Braises", "epique"), _c("flocons", "Flocons", "epique"), _c("ombres", "Volutes d'ombre", "epique"),
        _c("divine", "Lumière divine", "legendaire"), _c("prisme", "Prisme", "legendaire"),
    ],
}

# --------------------------------------------------------------------------
#  Récompenses de classe : tous les 10 niveaux, un objet propre à la classe choisie à la création du héros.
#  Une lignée de familier par classe (stades aux niveaux 10, 40, 70, et forme légendaire au niveau 100).
# --------------------------------------------------------------------------
RECOMPENSES_CLASSE = {
    "guerrier": [
        (10, "familier", "louveteau", "Louveteau"), (20, "arme", "lame_champion", "Lame du champion"),
        (30, "cape", "cape_guerre", "Cape de guerre"), (40, "familier", "loup", "Loup de bataille"),
        (50, "tenue", "armure_champion", "Armure du champion"), (60, "chapeau", "heaume_champion", "Heaume du champion"),
        (70, "familier", "loup_acier", "Loup d'acier"), (80, "aura", "rage", "Aura de rage"),
        (90, "accessoire", "ecu_champion", "Écu du champion"), (100, "familier", "fenrir", "Fenrir, loup légendaire"),
    ],
    "mage": [
        (10, "familier", "chouette", "Chouette"), (20, "arme", "baton_archimage", "Bâton de l'archimage"),
        (30, "cape", "cape_astrale", "Cape astrale"), (40, "familier", "chouette_arcane", "Chouette arcanique"),
        (50, "tenue", "robe_archimage", "Robe de l'archimage"), (60, "chapeau", "chapeau_archimage", "Chapeau de l'archimage"),
        (70, "familier", "grand_duc", "Grand-duc des runes"), (80, "aura", "arcane", "Aura arcanique"),
        (90, "accessoire", "orbe_arcane", "Orbe flottant"), (100, "familier", "chouette_celeste", "Chouette céleste"),
    ],
    "voleur": [
        (10, "familier", "chaton_ombre", "Chaton d'ombre"), (20, "arme", "dagues_jumelles", "Dagues jumelles"),
        (30, "cape", "cape_nuit", "Cape de nuit"), (40, "familier", "chat_ombre", "Chat d'ombre"),
        (50, "tenue", "tenue_lame", "Tenue de la lame"), (60, "chapeau", "capuche_maitre", "Capuche du maître voleur"),
        (70, "familier", "panthere", "Panthère noire"), (80, "aura", "fumee", "Aura de fumée"),
        (90, "accessoire", "masque_nuit", "Masque de nuit"), (100, "familier", "panthere_spectrale", "Panthère spectrale"),
    ],
    "druide": [
        (10, "familier", "faon", "Faon"), (20, "arme", "baton_seve", "Bâton de sève"),
        (30, "cape", "cape_feuilles", "Cape de feuilles"), (40, "familier", "cerf", "Cerf des bois"),
        (50, "tenue", "robe_sylvestre", "Robe sylvestre"), (60, "chapeau", "couronne_bois", "Couronne de bois"),
        (70, "familier", "grand_cerf", "Grand cerf"), (80, "aura", "lucioles", "Aura de lucioles"),
        (90, "accessoire", "guirlande_lierre", "Guirlande de lierre"), (100, "familier", "cerf_ancestral", "Cerf ancestral"),
    ],
}


def _rarete_palier(n):
    return "rare" if n <= 30 else "epique" if n <= 70 else "legendaire"


for _cl, _lst in RECOMPENSES_CLASSE.items():
    for _n, _cat, _id, _nom in _lst:
        CATALOGUE[_cat].append({"id": _id, "nom": _nom, "rarete": _rarete_palier(_n),
                                "cond": {"niveau": _n, "classe": _cl}})


def recompenses_entre(classe, niv_avant, niv_apres):
    """Récompenses de classe débloquées en passant de niv_avant à niv_apres."""
    return [{"niveau": n, "cat": cat, "id": i, "nom": nom}
            for n, cat, i, nom in RECOMPENSES_CLASSE.get(classe, []) if niv_avant < n <= niv_apres]


# Familiers d'avant la 2.18 (boutique, coffres, maîtrise, boss) : retirés ; ceux payés en or sont remboursés.
ANCIENS_FAMILIERS = {"grenouille": 60, "poussin": 60, "slime": 80, "renard": 120, "corbeau": 60,
                     "fantome": 100, "golem": 100, "phenix": 150, "licorne": 150,
                     "hibou": 0, "chat": 0, "lapin": 0, "dragonnet": 0, "agneau": 0}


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
