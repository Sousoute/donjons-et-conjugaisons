/* Donjons et Conjugaisons — moteur de pixel art : de petits volumes éclairés, réduits à cinq tons, avec un contour coloré.
 *
 * On ne pose pas les pixels un à un : on décrit des volumes (membre, ellipse, polygone), le moteur les éclaire depuis le
 * haut à gauche, ramène la lumière à cinq tons et ajoute l'ombre portée sur ce qu'il y a dessous. Les détails (yeux,
 * boucles, plis) se posent ensuite au pixel. Sert à heros.js, habitants.js et objets.js.
 *
 *   const fer = Pixels.matiere("#8f9bb0", { metal: 1 });
 *   const t = new Pixels.Toile(64, 80, { ox: 8, oy: 15, axe: 24 });
 *   t.membre(fer, [[17, 30, 3.5], [12, 36, 3]]).ellipse(fer, 20, 20, 5, 4).plis(-1, [18, 30, 18, 40]);
 *   t.couleurs();     // tableau w × h de « #rrggbb » ou null
 */
"use strict";

const Pixels = (() => {
  const lire = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const ecrire = c => "#" + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
  const melange = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  const VIOLET = [44, 18, 58], CHAUD = [255, 240, 205], NUIT = [26, 8, 32];

  /* Matière : cinq tons (0 : ombre profonde … 4 : éclat) et la couleur de son contour. L'ombre tire vers le violet,
     la lumière vers le jaune. Les couleurs très vives sont un peu éteintes.
     options : metal (éclats plus francs), vif (couleur gardée telle quelle), ombre (teinte de l'ombre), sansContour. */
  const matieres = new Map();
  function matiere(hex, o = {}) {
    const cle = hex + JSON.stringify(o); let m = matieres.get(cle); if (m) return m;
    let c = lire(hex);
    const max = Math.max(...c), min = Math.min(...c), g = (c[0] + c[1] + c[2]) / 3;
    if (!o.vif) c = melange(c, [g, g, g], 0.06 + 0.2 * (max ? (max - min) / max : 0));
    const omb = o.ombre ? lire(o.ombre) : VIOLET, clair = o.eclat ? lire(o.eclat) : CHAUD;
    // une couleur presque noire a besoin de plus de lumière pour montrer son volume, une presque blanche de plus d'ombre
    const nuit = Math.max(0, 1 - g / 70), jour = Math.max(0, (g - 190) / 65);
    m = { tons: [melange(c, omb, 0.66 - 0.18 * jour), melange(c, omb, 0.42 - 0.08 * jour), melange(c, omb, 0.17), melange(c, clair, 0.13 + 0.09 * nuit), melange(c, clair, (o.metal ? 0.66 : 0.4) - 0.14 * nuit)].map(ecrire),
      contour: ecrire(melange(c, NUIT, 0.84)), sansContour: !!o.sansContour };
    matieres.set(cle, m); return m;
  }

  function Toile(w, h, o = {}) {
    this.w = w; this.h = h; this.ox = o.ox || 0; this.oy = o.oy || 0; this.axe = o.axe == null ? w / 2 : o.axe;
    this.dy = 0; this.dx = 0; this.sx = 1; this.miroir = false;   // sx : resserre les largeurs autour de l'axe (profil)
    this.m = new Array(w * h).fill(null); this.t = new Uint8Array(w * h); this.vu = new Int32Array(w * h); this.n = 0;
  }
  const P = Toile.prototype;
  P.X = function (x) { x = this.axe + (x - this.axe) * this.sx + this.dx; return (this.miroir ? 2 * this.axe - x : x) + this.ox; };
  P.Y = function (y) { return y + this.dy + this.oy; };
  P.C = function (x) { x = Math.round(this.axe + (x - this.axe) * this.sx) + Math.round(this.dx); return (this.miroir ? 2 * this.axe - 1 - x : x) + this.ox; };   // case entière
  P.L = function (y) { return Math.round(y) + Math.round(this.dy) + this.oy; };

  const ton = (nx, ny, nz) => { const l = -0.52 * nx - 0.58 * ny + 0.63 * nz; return l > 0.93 ? 4 : l > 0.68 ? 3 : l > 0.33 ? 2 : l > 0 ? 1 : 0; };

  /* Pose un volume. f(x, y) dit si le point est dans le volume ; il y range la normale de la surface dans N (ou la renvoie).
     o : d (décalage de ton), min, max, ton (aplat), bord (1 ou 2 : ton maximal du liseré à droite et en bas, pour les mèches),
         ombre: false (n'assombrit pas ce qu'il recouvre), dessous (ne remplit que le vide). */
  const N = [0, 0, 1];
  let cases = new Int32Array(1024), tons = new Int8Array(1024);
  P.volume = function (mat, x0, y0, x1, y1, f, o = {}) {
    const w = this.w, n = ++this.n, { m, t, vu } = this, d = o.d || 0; let k = 0;
    x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); x1 = Math.min(w - 1, Math.ceil(x1)); y1 = Math.min(this.h - 1, Math.ceil(y1));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * w + x; if (o.dessous && m[i]) continue;
      const v = f(x + 0.5, y + 0.5); if (!v) continue;
      if (k === cases.length) { const c = new Int32Array(2 * k), u = new Int8Array(2 * k); c.set(cases); u.set(tons); cases = c; tons = u; }
      cases[k] = i; tons[k++] = o.ton != null ? o.ton : (v === true ? ton(N[0], N[1], N[2]) : ton(v[0], v[1], v[2])) + d; vu[i] = n;
    }
    if (o.ombre !== false && !o.dessous) for (let j = 0; j < k; j++) for (let q = 0; q < 3; q++) {
      const i = cases[j] + (q ? q === 1 ? w : 1 : w + 1);
      if (i < m.length && m[i] && vu[i] !== n && vu[i] !== -n) { if (t[i]) t[i]--; vu[i] = -n; }
    }
    for (let j = 0; j < k; j++) {
      const i = cases[j]; let v = tons[j];
      if (o.bord && (vu[i + 1] !== n || vu[i + w] !== n)) v = Math.min(v, o.bord);
      if (o.max != null) v = Math.min(v, o.max); if (o.min != null) v = Math.max(v, o.min);
      m[i] = mat; t[i] = v < 0 ? 0 : v > 4 ? 4 : v;
    }
    return this;
  };
  P.ellipse = function (mat, cx, cy, rx, ry, o) {
    cx = this.X(cx); cy = this.Y(cy);
    return this.volume(mat, cx - rx, cy - ry, cx + rx, cy + ry, (x, y) => { const a = (x - cx) / rx, b = (y - cy) / ry, d = a * a + b * b; if (d > 1) return false; N[0] = a; N[1] = b; N[2] = Math.sqrt(1 - d); return true; }, o);
  };
  /* Membre : une suite de points [x, y, rayon] reliés par des tubes (bras, jambe, manche, mèche de cheveux). */
  P.membre = function (mat, pts, o) {
    const q = pts.map(([x, y, r]) => [this.X(x), this.Y(y), r]);
    const seg = []; for (let i = 0; i < q.length - 1; i++) { const [ax, ay, ar] = q[i], [bx, by, br] = q[i + 1], dx = bx - ax, dy = by - ay; seg.push([ax, ay, ar, dx, dy, br - ar, dx * dx + dy * dy || 1]); }
    const R = Math.max(...q.map(p => p[2]));
    return this.volume(mat, Math.min(...q.map(p => p[0])) - R, Math.min(...q.map(p => p[1])) - R, Math.max(...q.map(p => p[0])) + R, Math.max(...q.map(p => p[1])) + R, (x, y) => {
      let dans = false, md = 1;
      for (let j = 0; j < seg.length; j++) {
        const s = seg[j], dx = s[3], dy = s[4]; let k = ((x - s[0]) * dx + (y - s[1]) * dy) / s[6]; k = k < 0 ? 0 : k > 1 ? 1 : k;
        const r = s[2] + s[5] * k, ex = (x - s[0] - dx * k) / r, ey = (y - s[1] - dy * k) / r, d = ex * ex + ey * ey;
        if (d <= md) { md = d; dans = true; N[0] = ex; N[1] = ey; N[2] = Math.sqrt(1 - d); }
      }
      return dans;
    }, o);
  };
  /* Polygone bombé : o.rond (galbe de gauche à droite, 0 à 1), o.bas (assombrit vers le bas). */
  P.polygone = function (mat, pts, o = {}) {
    const q = pts.map(([x, y]) => [this.X(x), this.Y(y)]), y0 = Math.min(...q.map(p => p[1])), y1 = Math.max(...q.map(p => p[1])), rond = o.rond == null ? 0.85 : o.rond, bas = o.bas == null ? 0.35 : o.bas; let ly = null, s = null;
    const ligne = y => { const xs = []; for (let i = 0; i < q.length; i++) { const [a, b] = q[i], [c, d] = q[(i + 1) % q.length]; if ((b <= y && d > y) || (d <= y && b > y)) xs.push(a + (y - b) * (c - a) / (d - b)); } return xs.sort((a, b) => a - b); };
    return this.volume(mat, Math.min(...q.map(p => p[0])), y0, Math.max(...q.map(p => p[0])), y1, (x, y) => {
      if (y !== ly) { ly = y; s = ligne(y); }
      for (let i = 0; i + 1 < s.length; i += 2) if (x >= s[i] && x <= s[i + 1]) {
        const u = ((x - s[i]) / (s[i + 1] - s[i] || 1) * 2 - 1) * rond, v = ((y - y0) / (y1 - y0 || 1) * 2 - 1) * bas;
        N[0] = u; N[1] = v; N[2] = Math.sqrt(Math.max(0, 1 - u * u - v * v * 0.6)); return true;
      }
      return false;
    }, o);
  };
  /* Pixels posés à la main : [x, y, largeur = 1, hauteur = 1]. */
  P.points = function (mat, tn, ...l) {
    for (const [x, y, w = 1, h = 1] of l) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.case(this.C(x + i), this.L(y + j), mat, tn);
    return this;
  };
  P.case = function (x, y, mat, tn) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) { this.m[y * this.w + x] = mat; this.t[y * this.w + x] = tn; } };
  P.trace = function (x0, y0, x1, y1, f) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++) { const x = Math.floor(x0 + (x1 - x0) * i / n), y = Math.floor(y0 + (y1 - y0) * i / n); if (x >= 0 && y >= 0 && x < this.w && y < this.h) f(y * this.w + x); }
  };
  /* Trait d'un pixel de large, d'un point à un autre (coordonnées réelles). */
  P.trait = function (mat, tn, ...l) {
    for (const [x0, y0, x1, y1] of l) this.trace(this.X(x0), this.Y(y0), this.X(x1), this.Y(y1), i => { this.m[i] = mat; this.t[i] = tn; });
    return this;
  };
  /* Plis : éclaircit (d > 0) ou assombrit (d < 0) ce qui est déjà peint, le long de traits. */
  P.plis = function (d, ...l) {
    for (const [x0, y0, x1, y1] of l) { const vus = new Set(); this.trace(this.C(x0) + 0.5, this.L(y0) + 0.5, this.C(x1) + 0.5, this.L(y1) + 0.5, i => { if (this.m[i] && !vus.has(i)) { vus.add(i); this.t[i] = Math.max(0, Math.min(4, this.t[i] + d)); } }); }
    return this;
  };
  /* Motif : f(x, y, ton) sur chaque pixel d'une matière ; renvoie { m, t } pour le changer, null pour l'effacer. */
  P.motif = function (mat, f) {
    const s = new Set([].concat(mat));
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const i = y * this.w + x; if (!s.has(this.m[i])) continue;
      const v = f(this.miroir ? 2 * this.axe - 1 - (x - this.ox) : x - this.ox, y - this.oy - Math.round(this.dy), this.t[i]);
      if (v === null) this.m[i] = null; else if (v) { if (v.m) this.m[i] = v.m; if (v.t != null) this.t[i] = Math.max(0, Math.min(4, v.t)); }
    }
    return this;
  };
  P.couleurs = function () {
    const { w, h, m, t } = this, c = new Array(w * h).fill(null);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (m[i]) { c[i] = m[i].tons[t[i]]; continue; }
      const v = (y && m[i - w]) || (x && m[i - 1]) || (x < w - 1 && m[i + 1]) || (y < h - 1 && m[i + w]);
      if (v && !v.sansContour) c[i] = v.contour;
    }
    return c;
  };
  return { matiere, Toile };
})();

/* Peint un tableau de couleurs « #rrggbb » (ou null) agrandi e fois, en une seule image : bien plus rapide que pixel par pixel.
   cadre [x, y, largeur, hauteur] : ne garde que cette partie (un portrait, par exemple). */
function peindrePixels(cv, c, w, h, e, cadre) {
  if (cadre) { const [X, Y, l, H] = cadre, p = []; for (let y = Y; y < Y + H; y++) for (let x = X; x < X + l; x++) p.push(c[y * w + x]); c = p; w = l; h = H; }
  cv.width = w * e; cv.height = h * e;
  const ctx = cv.getContext("2d"), im = ctx.createImageData(w * e, h * e), d = new Uint32Array(im.data.buffer), vu = {};
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = c[y * w + x]; if (!k) continue;
    let v = vu[k]; if (v === undefined) { const n = parseInt(k.slice(1), 16); v = vu[k] = (0xff000000 | (n & 255) << 16 | (n & 0xff00) | n >> 16) >>> 0; }
    for (let j = 0; j < e; j++) d.fill(v, ((y * e + j) * w + x) * e, ((y * e + j) * w + x + 1) * e);
  }
  ctx.putImageData(im, 0, 0);
}
