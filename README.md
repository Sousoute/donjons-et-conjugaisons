# Donjons et Conjugaisons

RPG de grammaire pour la classe de 6e, joué en salle sur un réseau local (6 PC sous Linux), sans Internet.

- **16 cartes** : le village de l'Encrier (zone d'entraînement) et 15 points de grammaire, chacun avec 5 donjons et un boss.
- **Espace enseignant** : classes, ouverture des cartes, suivi, erreurs fréquentes, contenu, village, voix enregistrées, réglages.
- **Données locales** : aucune donnée d'élève ne quitte le poste de l'enseignant (pseudonymes uniquement).

👉 **Guide complet de l'enseignant : [LISEZMOI.md](LISEZMOI.md)** (installation, séances, règles, modification du contenu, sauvegarde).

## Organisation du dépôt

| Dossier | Contenu |
|---|---|
| `serveur.py` | Point d'entrée du serveur (Python 3, bibliothèque standard uniquement) |
| `grimoire/` | Code du serveur, découpé en modules (voir `grimoire/__init__.py`) |
| `web/` | Jeu et espace enseignant (HTML, CSS, JavaScript sans framework) |
| `web/lecons/` | Leçons de la stèle du savoir : diapositives du cours en WebP, produites par `outils/lecons_pptx.py` |
| `application/` | Application Electron : menu, hébergement, AppImage |
| `donnees/contenu.json` | Contenu par défaut : cartes, lieux, questions |
| `outils/` | Génération du contenu à partir des fichiers texte des points de grammaire |
| `tests/` | Tests : `bash tests/lancer.sh` (la partie jouée à la manette dans un navigateur demande Node et Playwright ; sans eux, elle est sautée) |

## Construire l'AppImage

```bash
cd application
npm install
npx electron-builder --linux AppImage
```

## Publier une nouvelle version

Les releases sont publiées **automatiquement par GitHub** (`.github/workflows/release.yml`) :

1. changer le numéro de version dans `application/package.json` et dans `grimoire/config.py` (`VERSION_JEU`) ;
2. ajouter une section « ### Nouveautés de la version X » en tête de `LISEZMOI.md` ;
3. envoyer sur `main`.

GitHub lance les tests, construit l'AppImage et publie la release `vX` avec ses notes, l'AppImage, `installer.sh` et `icone.png`. À chaque envoi, les tests tournent ; une release n'est créée que si sa version n'existe pas encore.
