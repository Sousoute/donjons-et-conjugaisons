"""Chemins des fichiers, constantes et réglages par défaut."""
import os
import threading

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))   # dossier qui contient web/ et grimoire/
WEB = os.path.join(BASE, "web")
# Dans l'AppImage (lecture seule), les données vont dans ~/.local/share/… (variable GRIMOIRE_DONNEES)
DONNEES = os.environ.get("GRIMOIRE_DONNEES") or os.path.join(BASE, "donnees")
CONTENU_DEFAUT = os.environ.get("GRIMOIRE_CONTENU_DEFAUT") or os.path.join(BASE, "contenu_defaut.json")
PORT_DECOUVERTE = 47800
SONS = os.path.join(DONNEES, "sons")
NOMS_SONS = ("menu", "clic", "victoire", "defaite", "monde", "combat", "boss", "boutique", "coffre", "teleportation")
TAILLE_MAX_SON = 20 * 1024 * 1024
MEDIAS = os.path.join(DONNEES, "medias")          # images et musiques propres à une zone
TAILLE_MAX_IMAGE = 5 * 1024 * 1024
VERSION_JEU = os.environ.get("GRIMOIRE_VERSION") or "2.25.0"

F_CONTENU = os.path.join(DONNEES, "contenu.json")
F_ELEVES = os.path.join(DONNEES, "eleves.json")
F_CONFIG = os.path.join(DONNEES, "config.json")
F_JOURNAL = os.path.join(DONNEES, "journal.jsonl")

VERROU = threading.RLock()

F_VILLAGE = os.path.join(DONNEES, "village.json")

F_SIGNALEMENTS = os.path.join(DONNEES, "signalements.json")
SAUVEGARDES = os.path.join(DONNEES, "sauvegardes")

F_VOIX = os.path.join(DONNEES, "voix.json")
TAILLE_MAX_VOIX = 5 * 1024 * 1024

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
        "perte_xp": 40,              # % de l'XP gagnée dans le niveau en cours (jamais de niveau perdu)
        "delai_apres_defaite_min": 2,
        "delai_min_reponse_s": 3,
    },
    # raid de classe (voir raid.py) : siège jusqu'au seuil (% de PV restants), puis assaut ; bonus pour tous à la victoire
    "raid": {"nom": "Le Dragon de l'Ignorance", "pv_max": 1500, "degats": 0, "actif": True,
             "seuil_pct": 20, "bonus_or": 50, "bonus_xp": 500, "nb_questions": 10, "id": 1,
             "vaincu_le": None, "vainqueur": None, "participants": []},
    "cartes_ouvertes": ["p01"],
    # progression linéaire : la carte du point N+1 n'est accessible qu'après le boss du point N (en plus de l'ouverture par l'enseignant)
    "progression_lineaire": True,
    # les postes élèves récupèrent la nouvelle version de l'application sur ce poste (voir maj_postes.py)
    "maj_postes": True,
    # révision du jour (voir revision.py) : questions à échéance de tous les points ; les donjons attendent qu'elle soit faite
    "revision": {"actif": True, "nb": 8, "obligatoire": True},
    # boss : « seuil » bonnes réponses sur « questions » ; « aides » = potions et compétences de classe autorisées
    "boss": {"questions": 20, "seuil": 16, "aides": False},
    "recompenses": {
        # XP « de base » des monstres (voir progression.py) : le gain réel dépend aussi du niveau du monstre
        # et de l'écart avec le niveau du héros. Chaque bonne réponse rapporte un dixième du gain d'une victoire.
        "base_donjon": 40, "or_donjon": 20,
        "base_gardien": 80, "or_gardien": 30,
        "base_boss": 120, "or_boss": 100,
        "or_revision": 15,          # une fois par jour, quand la révision du jour est terminée
        "pct_rejouer": 33,          # gain d'une zone déjà vaincue, en % du gain de la première victoire
    },
    "boutique": {"coffres_actifs": True, "prix_petit": 50, "prix_gros": 100},
}

# Fiche d'un élève neuf (sans identifiant ni pseudo). Sert aussi à compléter les fiches créées par
# une version plus ancienne du jeu, à qui il manquerait un champ apparu depuis.
ELEVE_VIDE = {"heros": None, "xp": 0, "or": 0, "potions": 0, "achats": [], "zones": {}, "leitner": {}, "notions": {},
              "serie_defaites": 0, "village": [], "bonus_tentatives": {}, "migrations": ["familiers_218", "verrou_219"], "cartes_debloquees": [], "revision": {},
              "stats": {"rep": 0, "ok": 0, "sur": 0, "sur_faux": 0, "hes": 0, "hes_ok": 0}}
