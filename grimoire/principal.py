"""Démarrage du serveur."""
import os
import sys
import threading
import time
from http.server import ThreadingHTTPServer

from . import maj_postes, partage, sauvegardes
from .config import CONFIG_DEFAUT
from .etat import Etat
from .outils import verifier_mdp
from .reseau import ip_locales, repondeur_decouverte
from .serveur_http import Gestionnaire

def main():
    partage.ETAT = Etat()
    port = int(sys.argv[1]) if len(sys.argv) > 1 else partage.ETAT.config.get("port", 8000)
    try:
        serveur = ThreadingHTTPServer(("0.0.0.0", port), Gestionnaire)
    except OSError:
        print("ERREUR : le port %d est déjà utilisé (le serveur est peut-être déjà lancé)." % port, flush=True)
        sys.exit(2)
    maj_postes.empreinte()      # SHA-256 de l'AppImage calculé tout de suite, en arrière-plan
    threading.Thread(target=repondeur_decouverte, args=(port,), daemon=True).start()
    threading.Thread(target=sauvegardes.surveiller, daemon=True).start()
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
    if verifier_mdp(partage.ETAT.config["mot_de_passe_prof"], CONFIG_DEFAUT["mot_de_passe_prof"]):
        print("\n  ⚠ Mot de passe enseignant par défaut : « grimoire » — changez-le dans Réglages.")
    for zid, errs in partage.ETAT.erreurs_contenu.items():
        print("  ⚠ %d ligne(s) invalide(s) dans la zone %s" % (len(errs), zid))
    print("\n  Laissez cette fenêtre ouverte pendant la séance. Ctrl+C pour arrêter.")
    print("=" * 62)
    print("GRIMOIRE_PRET %d %s" % (port, " ".join(ip_locales())), flush=True)
    try:
        serveur.serve_forever()
    except KeyboardInterrupt:
        print("\nServeur arrêté. Les progressions sont enregistrées dans donnees/.")
