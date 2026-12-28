/* Donjons et Conjugaisons — sprites en pixel art dessinés par le code (aucune image externe).
   Les héros sont dans heros.js ; ici, les monstres et le Magicien Berbra. */
"use strict";

const CONTOUR = "#1a1424";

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

/* ======================================================================== MONSTRES (32 × 32) */
function dessinerMonstre(type, couleur) {
  const g = new Grille(32, 32);
  const C = couleur || "#6ab04c", Cd = teinte(C, -0.3), Cl = teinte(C, 0.3);
  const oeil = (x, y, rouge) => { g.r(x, y, 3, 3, "#ffffff"); g.r(x + 1, y + 1, 2, 2, rouge ? "#d63031" : "#1a1424"); };
  switch (type) {
    case "chauvesouris":
      g.r(12, 12, 8, 9, C); g.r(13, 21, 6, 2, Cd); g.r(12, 9, 2, 3, C); g.r(18, 9, 2, 3, C);
      for (let i = 0; i < 10; i++) { g.r(11 - i, 12 + Math.floor(i / 2), 1, 7 - Math.floor(i / 2), Cd); g.r(20 + i, 12 + Math.floor(i / 2), 1, 7 - Math.floor(i / 2), Cd); }
      g.r(13, 14, 2, 2, "#ffe066"); g.r(17, 14, 2, 2, "#ffe066"); g.p(14, 18, "#ffffff"); g.p(17, 18, "#ffffff"); g.r(14, 17, 4, 1, "#1a1424"); break;
    case "golem":
      g.r(7, 8, 18, 18, C); g.r(16, 8, 9, 18, Cd); g.r(2, 12, 5, 12, C); g.r(25, 12, 5, 12, Cd); g.r(9, 26, 5, 5, Cd); g.r(18, 26, 5, 5, Cd);
      g.r(9, 4, 14, 5, C); g.r(16, 4, 7, 5, Cd); g.r(11, 5, 3, 2, "#00e5ff"); g.r(18, 5, 3, 2, "#00e5ff");
      g.r(10, 13, 4, 1, Cl); g.r(18, 17, 5, 1, Cl); g.r(12, 20, 1, 4, "#4a4a4a"); g.r(20, 11, 1, 4, "#4a4a4a"); g.p(23, 21, "#2ecc71"); g.p(8, 24, "#2ecc71"); break;
    case "spectre":
      g.r(9, 5, 14, 18, C); g.r(8, 8, 16, 12, C); g.r(18, 5, 5, 18, Cd); g.r(11, 6, 4, 2, Cl);
      for (let x = 8; x < 24; x += 4) { g.r(x, 23, 2, 3, C); g.r(x + 2, 23, 2, 2, Cd); }
      g.r(11, 11, 3, 4, "#1a1424"); g.r(18, 11, 3, 4, "#1a1424"); g.p(12, 12, "#ffffff"); g.p(19, 12, "#ffffff"); g.r(13, 18, 6, 2, "#1a1424");
      g.r(4, 12, 4, 2, C); g.r(24, 12, 4, 2, Cd); break;
    case "araignee":
      g.r(10, 14, 12, 9, C); g.r(12, 10, 8, 5, Cd); g.r(16, 14, 6, 9, Cd);
      for (let k = 0; k < 4; k++) { const y = 12 + k * 3; g.r(3, y, 7, 1, Cd); g.r(3, y, 1, 5, Cd); g.r(22, y, 7, 1, Cd); g.r(28, y, 1, 5, Cd); }
      [12, 14, 17, 19].forEach(x => g.p(x, 12, "#ff4d4d")); g.p(13, 11, "#ff4d4d"); g.p(18, 11, "#ff4d4d");
      g.r(14, 16, 4, 4, Cl); g.r(15, 17, 2, 2, "#ffe066"); g.r(13, 15, 1, 2, "#ffffff"); g.r(18, 15, 1, 2, "#ffffff"); break;
    case "loup":
      g.r(6, 14, 16, 9, C); g.r(14, 14, 8, 9, Cd); g.r(18, 8, 10, 9, C); g.r(24, 8, 4, 9, Cd); g.r(27, 12, 4, 4, C);
      g.r(19, 5, 2, 3, C); g.r(25, 5, 2, 3, Cd); g.r(30, 12, 1, 1, "#1a1424"); g.r(22, 10, 2, 2, "#ffe066"); g.p(23, 11, "#1a1424");
      g.r(27, 16, 4, 1, "#ffffff"); g.p(28, 17, "#ffffff"); g.p(30, 17, "#ffffff");
      g.r(7, 23, 3, 6, Cd); g.r(12, 23, 3, 6, C); g.r(16, 23, 3, 6, Cd); g.r(20, 23, 3, 6, C);
      g.r(1, 12, 5, 3, C); g.r(0, 10, 3, 3, Cl); g.r(8, 15, 6, 2, Cl); break;
    case "dragon":
      g.r(8, 14, 14, 10, C); g.r(15, 14, 7, 10, Cd); g.r(10, 18, 8, 5, "#ffeaa7");
      g.r(18, 6, 9, 8, C); g.r(24, 6, 3, 8, Cd); g.r(26, 9, 5, 4, C); g.p(30, 9, "#1a1424");
      g.r(20, 3, 2, 3, "#ffeaa7"); g.r(24, 3, 2, 3, "#ffeaa7"); g.r(21, 8, 2, 2, "#ffe066"); g.p(22, 9, "#d63031");
      g.r(27, 13, 4, 1, "#ffffff"); g.p(28, 14, "#ff9f1a"); g.p(30, 14, "#ff4d00"); g.p(31, 13, "#ff9f1a");
      for (let i = 0; i < 8; i++) g.r(2 + i, 4 + i, 8 - i, 1, Cd); g.r(3, 5, 1, 8, Cl);
      g.r(10, 24, 3, 5, Cd); g.r(17, 24, 3, 5, Cd); g.r(1, 20, 7, 2, C); g.r(0, 18, 2, 3, Cd);
      for (let x = 9; x < 20; x += 3) g.p(x, 13, "#ffeaa7"); break;
    case "livre":
      g.r(5, 9, 22, 16, "#f5f6fa"); g.r(15, 9, 2, 16, "#b2bec3"); g.r(4, 24, 24, 2, C); g.r(4, 8, 1, 17, C); g.r(27, 8, 1, 17, C);
      for (let y = 12; y < 23; y += 2) { g.r(7, y, 6, 1, "#b2bec3"); g.r(19, y, 6, 1, "#b2bec3"); }
      g.r(8, 12, 4, 3, "#d63031"); g.r(20, 12, 4, 3, "#d63031"); g.p(9, 13, "#ffffff"); g.p(21, 13, "#ffffff");
      g.r(10, 19, 12, 2, "#1a1424"); for (let x = 11; x < 22; x += 2) g.p(x, 19, "#ffffff"); break;
    default: // slime
      g.r(7, 14, 18, 12, C); g.r(9, 11, 14, 3, C); g.r(12, 9, 8, 2, C); g.r(18, 11, 7, 15, Cd); g.r(5, 20, 22, 6, C); g.r(20, 20, 7, 6, Cd);
      g.r(11, 12, 4, 2, Cl); g.r(10, 14, 2, 2, Cl); oeil(11, 16); oeil(18, 16); g.r(13, 22, 6, 1, "#1a1424"); g.p(12, 21, "#1a1424"); g.p(19, 21, "#1a1424");
  }
  g.contour(CONTOUR);
  return g;
}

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
/* Peint le monstre d'une zone : l'image importée s'il y en a une, sinon le sprite.
   couleurForcee (silhouette d'un lieu inconnu) masque l'image. */
function peindreMonstreZone(cv, z, echelle, couleurForcee, quandPret) {
  const im = couleurForcee ? null : imageZone(z);
  const sprite = () => dessinerMonstre(z.monstre.type, couleurForcee || z.monstre.couleur).peindre(cv, echelle);
  if (!im) return sprite();
  const t = 32 * echelle;
  if (im.complete && im.naturalWidth) return peindreImage(cv, im, t);
  sprite();
  im.addEventListener("load", () => { peindreImage(cv, im, t); quandPret && quandPret(); }, { once: true });
}

/* Le Magicien Berbra, marchand de la boutique (24 × 32) : grande robe, chapeau étoilé, barbe blanche. */
function dessinerBerbra(pas) {
  const g = new Grille(24, 32), R = "#3d1f6b", Rd = "#2a1450", Rl = "#5b3497", OR = "#f1c40f", P = "#e8b98f", BARBE = "#ecf0f1";
  const b = pas === 1 ? -1 : 0;
  g.oy = b;
  g.r(5, 14, 14, 16, R); g.r(4, 20, 16, 10, R); g.r(13, 14, 6, 16, Rd); g.r(4, 29, 16, 1, OR); g.r(11, 14, 2, 16, Rl);
  g.r(2, 15, 3, 8, R); g.r(19, 15, 3, 8, Rd); g.r(2, 22, 3, 2, P); g.r(19, 22, 3, 2, P);
  [[7, 18], [15, 24], [8, 26], [16, 17]].forEach(([x, y]) => g.p(x, y, OR));
  g.r(7, 7, 10, 7, P); g.r(8, 9, 2, 1, "#1a1424"); g.r(14, 9, 2, 1, "#1a1424"); g.r(11, 10, 2, 2, teinte(P, -0.15));
  g.r(7, 11, 10, 3, BARBE); g.r(8, 14, 8, 4, BARBE); g.r(9, 18, 6, 2, BARBE); g.r(10, 20, 4, 1, "#dfe6e9"); g.r(10, 12, 4, 1, "#c0392b");
  g.r(3, 6, 18, 2, Rd); g.r(6, 4, 12, 2, R); g.r(7, 2, 9, 2, R); g.r(9, 0, 6, 2, R); g.r(14, 0, 3, 1, Rl); g.r(6, 5, 12, 1, OR);
  g.p(9, 3, OR); g.p(13, 1, "#ffffff"); g.p(15, 4, OR);
  // bâton à gemme
  g.oy = 0; g.r(21, 8, 1, 22, "#8d6e63"); g.r(20, 5, 3, 3, "#00cec9"); g.p(21, 5, "#81ecec");
  g.contour(CONTOUR);
  return g;
}

/* Le héros, en 64 × 80 : av = l'avatar de l'élève ; opts.vue : "face" (défaut), "dos" ou "profil" (tourné vers la droite ;
   retourner pour la gauche) ; opts.pas : 0 et 2 debout, 1 et 3 en foulée, 4 respiration. */
const dessinerAvatar = (av, palettes, opts) => Heros.dessiner(av, palettes, opts);

window.Sprites = { dessinerAvatar, dessinerMonstre, teinte, peindreMonstreZone, dessinerBerbra };
