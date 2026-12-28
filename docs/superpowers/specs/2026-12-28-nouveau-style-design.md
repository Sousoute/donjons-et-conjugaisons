# Nouveau style des personnages et des objets — conception

**Approuvée le 28/12/2026, sur échantillon.**

**But.** Redessiner personnages, équipement, objets et monstres dans un pixel art détaillé : silhouettes élancées de trois quarts, cinq tons par matière avec ombres tirant vers le violet, contours colorés, couleurs moins criardes, volume des cheveux, plis et métal.

**Règles.**
- On reprend la manière de l'image donnée, jamais ses personnages.
- Mêmes objets, identifiants, noms, prix et palettes : aucun élève ne perd rien.
- Le décor et les bâtisses ne changent pas.
- Rien n'est publié avant la fin des trois étapes ; chaque étape est validée sur images.

**Étapes.** 1. Héros et équipement (137 éléments). 2. Habitants, Berbra, objets du village, coffres, potions. 3. Monstres.

**Approches.**
- **Dessin par le code (retenu)** : des volumes simples (membres, ellipses, polygones) éclairés puis réduits à cinq tons. Toutes les combinaisons d'équipement et de couleurs marchent d'office.
- Images toutes faites : une par combinaison, ou un découpage en calques à refaire à chaque ajout. Écarté.

**Technique.**
- `web/pixels.js` : le moteur (matières, volumes, plis, contour).
- `web/heros.js` : l'avatar. Toile 64 × 80, soit le double de l'ancienne (32 × 40) : mêmes proportions dans tous les aperçus, pieds à 96 % de la hauteur.
- Deux dessins de tête (trois quarts et dos) ; le profil est le trois quarts retourné, plus tourné, avec de vraies foulées.
- `tests/test_heros.py` : chaque objet du catalogue, dans les 3 vues et 5 poses, a son propre dessin, entier et sans erreur.
- Vitesse : environ 1,3 ms par dessin ; les poses du monde sont dessinées à la première demande.
- `web/habitants.js` : les 12 habitants (le corps des héros, habillé autrement), 3 animaux et Berbra. `web/objets.js` : 12 objets du village, miroir, stèle et table des cartes, coffres, potion. `tests/habitants_dessin.js` les contrôle.
- `web/monstres.js` : les 8 monstres, en 96 × 96 (les boss et le raid s'affichent en grand). Tout le corps découle de la couleur réglée pour le lieu ; un lieu inconnu montre une ombre. Gardiens de la carte à l'échelle des combats : 1,6 tuile, boss 2,5. `tests/monstres_dessin.js` les contrôle.
- L'intérieur des maisons fait partie du décor : inchangé.
