#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Donjons et Conjugaisons — serveur de classe.

À lancer sur le poste de l'enseignant :  python3 serveur.py
Les élèves ouvrent ensuite, dans Firefox, l'adresse affichée (http://192.168.x.x:8000).

Aucune dépendance : uniquement la bibliothèque standard de Python 3 (≥ 3.8).
Le code est rangé dans le dossier grimoire/ (voir grimoire/__init__.py pour l'ordre des modules).

Ce fichier reste le point d'entrée. Il expose aussi les noms publics des modules
(serveur.Etat, serveur.nouvel_eleve…) pour les tests et le dépannage ; l'état chargé
est dans serveur.partage.ETAT.
"""
from grimoire import partage  # noqa: F401
from grimoire.boutique import *  # noqa: F401,F403
from grimoire.cartes import *  # noqa: F401,F403
from grimoire.catalogue import *  # noqa: F401,F403
from grimoire.combat import *  # noqa: F401,F403
from grimoire.config import *  # noqa: F401,F403
from grimoire.eleves import *  # noqa: F401,F403
from grimoire.etat import *  # noqa: F401,F403
from grimoire.grammaire import *  # noqa: F401,F403
from grimoire.medias import *  # noqa: F401,F403
from grimoire.outils import *  # noqa: F401,F403
from grimoire.principal import main
from grimoire.prof import *  # noqa: F401,F403
from grimoire.serveur_http import *  # noqa: F401,F403
from grimoire.village import *  # noqa: F401,F403
from grimoire.voix import *  # noqa: F401,F403
from http.server import ThreadingHTTPServer  # noqa: F401

if __name__ == "__main__":
    main()
