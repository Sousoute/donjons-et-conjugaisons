# Donjons et Conjugaisons

RPG de grammaire pour la classe de 6e, joué en salle sur un réseau local (6 PC sous Linux), sans Internet.

- **16 cartes** : le village de l'Encrier (zone d'entraînement) et 15 points de grammaire, chacun avec 5 donjons et un boss.
- **Espace enseignant** : classes, ouverture des cartes, suivi, erreurs fréquentes, contenu, village, voix enregistrées, réglages.
- **Données locales** : aucune donnée d'élève ne quitte le poste de l'enseignant (pseudonymes uniquement).

👉 **Guide complet de l'enseignant : [LISEZMOI.md](LISEZMOI.md)** (installation, séances, règles, modification du contenu, sauvegarde).

## Organisation du dépôt

| Dossier | Contenu |
|---|---|
| `serveur.py` | Serveur du jeu (Python 3, bibliothèque standard uniquement) |
| `web/` | Jeu et espace enseignant (HTML, CSS, JavaScript sans framework) |
| `application/` | Application Electron : menu, hébergement, AppImage |
| `donnees/contenu.json` | Contenu par défaut : cartes, lieux, questions |
| `outils/` | Génération du contenu à partir des fichiers texte des points de grammaire |
| `tests/` | Tests du serveur : `bash tests/lancer.sh` |

## Construire l'AppImage

```bash
cd application
npm install
npx electron-builder --linux AppImage
```
