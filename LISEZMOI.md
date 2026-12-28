# Donjons et Conjugaisons — guide de l'enseignant (version 2.27.0)

> Ancien nom : « La Quête du Grimoire ». Le dossier de données garde son nom d'origine (`quete-du-grimoire`) : la progression des élèves est conservée.

RPG de classe pour réviser la grammaire (niveau 6e).
Le jeu se présente comme une **application unique (AppImage)**, la même sur les 6 PC. Aucune connexion Internet n'est nécessaire.

### Nouveautés de la version 2.27

- **Nouveau dessin**, plus détaillé : les héros et tout leur équipement, les habitants du village, le Magicien Berbra, les objets, les coffres et les 8 monstres.
- **Aucun élève ne perd rien** : les objets gagnés, leurs noms, leurs prix et les couleurs choisies sont les mêmes.
- **Vos réglages sont conservés** : la couleur de chaque monstre, vos images importées et vos personnages du village.
- Sur la carte, les gardiens sont plus grands devant leur donjon. Un lieu pas encore découvert ne montre toujours qu'une ombre.
- Le décor, les bâtiments et l'intérieur des maisons n'ont pas changé. Les questions et les règles du jeu non plus.
- Conseil : essayez un combat et un raid sur le PC le plus lent avant la séance.

### Nouveautés de la version 2.26

- **Manette DualShock 4**, par câble USB ou en Bluetooth. Branchez-la, puis appuyez sur un bouton : elle est reconnue sans réglage. Le clavier et la souris marchent toujours.

  | Moment | Commandes |
  |---|---|
  | Monde | stick gauche ou flèches : marcher · ✕ interagir · △ carte · □ parler · L1 ou R1 : barre du haut · OPTIONS : menu |
  | Menus | flèches ou stick : déplacer le cadre doré · ✕ valider · ○ retour · stick droit : défiler |
  | Leçon, boutique | L1 et R1 : tourner les pages, changer d'onglet |
  | Combat | flèches et ✕ : choisir la réponse · **△ : « Je suis sûr(e) »** · **□ : « J'hésite »** · L1 : compétence · R1 : potion |

- **Les réponses écrites se tapent au clavier**, puis se valident avec △ ou □. Un clavier à l'écran obligerait l'élève à chercher ses lettres au lieu de penser à l'accord.
- **Appuyer sur ✕ au hasard ne fait rien gagner** : en combat, aucune réponse n'est encadrée d'avance, et ✕ ne valide jamais seul. Le délai de lecture et le temps imposé sur la correction ne changent pas. Fuir n'a pas de raccourci, et la confirmation est placée sur « Annuler ».
- L'aide à l'écran affiche les boutons de la manette dès qu'on s'en sert, puis revient au clavier.
- Limites : l'espace enseignant se pilote toujours à la souris. Au village, les textes et les questions sur les commandes parlent des touches du clavier (vous pouvez les modifier dans l'onglet Village).

### Nouveautés de la version 2.25

- **Révision du jour.** À la connexion, l'élève revoit jusqu'à 8 questions arrivées à échéance, prises dans tous les points étudiés et mélangées. Il n'y perd ni vie, ni or, ni expérience. Une question ratée revient à la fin, puis le lendemain. **Par défaut, les donjons et les boss restent fermés tant que la révision n'est pas faite** (Réglages → Révision du jour pour le changer, ou pour l'arrêter).
- **La répétition espacée ne se contourne plus.** Auparavant, réussir quatre fois la même question le même jour suffisait à la classer « acquise ». Désormais, une réussite ne compte que si la question était arrivée à échéance.
- **Boss : 16 bonnes réponses sur 20.** Le combat ne dépend plus des points de vie, mais du nombre de bonnes réponses. À la 5e erreur, c'est perdu. La potion et la compétence de classe sont désactivées face aux boss. Seuil, nombre de questions et aides se règlent dans Réglages. « Je suis sûr(e) » ou « J'hésite » joue sur l'expérience, pas sur le résultat.
- **Prochaine séance** (nouvel onglet) : les élèves regroupés par difficulté commune, avec des exemples à reprendre au tableau, ceux qui peuvent expliquer aux autres, ceux qui sont bloqués devant un boss et ceux qui se trompent en étant sûrs. La page s'imprime.
- **Questions signalées.** Après chaque correction, l'élève peut signaler la question (trois motifs, pas de texte libre). Vous les retrouvez dans Erreurs fréquentes, avec un bouton qui ouvre la question à corriger.
- **Sauvegardes** (nouvel onglet) : une par jour sur ce PC, une juste avant chaque suppression, une copie complète sur clé USB et la restauration en un clic (voir § 7).
- **180 questions à réponse écrite** remplacent autant de QCM dans les points 6, 8, 11, 12 et 13. Si la réponse est fausse, l'écart est montré mot à mot. La ponctuation et les majuscules ne comptent pas ; **les accents comptent**.
- **533 explications réécrites** : la règle, puis son application à la phrase.
- Les lieux dont vous avez modifié les questions gardent **votre** version : ils ne reçoivent ni les nouvelles questions, ni les nouvelles explications.

### Nouveautés de la version 2.24 : une arène par boss

Sur la carte, le boss garde toujours son repaire. Une fois le combat lancé, on entre dans **son arène**, différente sur chaque carte :

| Point | Boss | Arène |
|---|---|---|
| 1 | Grammatikos | La Cour engloutie : une forteresse avalée par la forêt |
| 2 | Fonctionnor le Juge | Le Tribunal des Cimes : un trône de pierre au-dessus des nuages |
| 3 | Chronos | Le Colisée de Chronos : un amphithéâtre dont le sol est un cadran |
| 4 | La Reine des Marais | Le Ponton de la Reine : un ponton sur l'eau empoisonnée |
| 5 | Le Gardien des Glaces | Le Cirque des Glaces : un lac gelé cerné de cristaux |
| 6 | Le Nécromancien des Échos | La Crypte des Échos : des cercles qui se propagent, comme un son |
| 7 | L'Hydre aux Trois Visages | Le Miroir des Trois Visages : trois têtes de pierre au milieu du lac |
| 8 | La Fée des Métaphores | Le Rond des Fées : des champignons géants |
| 9 | Le Jardinier des Mots | Le Cœur du Labyrinthe : une place de marbre entre les haies |
| 10 | Le Sphinx des Racines | Le Parvis du Sphinx : la cour d'un temple |
| 11 | Le Kraken des Liens | L'Épave du Kraken : le pont d'un navire dans la tempête |
| 12 | Le Seigneur du Volcan | La Caldeira : une île de basalte sur la lave |
| 13 | Le Conteur Sans Fin | Le Cercle du Conteur : des pierres dressées et une spirale |
| 14 | La Dame de l'Automne | La Souche aux Mille Ans : les cernes du bois, année après année |
| 15 | Le Roi de la Citadelle | La Salle du Trône |

- L'arène dépend de la **carte** : si vous changez le nom, l'image ou la musique d'un boss, elle reste la même. Un boss ajouté au village se bat dans la Lice du Tournoi.
- Les donjons se passent toujours devant leur entrée. Le raid garde l'Antre du dragon.
- **2.24.1** : l'image importée pour un boss s'affiche en haute définition pendant le combat (elle était réduite, donc floue sur un grand écran).
- Les arènes s'affichent aussi avec « ancienne vue, à plat ».

### Nouveautés de la version 2.23 : le jeu passe en relief

- **Exploration en plan incliné** : le sol fuit vers l'horizon ; arbres, maisons, murs, falaises et personnages se dressent dessus, avec leurs ombres, la lumière des torches et des fenêtres, des halos et un flou de profondeur. Les 16 cartes gardent leur plan : rien n'a changé de place.
- **Combats dans la vraie carte** : le monstre garde l'entrée de son repaire, à la même échelle que sur la carte (il est plus petit que sa maison). Le raid garde sa vue d'escouade.
- **Le jeu s'adapte au poste** : si l'image passe sous 30 images par seconde, il retire d'abord les halos et le flou, puis réduit la finesse de l'image. Le réglage est retenu pour ce poste.
- **Menu → Graphismes** : « automatiques » (conseillé), « relief, tous les effets » ou « ancienne vue, à plat ». Ce choix vaut pour le poste, quel que soit l'élève. Revenir sur « automatiques » relance la mesure.

### Nouveautés de la version 2.22 : barre de combat épurée

- **Le cartouche beige ne contient plus que les réponses**, en grille de deux colonnes comme une liste d'attaques. La question est à gauche, dans une boîte sombre. Si une réponse est très longue, la grille passe en une seule colonne.
- « Clique sur les mots » : la phrase passe dans le cartouche, puisque ses mots sont les réponses. Réponse à écrire : seul le champ de saisie y figure.
- **« Je suis sûr(e) » et « J'hésite » restent**, sous les réponses. La ligne de règles disparaît : l'enjeu est écrit sur chaque bouton (« ✔ 20 dégâts ✘ −30 PV »), à jour quand le cri de guerre ou l'esquive est actif.
- **La correction prend la place des boutons**, sous la question et les réponses colorées, qui ne bougent pas. L'arène gagne en hauteur.

### Nouveautés de la version 2.21 : tous les combats vus de dos, barres de vie face à face

- **Vue de dos dans tous les combats** (donjons, gardiens et boss). Le héros est au premier plan, en bas à gauche ; l'adversaire est en face, à droite, sur un socle à la couleur du sol de la carte. Un boss est nettement plus grand qu'un monstre de donjon.
- **Barres de vie en cartouches** : celle de l'élève est en bas, à côté de son héros, juste au-dessus de la question ; celle de l'adversaire est en haut à droite. Les PV perdus par l'élève s'affichent au-dessus de sa propre barre.
- Un nom de monstre trop long est coupé par « … », jamais le niveau. Le nom entier s'affiche en passant la souris dessus.
- **Le raid ne change pas** : il garde sa vue « escouade », avec les camarades autour du héros.
- La durée des animations ne change pas : la correction s'affiche aussi vite qu'avant.

### Nouveautés de la version 2.20 : les PC élèves se mettent à jour depuis votre poste

- **Vous ne mettez à jour que votre poste.** Lancez la nouvelle version chez vous, hébergez la partie : chaque PC élève qui se connecte avec une version plus ancienne télécharge l'application **depuis votre poste**, en arrière-plan, pendant que l'élève joue.
- La nouvelle version démarre **au lancement suivant**. Dans le menu, l'élève voit « ✔ La version X est installée sur ce poste » et un bouton **« ⟳ Redémarrer sur la nouvelle version »**. Rien ne s'interrompt en plein combat.
- **Pensé pour un Wi-Fi faible** : deux PC téléchargent à la fois au plus, les autres attendent leur tour (« ce poste attend son tour »). Si le Wi-Fi coupe, le téléchargement reprend là où il s'était arrêté. Le fichier est vérifié (empreinte SHA-256) avant d'être installé : un fichier abîmé est jeté et retéléchargé.
- **Jamais de retour en arrière** : un PC qui a déjà une version plus récente ne la remplace pas par la vôtre.
- Les PC sans `libfuse2` (installés avec `installer.sh`) sont pris en charge : la nouvelle version y est extraite dans son propre dossier, l'icône est mise à jour, l'ancien dossier est effacé au lancement suivant.
- **Réglages → Mise à jour des postes élèves** : le tableau montre chaque PC vu depuis le lancement du serveur (nom du PC, version lancée, état : à jour, téléchargement en cours, attend son tour, nouvelle version prête). Décochez la case pour couper la distribution (par exemple un jour de Wi-Fi très chargé). Aucune donnée d'élève dans ce tableau : seulement le nom des PC, gardé en mémoire jusqu'à l'arrêt du serveur.
- **Limite, une seule fois** : les PC encore en 2.19 ou avant ne savent pas se mettre à jour seuls. Il faut les passer **une dernière fois à la main** en 2.20 (clé USB, voir partie 1). Ensuite, tout passe par votre poste.
- Conseil : préparez la salle 10 minutes avant la séance. Lancez le serveur, puis ouvrez « Jouer » sur chaque PC. Le téléchargement fait environ 120 Mo par PC.

### Nouveautés de la version 2.19 : progression linéaire entre les cartes

- **Le point N+1 reste verrouillé tant que l'élève n'a pas vaincu le boss du point N.** Ce verrou s'ajoute à vos ouvertures de cartes : une carte doit être ouverte par vous pour la classe **et** déverrouillée par le boss précédent. Le point 1 n'a pas de verrou.
- L'élève voit la raison partout : sur le passage vers la carte (« Verrouillé »), dans la table des cartes (« boss du point 1 à vaincre ») et en cliquant sur un lieu (« Bats d'abord le boss du point 1 : « La Citadelle des Classes » »). Ni combat ni téléportation possibles.
- Quand il bat le boss pour la première fois, le bilan annonce « Point 2 déverrouillé ». Si vous n'avez pas encore ouvert cette carte à la classe, le bilan précise qu'elle s'ouvrira avec vous.
- **Soupape : Suivi → « 🗝 Débloquer le point N »** sur la ligne de l'élève. Le bouton n'apparaît que pour un élève bloqué par la progression sur une carte que vous avez ouverte. Il débloque une seule carte : la suivante exigera toujours son boss. À utiliser pour un élève qui a épuisé ses tentatives au boss alors que la classe passe au point suivant.
- **Réglages → Progression entre les cartes** : décochez « Progression linéaire » pour revenir au fonctionnement d'avant (seules vos ouvertures comptent).
- **Mise à jour** : personne ne perd l'accès à une carte où il a déjà gagné un combat. Elle reste ouverte pour lui. Les autres cartes suivent la nouvelle règle.
- Correction : un élève ne peut plus se téléporter, depuis la table des cartes, vers un lieu déjà découvert d'une carte que vous avez refermée.

### Nouveautés de la version 2.18 : niveaux 1 à 100, récompenses de classe

- **Niveau maximum : 100.** Chaque niveau coûte plus que le précédent (315 XP cumulés pour le niveau 10, 4 929 pour le 30, 17 677 pour le 50, 99 999 pour le 100). La jauge d'XP du bandeau montre la progression dans le niveau en cours.
- **Chaque monstre a un niveau**, affiché en combat (« N.12 ») et dans la table des cartes (en rouge s'il dépasse le héros de plus de 5 niveaux). Il dépend de la carte et de la place du donjon :

  | Carte | Donjons | Boss |
  |---|---|---|
  | 1 | 2 à 7 | 9 |
  | 2 | 8 à 13 | 16 |
  | 5 | 28 à 33 | 35 |
  | 8 | 48 à 52 | 54 |
  | 15 | 93 à 98 | 100 |

  Vous pouvez fixer le niveau d'un lieu dans Contenu (« Niveau du monstre », 0 = automatique).
- **XP « à l'échelle »** (inspirée des RPG de monstres) : une victoire rapporte environ « base × niveau du monstre ÷ 5 ». Ce gain augmente si le monstre est plus fort que le héros et baisse s'il est plus faible. Chaque bonne réponse rapporte un dixième de ce gain, ou un trentième si la question est déjà acquise. Rejouer un lieu déjà vaincu rapporte 33 % du gain. Conséquence voulue : **rester sur la carte 1 ne fait presque plus monter**. Un élève qui fait tout le parcours finit autour du niveau 95 à 100. Un élève qui rejoue beaucoup y arrive un peu plus tôt, mais pas avant d'avoir parcouru les dernières cartes.
- **Défaite** : l'élève perd 40 % de l'XP gagnée **dans le niveau en cours**, jamais un niveau.
- **Classe de héros définitive.** Elle se choisit à la création du héros, après une confirmation. Le vestiaire ne permet plus d'en changer. Vous seul pouvez la changer, dans Suivi (menu déroulant à côté du nom du héros). Les récompenses de l'ancienne classe sont alors retirées de l'avatar.
- **Une récompense tous les 10 niveaux, propre à la classe** : un familier aux niveaux 10, 40, 70 et 100 (il « évolue »), une arme au 20, une cape au 30, une tenue au 50, un couvre-chef au 60, une aura au 80, un accessoire au 90. Le vestiaire montre ce chemin de 10 paliers. L'écran de fin de combat annonce la récompense avec un bouton « Équiper ».

  | Classe | Lignée de familiers (niv. 10 → 40 → 70 → 100) |
  |---|---|
  | Guerrier | Louveteau → Loup de bataille → Loup d'acier → Fenrir |
  | Mage | Chouette → Chouette arcanique → Grand-duc des runes → Chouette céleste |
  | Voleur | Chaton d'ombre → Chat d'ombre → Panthère noire → Panthère spectrale |
  | Druide | Faon → Cerf des bois → Grand cerf → Cerf ancestral |

- **Les familiers ne s'achètent plus et ne sortent plus des coffres.** Les anciens familiers disparaissent. L'or payé est **rendu automatiquement** au premier lancement de votre poste : prix d'achat pour ceux de la boutique, et 60, 100 ou 150 or (rare, épique, légendaire) pour ceux des coffres.
- **Réglages → Récompenses** : « XP de base » d'un donjon (40), d'un gardien (80) et d'un boss (120), au lieu de l'XP fixe. Le bonus d'XP du raid passe de 50 à 500 (s'il était resté à 50).
- **Mise à jour** : l'XP des élèves est conservée et leur niveau est recalculé. Les deux échelles se recouvrent bien en début de parcours : 2 500 XP donnaient le niveau 26 et donnent maintenant le niveau 22. Un élève très avancé « redescend » davantage (6 000 XP : niveau 61 avant, 32 maintenant). Prévenez la classe : c'est le même effort, compté sur une échelle qui va jusqu'à 100.

### Nouveautés de la version 2.17 : interface unifiée, combat direct

- **Combat direct** : plus de fenêtre « Combattre ». En interagissant avec un donjon, un gardien ou un boss (ou en cliquant dessus dans la table des cartes), l'écran passe au noir. La musique du combat monte pendant le fondu, et le nom du monstre s'affiche sur le noir. Pour un boss, l'avertissement **ÉVALUATION** (tentatives restantes, et le fait que commencer en consomme une) reste affiché sur le noir. Les règles (dégâts « sûr » et « j'hésite ») restent visibles pendant le combat, sous les réponses. Si le combat est impossible (lieu scellé, récupération après défaite, plus de tentative), un message l'explique et rien ne se lance. Le raid garde sa fenêtre « Charger ! ».
- **Interface unifiée** : même langage visuel que le monde. Cadres en pixel art à coins crantés, angles droits, police pixel (Pixelify Sans, licence libre OFL) pour les titres, boutons et repères.
- **Les textes à lire restent dans une police lisse** : questions, leçons, dialogues. Les chiffres (or, PV, scores) s'affichent toujours en police lisse, car ceux de la police pixel se confondent (5 et S, 2 et 8).
- **Icônes pixel à la place des émojis** : même rendu sur tous les postes, quelles que soient les polices installées.
- **Menu Pause → « Police classique »** : tout repasse en police lisse, sur ce poste et pour cet élève. Le mode « Texte plus grand et aéré » impose aussi la police lisse.

### Nouveautés de la version 2.16 : les camarades sur la carte

- **Présence** : sur chaque carte, l'élève voit en transparence les camarades **de sa classe** présents au même endroit, avec leur pseudo. Ils ne bloquent pas le passage. Un camarade en combat apparaît grisé, marqué ⚔. Le profil professeur voit tout le monde et apparaît en bleu.
- **Paroles choisies** : bouton « 💬 Parler » ou touche **T**, puis un clic ou les touches 1 à 9. La phrase s'affiche 5 secondes dans une bulle au-dessus du héros. **Aucune écriture libre** : seulement les phrases de votre liste. Un élève ne peut parler qu'une fois toutes les 3 secondes.
- **Réglages → Présence des camarades et paroles** : cocher ou décocher « Voir les camarades » et « Paroles », et modifier la liste (une phrase par ligne, 60 caractères et 20 phrases au plus). Sans présence, les paroles sont coupées aussi.
- **RGPD** : rien n'est enregistré. Positions et bulles restent quelques secondes en mémoire du serveur, puis disparaissent.
- Limite : un élève n'apparaît que lorsqu'il est sur l'écran du monde (ou en combat). Chaque poste envoie sa position un peu plus d'une fois par seconde : c'est très léger, même sur un wifi faible.

### Nouveautés de la version 2.15 : le raid refait
- **Trois temps.** ① *Le siège* : chaque bonne réponse d'un élève, dans n'importe quel combat, retire 1 PV au boss collectif, jusqu'au **seuil d'apparition** (20 % de PV restants par défaut). ② *L'assaut* : le boss sort de son antre ; un bouton **⚔ Charger !** apparaît en haut de l'écran et dans la table des cartes. ③ *La victoire* : toute la classe reçoit un bonus (50 or et 50 XP par défaut) et voit un écran de victoire collective.
- **La charge** : 10 questions mêlées, tirées des cartes ouvertes (d'abord celles que l'élève n'a pas encore acquises). Bonne réponse : 5 dégâts si sûr(e), 3 si hésitant(e). Un élève qui tombe est repoussé, **sans perte d'or ni d'XP** : il peut repartir aussitôt.
- **Vue « escouade »** : le héros, de dos, au centre ; les camarades qui chargent au même moment à ses côtés, avec leur pseudo ; le fil des coups de la classe (« Tom : −5 PV ») s'affiche et chaque coup d'un camarade frappe le boss à l'écran.
- **Annonces** : chaque élève est prévenu une fois, à son retour sur la carte, quand le boss passe sous 75 %, 50 % et 25 % de PV, puis quand il sort de son antre.
- **Image et musique du boss de raid** : Réglages → Raid de classe. Pour la grande vue, une image d'au moins 512 px à fond transparent rend bien mieux que le petit dragon dessiné.
- Bouton **« Déclencher l'assaut maintenant »** (Réglages) pour lancer l'assaut final pendant une séance, quel que soit l'avancement du siège.

### Nouveautés de la version 2.14
- **Des hameaux au lieu de portes alignées.** Sur chacune des 15 cartes, les 5 donjons et le boss sont de vrais bâtiments, chacun sur sa parcelle (cour, clôture ou haie, portail, panneau, fleurs, lanternes), dans le style de l'univers : cabane en rondins en forêt, chalet enneigé, crypte au cimetière, maison sur pilotis dans le marais, forge au volcan, tour crénelée à la citadelle… Le boss occupe une bâtisse plus grande, à part, gardée par son monstre.
- **Des chemins qui ont du sens** : une route part de chaque passage et rejoint la place, puis des sentiers mènent à chaque portail. Le placement change d'une carte à l'autre mais reste identique d'une séance à l'autre (les élèves retrouvent leurs repères). Chaque lieu reste accessible à pied (vérifié automatiquement sur les 15 cartes).
- **Téléportation** : quand on voyage par la table des cartes (« Voyager jusqu'ici » ou « S'y rendre ») ou par « Retourner au village » ; en marchant jusqu'au bord d'une carte, on passe simplement à la carte voisine (fondu, depuis la 2.16.1), le héros tourne dans une colonne de lumière, un éclair blanc, puis il se matérialise à l'arrivée (≈ 1,7 s). Avec « Effets réduits » (menu Échap), simple fondu.
- **Son de téléportation** : Réglages → Sons → « Téléportation ». À défaut de MP3, un court son synthétisé est joué. Choisissez un son **court (≈ 1 s)**.
- Limite : une carte à laquelle vous ajouteriez plus de 6 lieux (onglet Contenu) reprend l'ancienne disposition, faute de place pour les parcelles.

### Nouveautés de la version 2.13.1

- **Corrigé : les champs de texte qui n'écrivaient plus**, surtout dans l'espace enseignant. Cause : après une fenêtre de confirmation ou de message (« Supprimer ? », « Réglages enregistrés »…), l'application perdait le clavier jusqu'à ce qu'on change de fenêtre. Ces fenêtres sont désormais dessinées dans la page : Entrée valide, Échap annule, Tab passe d'un bouton à l'autre, et le clavier revient là où il était.
- **Corrigé : « Renommer » une classe et « Remettre tous les élèves à zéro » ne faisaient rien dans l'application** (la fenêtre de saisie n'y existait pas). Ils fonctionnent maintenant.

### Nouveautés de la version 2.13

- **La stèle du savoir contient la leçon complète** : chaque carte affiche les diapositives de votre cours (les 15 fichiers PowerPoint du Drive, 183 pages au total), page par page. ◀ ▶ ou les flèches ← → du clavier pour tourner les pages, Échap pour fermer. Le mémo « À retenir » reste disponible sous la leçon.
- Le jeu retient la page où chaque élève s'est arrêté ; une leçon lue jusqu'au bout reprend à la première page.
- Bouton **📖 Lire la leçon** aussi dans la table des cartes (touche M).
- Vos notes d'orateur ne sont **pas** reprises : l'élève ne voit que les diapositives.
- Les pages sont dans l'AppImage : les postes élèves les lisent sur leur propre disque, sans charger le Wi-Fi. Pour mettre à jour une leçon, voir § 6 « Mettre à jour les leçons de la stèle ».

### Nouveautés de la version 2.12

- **Combats de boss vus par-dessus l'épaule** : le héros est de dos, en bas à gauche, face au boss, plus grand, au centre de l'arène. Le héros bondit vers le boss pour frapper ; le boss fond sur le joueur pour attaquer. L'arène est plus haute pendant ces combats, sans jamais masquer la question ni la correction (vérifié en 1280×720, 1366×768 et 1920×1080).
- **Le décor des combats reprend celui de la carte**, pour tous les combats : sapins de la forêt, piliers et torches de la citadelle, pics enneigés, mer et palmiers de l'archipel, coulées de lave, tombes, cactus… avec la brume et la météo de la carte.
- Une image de boss que vous avez importée n'est jamais retournée ; les boss dessinés par le jeu sont tournés vers le héros.

### Nouveautés de la version 2.11.1

- **Plus besoin de `installer.sh`** : un double-clic sur le fichier `.AppImage` suffit. Au premier lancement, le jeu s'installe sur le poste et crée son icône dans le menu des applications et sur le bureau. Pour une mise à jour, même geste avec le nouveau fichier : l'icône lance ensuite la nouvelle version (§ 1).
- **Protection contre les anciennes versions** : si vous ouvrez par erreur un fichier plus ancien que la version installée, le menu l'affiche en orange et rien n'est remplacé.

### Nouveautés de la version 2.11

Version de fiabilité : presque rien ne change à l'écran, mais des défauts réels sont corrigés.

- **Code élève : 5 essais, puis 1 minute d'attente.** Avant, un élève pouvait essayer les 10 000 codes d'un camarade. Chaque mauvais code gelait aussi tout le serveur une demi-seconde pour toute la classe ; ce n'est plus le cas. Même règle pour votre mot de passe.
- **Votre mot de passe n'est plus enregistré en clair** dans `config.json` : il est converti automatiquement au premier lancement.
- **Coupure de courant** : les fichiers de données sont écrits de façon sûre, et la version précédente est gardée (`.prec`). Si un fichier est abîmé, le jeu repart de cette copie au lieu de refuser de démarrer.
- **Modifier un lieu pendant qu'un élève y combat** ne provoque plus d'erreur : si la question en cours a disparu, le combat passe à la suivante ; si le lieu est supprimé ou vidé, il s'arrête **sans pénalité** (et la tentative de boss est rendue).
- **Réglages, lieux, classes : tout ou rien.** Une valeur invalide (PV négatifs, texte à la place d'un nombre…) est refusée avec un message clair, sans enregistrer la moitié des changements.
- **Questions** : l'éditeur refuse une question QCM dont la bonne réponse figure aussi parmi les mauvaises, ou une question à saisir sans réponse attendue.
- Pour l'informaticien : le serveur est découpé en modules (dossier `grimoire/`).

### Nouveautés de la version 2.10

- **Lecture à voix haute, avec votre voix.** Nouvel onglet **🎙 Voix** : vous enregistrez au micro (ou importez un fichier audio) les questions, les mémos et les dialogues du village. L'élève voit un bouton **🔊** ou appuie sur **L** ; il peut activer la lecture automatique dans le menu Pause (Échap). Voir § 4, « Lecture à voix haute ».
- Correction : un MP3 de plus de 1,4 Mo importé dans l'onglet Village était refusé. La limite est maintenant celle des autres sons (20 Mo).

### Nouveautés de la version 2.9.1

- **Village : l'or se mérite.** Parler, entrer ou examiner ne rapporte plus rien. Seules les 5 questions du village rapportent de l'or (+10 à la première bonne réponse). **Chaque mauvaise réponse coûte de l'or** (−5 par défaut), jamais en dessous de zéro. L'élève voit l'enjeu avant de répondre.
- Dans l'onglet **Village**, chaque interaction a deux réglages : « Or gagné » et « Or perdu à chaque mauvaise réponse ».

### Nouveautés de la version 2.9

- **Le village de l'Encrier devient une zone d'entraînement.** Les élèves y apprennent à jouer avant d'affronter la grammaire : se déplacer, parler aux habitants (E), entrer dans les maisons, examiner des objets, répondre à une petite question. Le village compte 18 interactions au départ, avec des sons. Un « ! » doré signale ce qui reste à découvrir.
- **Nouvel onglet « 🏘 Village » dans l'espace enseignant** : vous modifiez, ajoutez et supprimez ces interactions (voir § 4, « Le village »).
- **La fable *Le Loup et l'Agneau* est retirée** (ses deux lieux et son boss). Deux récompenses sont déplacées : l'**Épée de feu** s'obtient désormais en battant le **Seigneur du Volcan** (point 12). L'**Agneau** est remplacé par le **Lapin lunaire**, qui s'obtient en battant le **Jardinier des Mots** (point 9). Le monstre « loup » reste disponible pour vos lieux.

### Nouveautés de la version 2.8

- **La boutique est refaite** : elle est tenue par le **Magicien Berbra**. Elle a sa **propre musique**, que vous choisissez (Réglages → Sons → « Musique de la boutique »).
- **115 objets d'apparence au lieu de 46**, répartis en 4 raretés : commun, rare, épique, légendaire. Une nouvelle catégorie, les **auras**, fait scintiller le héros. Chaque objet s'affiche directement sur le héros de l'élève avant l'achat.
- **Coffres** : petit coffre (50 or) et gros coffre (100 or), avec un tirage au hasard. Les détails sont au § 5, « Boutique et coffres ».
- **Profil professeur** : tout est débloqué. Les coffres sont gratuits et servent à la démonstration : rien n'est enregistré.

### Nouveautés de la version 2.7.1

- **Déconnexion automatique du profil professeur** : « Retour au menu principal » (menu Échap du jeu) ou « ← Menu principal » (écran de connexion) ferme votre profil de jeu **et** votre session de l'espace enseignant, sur le poste comme sur le serveur. Le mot de passe est redemandé ensuite. « Se déconnecter » fait de même.

### Nouveautés de la version 2.7

- **Profil professeur dans le jeu** : vous jouez avec votre propre héros, avec toutes les cartes et tous les lieux ouverts, sans délai ni limite de tentatives, et sans que rien ne compte dans le suivi des élèves (§ 4, « Votre profil de jeu »).

### Nouveautés de la version 2.6

- **Onglet Contenu refait** (§ 6) : vous choisissez une carte, puis un lieu présenté avec son monstre, puis vous travaillez par étapes : ① Nom et apparence, ② Questions, ③ Règles du combat.
- **Les questions s'écrivent dans un formulaire** : plus besoin de connaître la syntaxe. Pour une question sur la classe d'un mot, tapez la phrase puis cliquez sur le mot.
- **Les noms des cartes et le mémo de leur stèle sont modifiables.**
- **Nom du lieu et nom du monstre sont clairement séparés**, avec un aperçu du combat.
- **Un bandeau signale les modifications non enregistrées.** Le jeu vous prévient si vous quittez sans enregistrer.

### Nouveautés de la version 2.5

- **Plusieurs classes (6e A, 6e B…)** : à la connexion, l'élève choisit d'abord sa classe, puis son nom. Dans l'espace enseignant, le suivi, les erreurs fréquentes, l'export tableur et l'impression des codes se font classe par classe (§ 4, « Deux classes »).
- **Ouverture des cartes par classe** : chaque classe avance à son rythme. Vous ouvrez une carte pour la classe qui vient de faire la leçon, sans l'ouvrir pour l'autre.
- **Bouton « ← Menu principal »** sur l'écran de connexion du jeu.

### Nouveautés de la version 2.4.1

- **Images et musiques copiées sur chaque poste élève** : sur un Wi-Fi faible, elles ne repassent plus par le réseau pendant la séance (§ 4, « Postes élèves et Wi-Fi faible »).

### Nouveautés de la version 2.4

- **Un univers par carte** : chaque point de grammaire a son décor, sa lumière et sa météo (tableau au § 3).
- **Animations refaites** : héros vu de face, de dos et de profil avec un vrai cycle de marche ; arène de combat animée (élan, impact, recul, éclatement du monstre vaincu, entrée des boss).
- **Musique propre à chaque carte** pendant l'exploration (onglet **Cartes**, § 4), et une musique d'exploration par défaut (Réglages → Sons).
- **Effets visuels réduits** : une option du menu Pause, pour un élève que les effets gênent ou un PC trop lent (§ 5).

---

## 1. Installation sur chacun des 6 PC (2 minutes par poste)

Un seul fichier est nécessaire : `Donjons-et-Conjugaisons-2.27.0.AppImage` (page « Releases » du dépôt GitHub, ou clé USB).

Sur chaque PC :
1. Copiez le fichier dans un dossier, par exemple `~/Téléchargements`.
2. **Une seule fois par fichier** : clic droit sur le fichier → **Propriétés** → onglet **Permissions** → cochez **« Autoriser l'exécution du fichier comme un programme »**. Linux impose ce geste pour tout programme téléchargé : sans lui, le double-clic ne fait rien.
3. Double-cliquez sur le fichier. Le jeu s'ouvre et s'installe : le menu affiche en vert « ✔ Installé sur ce poste ». L'icône **« Donjons et Conjugaisons »** est désormais dans le menu des applications et sur le bureau (sur le bureau, un premier clic droit → « Autoriser le lancement » peut être demandé).
4. Les fois suivantes, lancez le jeu **par son icône**. Le fichier téléchargé peut être supprimé.

**Mettre à jour** : à partir de la 2.20, mettez à jour **votre poste seulement** (mêmes étapes 1 à 3 avec le nouveau fichier). Les PC élèves récupèrent ensuite la nouvelle version chez vous, à leur connexion (voir « Nouveautés de la version 2.20 »). Pour un PC encore en 2.19 ou avant, ou si vous préférez la clé USB : mêmes étapes 1 à 3 sur ce PC. Le menu affiche « ✔ Mise à jour installée (ancienne → nouvelle) » et l'icône lance la nouvelle version.

Pour vérifier la version d'un poste : elle est écrite sous le titre du menu. Si le menu affiche en **orange** « Ce fichier est une ANCIENNE version », vous avez ouvert un vieux fichier : quittez et passez par l'icône.

**Si le double-clic ne fait toujours rien** (étape 2 faite) : il manque sur ce PC la bibliothèque `libfuse2`, absente de certaines installations de Zorin 17. Dans ce cas seulement, utilisez le script de secours : mettez `installer.sh` à côté de l'AppImage, clic droit dans le dossier → « Ouvrir dans un terminal », tapez `bash installer.sh` puis Entrée. Le terminal doit finir par « Terminé ». Un double-clic sur `installer.sh` ne fait rien : c'est normal, il doit être lancé depuis le terminal.

**Sur les 5 PC élèves** : dans le jeu, ouvrez **Paramètres** et cochez **« Poste élève »**. Les boutons « Héberger » et « Espace enseignant » disparaissent alors du menu.

## 2. À chaque séance

1. **Sur votre poste** : lancez le jeu → **Héberger la partie** → **Lancer le serveur**.
   Laissez l'application ouverte pendant toute la séance : c'est elle qui garde la progression de toute la classe.
2. **Sur les PC élèves** : lancez le jeu → **Jouer**. Le jeu cherche lui-même votre poste sur le réseau ; l'élève clique sur « Rejoindre ».
3. L'élève choisit **sa classe**, puis son pseudo, tape son code à 4 chiffres et arrive dans le monde. (Si vous n'avez créé aucune classe, ou une seule, la liste des noms s'affiche directement.)
   Un élève qui s'est trompé de nom revient en arrière avec **✕** (ou Échap) ; **« ← Changer de classe »** ramène au choix de la classe ; **« ← Menu principal »** ramène au menu de l'application.
   En fin de rotation : **Échap → Se déconnecter** (indispensable sur un PC partagé).

### Si « Jouer » ne trouve pas le serveur
- L'écran « Héberger » de votre poste affiche une adresse (par exemple `192.168.1.23:8000`). Sur le poste élève, ouvrez « Saisir l'adresse à la main », tapez-la, puis « Se connecter ». Elle est mémorisée pour les fois suivantes.
- Si le pare-feu de Zorin est actif (`sudo ufw status`), autorisez le jeu : `sudo ufw allow 8000/tcp` puis `sudo ufw allow 47800/udp`.
- Si les postes ne communiquent pas du tout entre eux, c'est le réseau de l'établissement qui les isole : il faut demander au référent numérique d'autoriser le port 8000 dans la salle.

**Faites un essai avec 2 PC avant la première séance.**

## 3. Le monde ouvert : 15 cartes, une par point de grammaire

- **Déplacements** : ZQSD ou les flèches, ou un clic à l'endroit où aller.
- **Interagir** : touche **E**, ou un clic sur le lieu ou le personnage.
- **Carte du monde** : touche **M**. **Menu pause** : touche **Échap**.
- **À la manette** (DualShock 4) : stick pour marcher, **✕** pour interagir, **△** pour la carte, **OPTIONS** pour le menu. Tableau complet en tête de ce guide, version 2.26.

Le monde est une grille de 4 × 4 cartes reliées par des passages : on passe de l'une à l'autre à pied, par le bord de la carte.

| | Ouest | | | Est |
|---|---|---|---|---|
| **Nord** | Village | 1. Classes grammaticales | 2. Fonctions | 3. Temps de l'indicatif |
| | 7. Synonymes, antonymes, paronymes | 6. Homophones | 5. Accord | 4. Types de phrase |
| | 8. Sens propre, sens figuré | 9. Champ lexical, générique/spécifique | 10. Préfixes et suffixes | 11. Connecteurs logiques |
| **Sud** | 15. Expansions du nom | 14. Temps du récit | 13. Schéma narratif | 12. Discours direct/indirect |

Chaque carte (points 2 à 15) contient :
- **5 donjons de révision** (20 questions chacun, une sous-notion par donjon) ;
- **1 boss d'évaluation** (24 questions **nouvelles**, jamais vues dans les donjons, 2 tentatives). Il reste enchaîné tant que les 5 donjons ne sont pas vaincus ;
- une **stèle-mémo** qui rappelle la leçon en quelques lignes, et une **table des cartes** pour le voyage rapide.

La carte 1 reprend les zones des classes grammaticales des versions précédentes. Le village n'a pas de donjon : c'est la zone d'entraînement (voir § 4, « Le village »).

**Cartes scellées.** Au départ, seule la carte 1 est ouverte. Une carte scellée est visible sur la carte du monde, mais son passage est barré par un mur de runes. **C'est vous qui ouvrez les cartes** (onglet **Cartes**, § 4), au rythme de vos leçons.

**Un univers par carte.** Le décor change avec le point de grammaire, pour que chaque leçon ait son « lieu » (un repère qui aide à se souvenir de ce qu'on y a travaillé) :

| Carte | Univers | Particularités |
|---|---|---|
| Village | Plaine | champs de blé, clôtures, maisons à colombages et cheminées qui fument |
| 1. Classes grammaticales | Forêt profonde | sous-bois sombre, champignons, lucioles |
| 2. Fonctions | Montagne | falaises, bouleaux, rochers, oiseaux |
| 3. Temps de l'indicatif | Ruines antiques | colonnes, statues, braseros, poussière dorée |
| 4. Types de phrase | Marais | pontons de bois, roseaux, brume verte, spores |
| 5. Accord | Neige et glace | lacs gelés, sapins enneigés, cristaux, empreintes de pas |
| 6. Homophones | Cimetière | tombes, grilles, feux follets, brume violette |
| 7. Synonymes… | Lacs | saules pleureurs, roseaux, reflets |
| 8. Sens propre, sens figuré | Bois enchanté | arbres lumineux, eau magique |
| 9. Champ lexical… | Jardins | haies taillées, cerisiers, statues, pétales |
| 10. Préfixes et suffixes | Désert | dunes, cactus, oasis, vent de sable |
| 11. Connecteurs logiques | Archipel | îles reliées par des ponts, plages, palmiers |
| 12. Discours direct/indirect | Volcan | rivières de lave, roches calcinées, braises |
| 13. Schéma narratif | Lande | bruyère, cercles de menhirs, vent |
| 14. Temps du récit | Forêt d'automne | arbres roux, feuilles qui tombent |
| 15. Expansions du nom | Château | remparts, tapis rouges, bannières, braseros, pluie |

Les combats se déroulent dans une arène aux couleurs de la carte.

**Voyage rapide** : une carte ouverte est accessible depuis la carte du monde (M → choisir la carte → « Voyager jusqu'ici ») ; un lieu découvert à pied devient accessible directement.

## 4. L'espace enseignant

Le numéro de version s'affiche sous le titre de l'application, en haut de l'espace enseignant et dans le menu Pause du jeu (Échap).

Depuis votre poste, dans le menu : **Espace enseignant**. **Mot de passe initial : `grimoire`.** Changez-le dans Réglages.

| Onglet | Rôle |
|---|---|
| **Classe** | Créer les **classes** (6e A, 6e B…), créer les élèves (un pseudo par ligne) dans une classe, les changer de classe, imprimer les codes secrets. Les élèves à 3 défaites d'affilée ou plus apparaissent en rouge. **Remise à zéro** d'un élève : XP, or, objets, victoires, scores, révisions repartent de zéro ; le pseudo, le code et l'apparence du héros sont gardés. Un bouton en bas remet à zéro **la classe affichée** (ou tous les élèves si « Toutes les classes » est choisi ; il faut taper ZERO pour confirmer). |
| **Cartes** | Ouvrir ou sceller chaque carte (ou toutes d'un coup), **pour une classe ou pour toutes**. Pour chaque point : nombre de questions, donjons réussis en moyenne, nombre d'élèves ayant vaincu le boss. En bas : **la musique de chaque carte** (voir Sons). |
| **Prochaine séance** | Pour une classe : les groupes d'élèves qui butent sur la même notion (moins de 60 % de réussite récente), des exemples d'erreurs, les élèves bloqués ou trop sûrs d'eux. |
| **Suivi** | Choisissez une carte, puis : tableau élèves × zones de cette carte, scores aux boss, maîtrise par classe grammaticale. Bouton **+1** pour accorder une tentative de boss. Export tableur (CSV) de la classe choisie. |
| **Erreurs fréquentes** | Taux d'erreur par notion et par question, avec la mauvaise réponse la plus fréquente, pour une classe ou pour toutes. En haut : les **questions signalées** par les élèves. |
| **Contenu** | Renommer les cartes et réécrire leur mémo ; pour chaque lieu : nom du lieu, nom et apparence du monstre (dessin, couleur **ou image importée**), **musique propre**, questions, PV, tentatives, prérequis. Ajouter ou supprimer un lieu (voir § 6). |
| **Village** | Les personnages, maisons et objets du village d'entraînement : textes, questions, sons, emplacements, récompense (voir « Le village » ci-dessous). |
| **Voix** | Enregistrer votre voix pour les questions, les mémos et les dialogues (voir « Lecture à voix haute » ci-dessous). |
| **Sauvegardes** | Sauvegardes du jour, copie sur clé USB, restauration (voir § 7). |
| **Réglages** | **Révision du jour** ; **seuil de réussite des boss** ; punition (PV, dégâts, pertes, délais) ; **récompenses** (XP et or par donjon, boss, bonne réponse) ; **longueur des combats** (PV de tous les donjons d'une carte ou du jeu, d'un coup) ; raid de classe ; sons et musiques ; mot de passe. |

### Le village (zone d'entraînement)

Le village sert à **apprendre les commandes du jeu** sans enjeu : on y marche, on parle, on entre, on lit, on répond. Quand les élèves arrivent ensuite dans un donjon, ils n'ont plus à chercher les touches et peuvent se concentrer sur la grammaire.

- **Trois sortes d'interactions.** Un **personnage**, à qui l'on parle. Une **maison** : l'élève franchit la porte et voit l'intérieur dessiné, avec son habitant. Un **objet** (panneau, puits, cloche, boîte aux lettres…), que l'on examine.
- **Dialogue en pages.** Dans le texte, une ligne vide marque la page suivante. L'élève tourne les pages avec **E**, **Entrée** ou **Espace**.
- **Question facultative** à la fin : une bonne réponse et 1 à 3 mauvaises. L'élève répond avec la souris ou les touches **1 à 4**. Une erreur barre la réponse choisie et l'élève réessaie. L'explication s'affiche après la bonne réponse. Ces questions **ne comptent pas** dans les statistiques.
- **Or gagné** (0 à 50) : donné **une seule fois**, après la bonne réponse s'il y a une question. **Or perdu** (0 à 50, seulement avec une question) : retiré **à chaque mauvaise réponse**, même si l'élève avait déjà réussi la question une autre fois. L'or ne descend jamais sous zéro. Les deux montants sont annoncés à l'élève avant qu'il réponde.
- **Au départ**, seules les 5 interactions avec question rapportent de l'or : +10 pour la bonne réponse, −5 par erreur, soit 50 or au plus pour tout le village. Les 13 autres ne rapportent rien : on y apprend les commandes.
- **Son** : un des 12 bruitages intégrés (porte, cloche, eau, marteau, pièce, magie, miaou, ouaf, poule, oiseaux, pages, feu), ou **votre MP3**. Pour importer un MP3, enregistrez d'abord l'interaction, puis cliquez sur « 📂 Importer un MP3… ». Comme les autres médias, il est copié sur les postes élèves.
- **Emplacements** : 8 maisons (M1 à M8) et 16 emplacements extérieurs (E1 à E16). Cliquez dessus sur le plan de l'onglet **Village**. Un emplacement en pointillés est libre ; le cliquer crée une interaction à cet endroit.
- **↺ Restaurer le village d'origine** remet les 18 interactions fournies. Les découvertes déjà faites par les élèves sont conservées.
- Les interactions sont enregistrées dans `village.json`, dans le dossier de données (§ 7).

Pour vérifier le résultat, utilisez **🎮 Jouer en professeur**. Vos changements apparaissent dans le jeu dès le retour sur la carte.

### Lecture à voix haute (onglet Voix)

Pour un élève dyslexique, allophone ou petit lecteur, l'obstacle est souvent le décodage de la consigne, pas la grammaire. La voix lève cet obstacle sans donner la réponse : la question est lue, l'élève doit toujours répondre seul.

- **Choisissez une carte**, puis une rubrique (mémo, chaque lieu, chaque interaction du village). Chaque texte a ses boutons : **● Enregistrer** / **■ Arrêter**, **▶** écouter, **📂** importer un fichier (MP3, OGG, WEBM ou WAV), **🗑** supprimer.
- **Enregistrer à la chaîne** : après « Arrêter » (ou Entrée), le bouton de la ligne suivante est sélectionné ; Entrée relance l'enregistrement. 90 secondes au plus par texte.
- **Le micro ne fonctionne que sur votre poste** (celui qui héberge), dans l'espace enseignant ouvert depuis l'application. Ailleurs, le navigateur interdit le micro : importez des fichiers enregistrés avec un autre outil.
- **Un enregistrement suit le texte exact.** Si vous corrigez une question, l'ancienne voix ne s'applique plus : réenregistrez-la. Les enregistrements devenus inutiles sont signalés ; un bouton les supprime.
- **Par où commencer** : il y a environ 1 900 textes, vous n'enregistrerez pas tout. Faites d'abord les **mémos** (15), le **village** (environ 50 textes), puis les **boss** des cartes ouvertes. Pour un lieu de 20 questions, comptez une dizaine de minutes.
- **Côté élève** : le bouton 🔊 apparaît seulement si le texte est enregistré. La touche **L** lit le texte affiché. La **lecture automatique** se règle dans le menu Pause, pour chaque élève, sur le poste où il joue. La voix est jouée même si les sons du jeu sont coupés ; la musique baisse pendant qu'elle parle. Prévoyez des **casques**.
- Les voix sont copiées sur les postes élèves comme les autres médias. Elles sont enregistrées dans le dossier `medias/` des données, et la liste dans `voix.json` (§ 7).

### Votre profil de jeu (professeur)

Pour tester une carte avant de l'ouvrir, vérifier un boss ou faire une démonstration au vidéoprojecteur, vous avez votre propre héros.

**Deux façons d'entrer :**
- dans l'espace enseignant, le bouton **« 🎮 Jouer en professeur »** en haut de la page. Pas de mot de passe à retaper ; dans le jeu, **Échap → 📜 Espace enseignant** vous ramène à l'espace enseignant ;
- sur l'écran de connexion du jeu, le bouton discret **« 🔑 Professeur »**, puis le mot de passe de l'espace enseignant. C'est utile sur un poste élève, où l'espace enseignant est masqué.

**Ce qui change pour ce profil :**
- toutes les cartes sont ouvertes, même celles que vous avez scellées pour les élèves, et tous les lieux sont accessibles sans avoir fait les donjons ;
- il n'y a ni attente après une défaite, ni temps de lecture imposé, ni limite de tentatives aux boss ;
- vos réponses ne comptent **nulle part** : ni dans le suivi, ni dans les erreurs fréquentes, ni dans l'export tableur, ni dans le raid. Vous n'apparaissez pas dans la liste des élèves ;
- un bandeau **« 🔑 Mode professeur »** reste affiché en haut de l'écran.

Dans **Réglages**, le cadre « Mon profil de jeu » résume votre héros et permet de remettre votre progression à zéro (le héros est gardé). « Remettre tous les élèves à zéro » ne touche pas à votre profil.

Ne laissez pas le jeu ouvert sur votre profil devant un élève : il aurait accès à toutes les cartes. Depuis la 2.7.1, **Échap → Retour au menu principal** (ou **Se déconnecter**) vous déconnecte entièrement : profil de jeu et espace enseignant. Le mot de passe sera redemandé. Seul le menu Échap, puis « 📜 Espace enseignant », vous fait passer du jeu à l'espace enseignant sans mot de passe. Fermer la fenêtre de l'application revient au même : la session n'est gardée que dans cette fenêtre.

### Deux classes (6e A, 6e B)

1. Onglet **Classe** → cadre « Classes » : tapez `6e A` → **＋ Créer la classe** ; recommencez pour `6e B`.
2. Pour ajouter des élèves, choisissez la classe dans **« Dans la classe »** avant de cliquer sur **Ajouter**. Deux élèves peuvent porter le même pseudo s'ils sont dans deux classes différentes (une Léa en 6e A, une Léa en 6e B), pas dans la même.
3. Pour changer un élève de classe : le menu déroulant de sa ligne (l'effet est immédiat). Pour plusieurs élèves d'un coup : cochez-les (la case en tête de colonne coche toute la liste), choisissez la classe en haut du tableau → **« Ranger dans cette classe »**.
4. Le sélecteur **« Afficher »** (Classe), **« Classe »** (Suivi, Erreurs fréquentes) ou **« Ouverture des cartes pour »** (Cartes) choisit la classe affichée. Le choix est gardé d'un onglet à l'autre.

**Les cartes, classe par classe.** Choisissez la classe dans l'onglet **Cartes**, puis **Ouvrir** : la carte s'ouvre pour cette classe seulement. Sur « Toutes les classes », l'état indique par exemple « ouverte : 6e A », et le bouton devient **Ouvrir partout** / **Sceller partout**. Une nouvelle classe démarre avec les cartes ouvertes pour les élèves sans classe.

**Supprimer une classe** ne supprime aucun élève : ses élèves passent « sans classe » et gardent leur progression. Ils voient alors les cartes ouvertes pour les élèves sans classe.

**Ce qui reste commun aux deux classes** : les questions, les boss, les réglages de punition et de récompenses, les musiques, et le **raid de classe** (une seule jauge pour tous les élèves).

### Sons

**Réglages → Sons** : déposez vos MP3 (20 Mo maximum chacun) :

| Son | Quand |
|---|---|
| Musique du menu | En boucle sur l'écran titre de l'application. |
| Clic | Boutons et onglets : menu titre, navigation dans le jeu, onglets de l'espace enseignant. **Jamais pendant une question de combat.** |
| Victoire / Défaite | À la fin d'un combat. |
| Musique d'exploration | En boucle pendant l'exploration, sur les cartes qui n'ont pas leur propre musique. |
| Musique de combat | En boucle pendant les combats de donjon. |
| Musique des boss | En boucle pendant les combats de boss (à défaut : la musique de combat). |
| Musique de la boutique | En boucle chez le Magicien Berbra (à défaut : la musique de la carte continue). |
| Ouverture d'un coffre | Son court joué quand un élève ouvre un coffre. |
| Téléportation | Son court (≈ 1 s) à chaque voyage par la table des cartes ou retour au village. À défaut, un son synthétisé. |

**Musique propre à une carte** (exploration) : onglet **Cartes** → tableau « Musique de chaque carte » → « Importer un MP3… » sur la ligne de la carte. Quand l'élève passe d'une carte à l'autre, la musique change avec un fondu. Pendant un combat, elle s'interrompt (musique de combat ou de boss) puis reprend là où elle s'était arrêtée. Le village a aussi sa ligne.

**Qui joue quoi ?** Exploration : musique de la carte, sinon musique d'exploration, sinon silence. Combat : musique de la zone, sinon musique des boss (pour un boss), sinon musique de combat, sinon silence.

Pour l'exploration, choisissez des musiques **instrumentales et calmes** : des paroles entrent en concurrence avec la lecture des consignes et des mémos.

**Musique et image propres à un boss** : onglet **Contenu** → la carte → le boss → **① Nom et apparence** → « Image importée et musique du combat ». Une musique propre remplace la musique par défaut pour ce seul combat. Une image (PNG à fond transparent conseillé, JPEG, GIF ou WebP, 5 Mo maximum ; au moins 512 px, dessin recadré au plus près, personnage de face ou tourné vers la gauche) remplace le monstre dessiné en combat, sur la carte et devant l'entrée. Les fichiers sont stockés dans `donnees/medias/`. Utilisez des images et musiques libres de droits ou créées par vous ou vos élèves.

- Les sons, musiques et images sont stockés sur votre PC (`donnees/sons/` et `donnees/medias/`). Vous n'avez rien à copier à la main : chaque poste élève en garde une copie (voir ci-dessous).
- La musique du menu est copiée sur un poste élève dès que celui-ci trouve votre serveur (« Jouer »). Elle reste ensuite disponible même quand votre PC est éteint.
- Sur chaque poste : **Paramètres** de l'application → volume de la musique et des effets (0 = coupé). Dans le jeu : **Menu (Échap) → Sons activés / coupés**.
- Un fichier qui n'est pas un MP3 est refusé.

### Postes élèves et Wi-Fi faible

Le jeu est servi par votre poste. Pour ne pas charger le Wi-Fi pendant la séance, **chaque poste élève garde une copie** des images et musiques (images des boss, musiques des cartes et des combats, sons) :

- La copie se fait **toute seule** quand l'élève clique sur « Jouer », en arrière-plan : il peut commencer à jouer pendant ce temps. Ensuite, seuls les fichiers **nouveaux ou modifiés** sont copiés ; un fichier que vous retirez est aussi effacé des postes.
- Un fichier ajouté en cours de séance passe une fois par le réseau, à sa première lecture, puis il est lu sur le poste.
- **Pour préparer la salle avant la séance** (recommandé après avoir ajouté des musiques) : lancez « Héberger la partie » sur votre poste, puis, sur chaque PC élève, **Paramètres → « Copier maintenant depuis le serveur de la classe »**. Une barre montre l'avancement ; le message « ✔ … à jour » confirme la fin.
- Le même cadre, dans Paramètres, indique ce qui est déjà copié sur le poste (nombre de fichiers, taille, date).
- Les copies sont dans `~/.local/share/quete-du-grimoire/cache-medias` sur chaque poste élève. On peut effacer ce dossier sans risque : il se reconstitue à la connexion suivante.

Ce qui passe encore par le Wi-Fi : les questions, les réponses et la progression, c'est-à-dire de tout petits messages. Votre poste doit donc rester allumé, avec le serveur lancé, pendant toute la séance.

### Mot de passe oublié

Sur **votre** PC (celui qui héberge) : menu → **Héberger la partie** → **Lancer** → **🔑 Mot de passe oublié**. Choisissez un nouveau mot de passe (6 caractères minimum) : vous entrez directement dans l'espace enseignant, et toutes les sessions enseignant ouvertes ailleurs sont déconnectées.

Sans l'application : ouvrez `http://localhost:8000/prof?oubli` dans un navigateur **de ce même PC**.

Depuis un poste élève, c'est **refusé** : la réinitialisation ne fonctionne que sur le PC hôte. Conséquence : ne laissez pas un élève seul sur votre session.

**RGPD** : utilisez des pseudonymes. Toutes les données restent sur votre poste.

## 5. Règles du jeu

- **Donjons et gardiens = entraînement** (essais illimités). **Boss = évaluation** (2 tentatives, questions tirées au hasard, score qui vous remonte). Pour vaincre un boss : **16 bonnes réponses sur 20** (réglable).
- Avant chaque réponse, l'élève choisit **« Je suis sûr(e) »** (gains et pertes forts) ou **« J'hésite »** (gains et pertes réduits).
- Un temps de lecture minimal de 3 s bloque les clics précipités.
- Après une erreur, la réponse attendue et l'**explication** s'affichent obligatoirement.
- **Révision du jour** : une question ratée revient le lendemain ; réussie à échéance, elle revient 2, 4, 7 puis 14 jours plus tard, puis une fois par mois. Les questions d'un boss ne sont révisées qu'une fois ce boss vaincu, pour ne pas dévoiler l'évaluation.
- **Défaite** (réglages par défaut) : −50 % d'or, −40 % de l'XP gagnée dans le niveau en cours (jamais de perte de niveau), 2 minutes de récupération. Fuir compte comme une défaite.
- **Maîtrise d'une notion** : 8 réussites sur les 10 dernières réponses, **sur au moins deux jours différents**. Les objets « récompenses » (🏆) de l'avatar s'obtiennent par la maîtrise et les boss.
- **Effets visuels** : Menu (Échap) → « Effets visuels complets / réduits ». En mode réduit : plus de tremblements d'écran, d'arrêts sur image ni de ralentis, pas de météo (neige, pluie, braises…), flashs très atténués, trois fois moins de particules. Les informations utiles (dégâts, PV, correction) restent identiques. Le mode réduit s'active aussi tout seul si le système demande de limiter les animations (réglage d'accessibilité). Le réglage est mémorisé pour chaque élève, sur le poste. À proposer à un élève que les flashs gênent ou fatiguent, ou si un PC ralentit.
- **Raid de classe** (Réglages → Raid de classe) : un boss collectif commun aux deux classes. Siège (1 PV par bonne réponse de n'importe quel élève) jusqu'au seuil d'apparition, puis assaut (charges de questions mêlées, en vue « escouade »), puis victoire collective et bonus pour tous. Les réponses du profil professeur ne comptent pas. Conseil : réglez les PV pour que le siège dure une à deux semaines, et déclenchez l'assaut en début de séance pour que la classe charge ensemble.

### Boutique et coffres

La boutique est tenue par le **Magicien Berbra**, sur la place du village (ou bouton **🔮 Boutique**). Elle a quatre onglets : **Coffres**, **Objets**, **Potions** et **Ma collection**.

Il y a trois façons d'obtenir un objet :

| Origine | Raretés | Comment |
|---|---|---|
| 🪙 À acheter | commun, rare | Directement chez Berbra, de 20 à 120 or. Ces objets peuvent aussi sortir d'un coffre. |
| 🎁 Coffres uniquement | rare, épique, légendaire | Seulement en ouvrant des coffres. |
| 🏆 Récompenses | rare, épique, légendaire | Maîtrise des notions, boss, niveau ; les **familiers** et les objets de classe arrivent tous les 10 niveaux, selon la classe du héros. **Jamais dans les coffres, jamais à vendre.** |

Les chances de chaque coffre sont **affichées aux élèves** :

| Coffre | Prix | Commun | Rare | Épique | Légendaire |
|---|---|---|---|---|---|
| Petit | 50 or | 65 % | 27 % | 7 % | 1 % |
| Gros | 100 or | — | 55 % | 35 % | 10 % |

- **Pas de doublon** : un coffre ne donne jamais un objet déjà possédé. Si tous les objets de la rareté tirée sont déjà à l'élève, il reçoit un objet de la rareté la plus proche. Quand toute la collection est complète, les coffres sont refusés et l'or n'est pas débité.
- Le tirage est fait par votre poste (le serveur), pas par le poste de l'élève.
- **Réglages → Boutique du Magicien Berbra** : fermer les coffres et changer leurs prix.
- Dans le **vestiaire**, l'élève ne fait défiler que les objets qu'il possède. Le compteur indique sa collection, par exemple « 3/17 ».

## 6. Modifier le contenu (onglet Contenu)

**1. Choisir la carte** dans la colonne de gauche. En haut, **« ✎ Renommer la carte / modifier son mémo »** change :
- le nom de la carte (affiché quand l'élève y arrive et sur la carte du monde) ;
- le titre de la leçon ;
- le **mémo de la stèle du savoir**, c'est-à-dire la règle que l'élève relit sur place. Écrivez-la avec les mots de votre cours.

Un champ vidé reprend le texte d'origine ; le lien « rétablir » fait de même.

**2. Choisir un lieu.** Les lieux de la carte s'affichent avec leur monstre, leur nombre de questions et un ⚠ si des questions sont illisibles. **« ＋ Ajouter un lieu »** crée un donjon ou un boss : il suffit de lui donner un nom. Un nouveau boss exige d'office tous les donjons de la carte.

**3. Modifier le lieu, en trois étapes :**

| Étape | Ce qu'on y règle |
|---|---|
| **① Nom et apparence** | **Nom du lieu** : écrit à l'entrée sur la carte, dans la liste des lieux et en petit pendant le combat. **Nom du monstre / du boss** : écrit en grand au-dessus de lui pendant le combat. L'aperçu à droite montre le résultat. Puis : dessin (8 monstres au choix) et couleur, image importée, musique du combat. |
| **② Questions** | La liste des questions, lisible telle que l'élève la verra. **＋ Ajouter une question**, **Modifier**, **Dupliquer** (pour faire une variante), **Supprimer**. |
| **③ Règles du combat** | Type (donjon ou boss), points de vie, tentatives (boss), lieux à vaincre avant d'entrer, réponses proposées pour les questions « classe d'un mot ». Dans « Réglages avancés » : déplacer le lieu sur une autre carte, ou le supprimer. |

**Rien ne part au jeu avant « Enregistrer »**, dans le bandeau en bas de page. Le bandeau devient orange tant qu'il reste des modifications ; « Annuler les modifications » revient au dernier enregistrement. Exception : une image ou une musique importée est enregistrée tout de suite.

Les élèves voient les nouveaux noms et les nouvelles questions dès qu'ils reviennent dans le monde : à la fin d'un combat, en quittant la carte, le grimoire ou la boutique, ou à leur prochaine connexion.

**Les quatre sortes de questions** (formulaire de « ＋ Ajouter une question ») :
- **Classe d'un mot** : tapez la phrase, **cliquez sur le mot** à identifier, choisissez sa classe. Pour un groupe de mots, maintenez Maj en cliquant.
- **Trouver des mots** : une consigne, une phrase, puis cliquez sur tous les mots que l'élève doit trouver.
- **Choix multiple** : la question, la bonne réponse, des mauvaises réponses (prenez les erreurs que font vraiment vos élèves : c'est là que la question apprend quelque chose).
- **Réponse à écrire** : la question et la réponse attendue. Plusieurs réponses acceptées : séparez-les par « ; ». Les majuscules ne comptent pas.

L'**explication** (facultative) s'affiche après la réponse. Donnez la procédure (« on peut mettre un déterminant devant : c'est un nom »), pas seulement la solution.

**Coller une liste toute prête** : bouton **« Texte brut »**. Une question par ligne ; les lignes qui commencent par `#` sont des commentaires ; une ligne mal écrite est signalée pendant la frappe :

```
classe  | Le dragon [la] poursuit. | pronom | Devant un verbe, « la » est un pronom.
trouver | Clique sur tous les adjectifs. | Un {grand} dragon {rouge} dort.
qcm     | Quel mot est un adverbe ? | lentement | lent ; lenteur
saisie  | Quel est l'infinitif de « nous finissons » ? | finir
```

**Longueur des combats.** Chaque donjon fourni contient **20 questions**, chaque boss **24**. Un combat s'arrête quand le monstre n'a plus de PV. L'étape ③ indique combien de bonnes réponses il faut : avec les réglages par défaut (20 dégâts par bonne réponse « sûr »), 100 PV = **5 bonnes réponses**, tirées au hasard parmi les questions du lieu. Les boss ne suivent pas cette règle : ils demandent un nombre de bonnes réponses (Réglages → Seuil de réussite des boss).

### Mettre à jour les leçons de la stèle (diapositives)

Les leçons affichées par la stèle du savoir sont des images tirées de vos fichiers PowerPoint, rangées dans `web/lecons/` (une page `.webp` par diapositive, plus `index.json`). Après avoir modifié un cours :

1. Téléchargez les 15 fichiers `.pptx` dans un même dossier, en gardant leur numéro en tête du nom (`001 …pptx` → carte du point 1, `015 …pptx` → point 15).
2. Sur un PC où LibreOffice est installé : `python3 outils/lecons_pptx.py DOSSIER` (il faut aussi `pdftoppm`, paquet `poppler-utils`, et Python Pillow).
3. Publiez une nouvelle version (les leçons voyagent dans l'AppImage).

Les diapositives masquées et les notes d'orateur sont ignorées ; l'ordre est celui du diaporama. Le texte de chaque page est gardé comme texte alternatif de l'image.

### Modifier les questions en masse (fichiers texte)

Les questions des points 2 à 15 sont dans `outils/points/p02.txt` … `p15.txt` (sources), un fichier par carte, au même format, avec un en-tête par zone :

```
@donjon p05-gn | Le Lac Gelé du Groupe Nominal | accord dans le groupe nominal | Consigne affichée | chauvesouris | Givreuse | #a29bfe
qcm | Choisis la bonne forme : « des épées … » | tranchantes | tranchant ; tranchants | Explication.
@boss p05-boss | Le Gardien des Glaces | accord | Consigne | dragon | Le Gardien des Glaces | #0984e3
```

Monstres possibles : slime, chauvesouris, golem, spectre, araignee, loup, dragon, livre.
Après modification : `python3 outils/generer_contenu.py`, qui vérifie chaque ligne et réécrit `donnees/contenu.json`. Ensuite, il faut reconstruire l'AppImage (§ 9). Pour une retouche ponctuelle, l'onglet Contenu suffit et ne demande rien de tout cela.

**Mise à jour depuis la 2.11** : double-cliquez sur le nouveau fichier (§ 1), sur chaque poste. Rien à convertir.

**Mise à jour depuis la 2.11.0** : double-cliquez sur le nouveau fichier (§ 1). L'ancienne installation, y compris celle faite par `installer.sh`, est remplacée automatiquement.

**Mise à jour depuis la 2.10.0** : double-cliquez sur le nouveau fichier sur chaque poste (§ 1), **le vôtre d'abord**. Votre mot de passe ne change pas, mais il est remplacé par une empreinte au premier lancement : ne revenez pas ensuite à la 2.10.0, qui ne le reconnaîtrait plus (utilisez alors « Mot de passe oublié »).

**Mise à jour depuis la 2.9.1** : relancez `bash installer.sh` sur chaque poste, le vôtre d'abord. Rien à faire de plus : l'onglet Voix est vide au départ.

**Mise à jour depuis la 2.9.0** : relancez `bash installer.sh` sur chaque poste, le vôtre d'abord. Les interactions d'origine dont vous n'aviez pas changé l'or prennent les nouvelles valeurs (0 or, ou +10 / −5 pour les questions). Celles que vous aviez créées ou modifiées gardent leur or et ne coûtent rien en cas d'erreur : réglez-les dans l'onglet Village si vous le souhaitez.

**Mise à jour depuis la 2.8** : relancez `bash installer.sh` avec le nouveau fichier sur chaque poste, le vôtre d'abord. Au premier lancement de votre poste, les lieux de la fable sont retirés (y compris une image ou une musique que vous leur aviez donnée). Si l'un de vos lieux exigeait le boss de la fable, cette condition disparaît. Le village reçoit ses 18 interactions. Un héros qui portait l'Agneau n'a plus de familier : l'élève en choisit un autre au vestiaire. Tous vos autres lieux, questions et réglages sont conservés.

**Mise à jour depuis la 2.7** : relancez `bash installer.sh` avec le nouveau fichier sur chaque poste, le vôtre d'abord. Les objets déjà achetés par les élèves sont conservés. Les héros reçoivent l'emplacement « Aura », vide au départ.

**Mise à jour depuis la 2.7.0** : relancez `bash installer.sh` avec le nouveau fichier, sur votre poste d'abord. Le jeu étant servi par votre poste, la déconnexion automatique fonctionne dès que le vôtre est à jour. Mettez quand même les postes élèves à jour.

**Mise à jour depuis la 2.6** : relancez `bash installer.sh` avec le nouveau fichier sur chaque poste. Rien à convertir. Votre profil de jeu se crée à votre première entrée.

**Mise à jour depuis la 2.5** : relancez `bash installer.sh` avec le nouveau fichier sur chaque poste. Rien à convertir : vos lieux, questions, images et musiques sont conservés, et l'éditeur relit à l'identique les questions déjà écrites.

**Mise à jour depuis la 2.4.1** : relancez `bash installer.sh` avec le nouveau fichier sur chaque poste (le vôtre d'abord). Vos élèves existants apparaissent « sans classe » : créez vos classes, affichez « Sans classe », cochez les élèves de la 6e A → « Ranger dans cette classe », puis ceux de la 6e B. Leurs cartes ouvertes, leur progression et leurs codes sont conservés. Comme le jeu est servi par votre poste, l'écran de connexion par classe apparaît même sur un poste élève resté en 2.4.1. Mettez-le quand même à jour.

**Mise à jour depuis la 2.4.0** : relancez `bash installer.sh` avec le nouveau fichier sur chaque poste. La première connexion de chaque poste élève copie les images et musiques ; faites-la de préférence avant la séance (voir « Postes élèves et Wi-Fi faible »).

**Mise à jour depuis la 2.3** : relancez simplement `bash installer.sh` avec le nouveau fichier sur chaque poste (le vôtre compris). Rien à convertir : élèves, progression, questions, images et musiques sont conservés. Les cartes ayant été redessinées, un élève qui reprend la partie peut réapparaître sur la place centrale de sa carte au lieu de l'endroit exact où il s'était arrêté.

**Mise à jour depuis la 2.2** : au premier lancement, chaque zone fournie **que vous n'avez pas modifiée** reçoit ses nouvelles questions (20 par donjon). Une zone dont vous avez changé les questions est **laissée telle quelle** : ajoutez-y vous-même des questions si vous le souhaitez (les fichiers `outils/points/` contiennent la version complète).

**Mise à jour depuis la 2.1** : au premier lancement, les zones existantes sont rangées sur la bonne carte et les 84 nouvelles zones sont ajoutées. **Vos zones et vos modifications sont conservées** ; une zone que vous aviez créée vous-même va sur la carte 1 si sa région était « Royaume de la Grammaire », sinon au village.

> Les questions des points 2 à 15 et leurs explications ont été rédigées par une IA. Les questions ont été vérifiées automatiquement (format, doublons, cibles des clics), **pas linguistiquement par un enseignant : relisez chaque carte avant de l'ouvrir.**

## 7. Sauvegarde

Les données sont sur **votre poste** (celui qui héberge), dans `~/.local/share/quete-du-grimoire/donnees/`. Le bouton **« Dossier des données »** de l'écran « Héberger » l'ouvre directement.

**Sur ce PC, c'est automatique** : une sauvegarde par jour (30 jours gardés), et une juste avant chaque suppression, restauration ou mise à jour. Cela protège d'une fausse manœuvre, **pas d'une panne du disque**.

**Contre la panne, il faut une clé USB.** Branchez-la, ouvrez l'onglet **Sauvegardes** et cliquez sur « Tout copier ». Ensuite, la copie se refait seule chaque jour où cette clé est branchée. Une pastille rouge vous prévient si aucune copie n'a été faite depuis deux semaines.

La clé contient les pseudos et les codes secrets des élèves : rangez-la. Pour revenir en arrière, utilisez le bouton « Restaurer », à un moment où aucun élève ne joue.

## 8. Sans l'application (dépannage)

Le serveur peut aussi se lancer seul sur votre poste : `python3 serveur.py`, depuis le dossier du projet (le code du serveur est dans le dossier `grimoire/`, à garder à côté). Les élèves jouent alors dans Firefox, à l'adresse affichée. Attention : dans ce mode, les données sont dans le sous-dossier `donnees/` du projet, pas dans celui de l'application.

## 9. Reconstruire l'AppImage (pour un informaticien)

```
cd application && npm install && npx electron-builder --linux AppImage
```
