"""Espace enseignant : répartition des actions vers les modules."""

from . import prof_classe, prof_contenu, sauvegardes, seance, signalements, village, voix
from .outils import ErreurAPI

# action de l'espace enseignant → fonction
ACTIONS = {
    "eleves/ajouter": prof_classe.eleves_ajouter,
    "profil_prof/remise_a_zero": prof_classe.profil_prof_remise_a_zero,
    "eleves/remise_a_zero": prof_classe.eleves_remise_a_zero,
    "eleves/groupe": prof_classe.eleves_groupe,
    "groupes/creer": prof_classe.groupes_creer,
    "groupes/renommer": lambda d: prof_classe.groupe_modifier(d, "groupes/renommer"),
    "groupes/supprimer": lambda d: prof_classe.groupe_modifier(d, "groupes/supprimer"),
    "eleves/supprimer": lambda d: prof_classe.eleve_modifier(d, "eleves/supprimer"),
    "eleves/pin": lambda d: prof_classe.eleve_modifier(d, "eleves/pin"),
    "eleves/tentative": lambda d: prof_classe.eleve_modifier(d, "eleves/tentative"),
    "eleves/reinit_heros": lambda d: prof_classe.eleve_modifier(d, "eleves/reinit_heros"),
    "eleves/classe_heros": lambda d: prof_classe.eleve_modifier(d, "eleves/classe_heros"),
    "eleves/debloquer_carte": lambda d: prof_classe.eleve_modifier(d, "eleves/debloquer_carte"),
    "config": prof_classe.reglages,
    "voix/liste": voix.voix_liste,
    "voix/enregistrer": voix.voix_enregistrer,
    "voix/supprimer": voix.voix_supprimer,
    "voix/nettoyer": voix.voix_nettoyer,
    "village/enregistrer": village.village_enregistrer,
    "village/supprimer": village.village_supprimer,
    "village/defaut": village.village_defaut,
    "village/son": village.village_son,
    "son": prof_contenu.son,
    "zone": prof_contenu.zone,
    "zone/verifier": prof_contenu.zone_verifier,
    "carte/textes": prof_contenu.carte_textes,
    "media": prof_contenu.media,
    "zones/pv": prof_contenu.zones_pv,
    "carte/musique": prof_contenu.carte_musique,
    "cartes": prof_contenu.cartes,
    "zone/supprimer": prof_contenu.zone_supprimer,
    "zone/ordre": prof_contenu.zone_ordre,
    "signalements": signalements.liste,
    "signalements/traiter": signalements.traiter,
    "seance": seance.preparer,
    "sauvegardes": sauvegardes.etat,
    "sauvegardes/maintenant": sauvegardes.sauver_maintenant,
    "sauvegardes/cle": sauvegardes.copier,
    "sauvegardes/restaurer": sauvegardes.restaurer,
}
# actions qui effacent des données : une sauvegarde est faite juste avant
DESTRUCTIVES = {"eleves/remise_a_zero", "eleves/supprimer", "zone/supprimer", "village/defaut"}


def action_prof(action, d):
    f = ACTIONS.get(action)
    if not f:
        raise ErreurAPI("action inconnue", 404)
    if action in DESTRUCTIVES:
        sauvegardes.faire("avant-suppression")
    return f(d)
