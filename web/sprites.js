/* Donjons et Conjugaisons — sprites en pixel art dessinés par le code (aucune image externe).
   Les dessins sont dans heros.js, habitants.js, objets.js et monstres.js ; ici, ce qui les relie au jeu,
   et la petite grille de pixels du décor. */
"use strict";

/* ox / oy décalent le dessin (animation). */
function Grille(w, h) { this.w = w; this.h = h; this.c = new Array(w * h).fill(null); this.ox = 0; this.oy = 0; }
Grille.prototype.p = function (x, y, col) {
  x += this.ox; y += this.oy;
  if (col && x >= 0 && y >= 0 && x < this.w && y < this.h) this.c[y * this.w + x] = col;
};
Grille.prototype.r = function (x, y, w, h, col) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.p(x + i, y + j, col);
};
Grille.prototype.efface = function (x, y) {
  x += this.ox; y += this.oy; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.c[y * this.w + x] = null;
};
Grille.prototype.get = function (x, y) { return (x >= 0 && y >= 0 && x < this.w && y < this.h) ? this.c[y * this.w + x] : null; };
Grille.prototype.contour = function (col) {
  const copie = this.c.slice();
  for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
    if (copie[y * this.w + x]) continue;
    const v = (xx, yy) => xx >= 0 && yy >= 0 && xx < this.w && yy < this.h && copie[yy * this.w + xx];
    if (v(x - 1, y) || v(x + 1, y) || v(x, y - 1) || v(x, y + 1)) this.c[y * this.w + x] = col;
  }
};
Grille.prototype.peindre = function (canvas, echelle) {
  peindrePixels(canvas, this.c, this.w, this.h, echelle);
};

function teinte(hex, f) { // f < 0 assombrit, f > 0 éclaircit
  let n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const t = f < 0 ? 0 : 255, k = Math.abs(f);
  r = Math.round(r + (t - r) * k); g = Math.round(g + (t - g) * k); b = Math.round(b + (t - b) * k);
  return "#" + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

/* Les monstres (monstres.js), en 96 × 96 ; ombre : le monstre entier dans les tons de la couleur donnée. */
const dessinerMonstre = (type, couleur, ombre) => Monstres.dessiner(type, couleur, ombre);

/* Image importée par l'enseignant pour un monstre (Espace enseignant → Contenu). */
const cacheImages = {};
function imageZone(z) {
  if (!z || !z.image) return null;
  const url = "/medias/img-" + z.id + "?v=" + z.image.v;
  if (!cacheImages[url]) { const im = new Image(); im.src = url; cacheImages[url] = im; }
  return cacheImages[url];
}
function peindreImage(cv, im, taille) {
  cv.width = cv.height = taille;
  const c = cv.getContext("2d");
  c.clearRect(0, 0, taille, taille);
  c.imageSmoothingEnabled = Math.max(im.naturalWidth, im.naturalHeight) > 96;   // pixel art : pas de flou
  const r = Math.min(taille / im.naturalWidth, taille / im.naturalHeight);
  const w = im.naturalWidth * r, h = im.naturalHeight * r;
  c.drawImage(im, (taille - w) / 2, (taille - h) / 2, w, h);
}
/* Peint le monstre d'une zone, en 96 × 96 fois l'échelle : l'image importée s'il y en a une, sinon le dessin.
   couleurForcee (silhouette d'un lieu inconnu) masque l'image. */
function peindreMonstreZone(cv, z, echelle, couleurForcee, quandPret) {
  const im = couleurForcee ? null : imageZone(z);
  const sprite = () => dessinerMonstre(z.monstre.type, couleurForcee || z.monstre.couleur, !!couleurForcee).peindre(cv, echelle);
  if (!im) return sprite();
  const t = 96 * echelle;
  if (im.complete && im.naturalWidth) return peindreImage(cv, im, t);
  sprite();
  im.addEventListener("load", () => { peindreImage(cv, im, t); quandPret && quandPret(); }, { once: true });
}

/* Le Magicien Berbra : 0 au repos, 1 inspiration (habitants.js). */
const dessinerBerbra = pas => Habitants.berbra(pas);

/* Le héros, en 64 × 80 : av = l'avatar de l'élève ; opts.vue : "face" (défaut), "dos" ou "profil" (tourné vers la droite ;
   retourner pour la gauche) ; opts.pas : 0 et 2 debout, 1 et 3 en foulée, 4 respiration. */
const dessinerAvatar = (av, palettes, opts) => Heros.dessiner(av, palettes, opts);

window.Sprites = { dessinerAvatar, dessinerMonstre, teinte, peindreMonstreZone, dessinerBerbra };
