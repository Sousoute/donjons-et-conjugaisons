/* Donjons et Conjugaisons — sprites en pixel art dessinés par le code (aucune image externe). */
"use strict";

const CONTOUR = "#1a1424";

/* ox / oy décalent le dessin (animation), miroir le retourne (vue de dos). */
function Grille(w, h) { this.w = w; this.h = h; this.c = new Array(w * h).fill(null); this.ox = 0; this.oy = 0; this.miroir = false; }
Grille.prototype.p = function (x, y, col) {
  x += this.ox; y += this.oy; if (this.miroir) x = this.w - 1 - x;
  if (col && x >= 0 && y >= 0 && x < this.w && y < this.h) this.c[y * this.w + x] = col;
};
/* Recopie une autre grille (décalée), en sautant les pixels que filtre() refuse. */
Grille.prototype.fusion = function (src, dx, dy, filtre) {
  for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
    const c = src.c[y * src.w + x]; if (c && (!filtre || filtre(x, y))) this.p(x + dx, y + dy, c);
  }
};
Grille.prototype.r = function (x, y, w, h, col) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.p(x + i, y + j, col);
};
Grille.prototype.efface = function (x, y) {
  x += this.ox; y += this.oy; if (this.miroir) x = this.w - 1 - x;
  if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.c[y * this.w + x] = null;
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
  canvas.width = this.w * echelle; canvas.height = this.h * echelle;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
    const c = this.c[y * this.w + x];
    if (c) { ctx.fillStyle = c; ctx.fillRect(x * echelle, y * echelle, echelle, echelle); }
  }
};

function teinte(hex, f) { // f < 0 assombrit, f > 0 éclaircit
  let n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const t = f < 0 ? 0 : 255, k = Math.abs(f);
  r = Math.round(r + (t - r) * k); g = Math.round(g + (t - g) * k); b = Math.round(b + (t - b) * k);
  return "#" + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

const COULEURS_CAPE = { rouge: "#c0392b", bleue: "#2471a3", verte: "#1e8449", noire: "#2b2b2b", doree: "#f1c40f",
  violette: "#6c3483", blanche: "#dfe6e9", orange: "#e67e22", royale: "#a93226", ombre: "#2c1e3d",
  etoilee: "#1b1f4b", flammes: "#d35400", aurore: "#8e44ad",
  // récompenses de classe (niveau 30)
  cape_guerre: "#8e1b1b", cape_astrale: "#2c1e6e", cape_nuit: "#1e1e2a", cape_feuilles: "#2e7d32" };
const ARC = ["#e74c3c", "#e67e22", "#f1c40f", "#2ecc71", "#3498db", "#9b59b6"];
/* Tenues spéciales : une forme de base (tunique, robe, veste, armure), des couleurs imposées et un motif. */
const TENUES_SPE = {
  rayee: { forme: "tunique", motif: "rayures" },
  chevalier: { forme: "armure", motif: "croix" },
  ombre: { forme: "veste", T: "#2d2d3a", motif: "ombre" },
  druide: { forme: "robe", T: "#2e7d32", motif: "feuilles" },
  ecailles: { forme: "armure", T: "#145a32", METAL: "#3c8d5a", motif: "ecailles" },
  etoiles: { forme: "robe", T: "#1b1f4b", motif: "etoiles" },
  givre: { forme: "armure", T: "#2e86de", METAL: "#bfefff", motif: "givre" },
  // récompenses de classe (niveau 50)
  armure_champion: { forme: "armure", T: "#8e1b1b", METAL: "#f1c40f", motif: "champion" },
  robe_archimage: { forme: "robe", T: "#2c1e6e", motif: "runes" },
  tenue_lame: { forme: "veste", T: "#1e1e24", motif: "lame" },
  robe_sylvestre: { forme: "robe", T: "#1e5631", motif: "sylvestre" },
};
const CHEVEUX_SPE = { givre: "#bfefff", arcenciel: "#e74c3c", etoilee: "#1b1f4b" };
const formeTenue = t => (TENUES_SPE[t] && TENUES_SPE[t].forme) || t;
/* Repeint, dans une bande de lignes, les pixels dont la couleur est dans « cols ». */
function repeindre(g, cols, y0, y1, f) {
  for (let y = Math.max(0, y0); y <= Math.min(g.h - 1, y1); y++) for (let x = 0; x < g.w; x++) {
    const i = y * g.w + x, c = g.c[i];
    if (c && cols.has(c)) { const n = f(x, y, c); if (n !== undefined) g.c[i] = n; }
  }
}
function motifTenue(g, K, motif) {
  const cols = new Set([K.T, K.Td, K.Tl, K.METAL, K.METALd]);
  const h = (x, y, a, b, m) => (x * a + y * b) % m === 0;
  switch (motif) {
    case "rayures": repeindre(g, cols, 21, 37, (x, y, c) => y % 3 === 0 ? (c === K.Td ? teinte(K.Td, -0.25) : K.Tl) : undefined); break;
    case "feuilles": repeindre(g, cols, 21, 37, (x, y) => h(x, y, 5, 3, 11) ? "#8bc34a" : h(x + 3, y, 5, 3, 13) ? "#a1887f" : undefined); break;
    case "ecailles": repeindre(g, cols, 19, 37, (x, y, c) => (y % 2 === 0 && (x + (y >> 1)) % 2 === 0) ? teinte(c, -0.3) : undefined); break;
    case "etoiles": repeindre(g, cols, 21, 37, (x, y) => h(x, y, 7, 13, 19) ? "#ffe066" : h(x, y, 3, 11, 23) ? "#ffffff" : undefined); break;
    case "givre": repeindre(g, cols, 19, 37, (x, y) => h(x, y, 7, 5, 9) ? "#ffffff" : undefined); break;
    case "ombre": repeindre(g, cols, 27, 27, () => "#8e1b1b"); break;
    case "champion": repeindre(g, cols, 21, 37, (x, y, c) => y === 27 ? "#2d2d36" : y === 23 && x % 2 ? "#fff3a0" : undefined); break;
    case "runes": repeindre(g, cols, 21, 37, (x, y) => h(x, y, 7, 3, 13) ? "#ffe066" : h(x, y, 3, 5, 17) ? "#a29bfe" : undefined); break;
    case "lame": repeindre(g, cols, 21, 37, (x, y) => (x - y + 40) % 8 === 0 ? "#8e1b1b" : y === 27 ? "#6c3483" : undefined); break;
    case "sylvestre": repeindre(g, cols, 21, 37, (x, y) => h(x, y, 5, 3, 11) ? "#8bc34a" : h(x + 2, y, 3, 7, 23) ? "#ff8fa3" : y >= 36 ? "#cddc39" : undefined); break;
  }
}
function motifCape(g, cape, nom, y0, y1) {
  const cols = new Set([cape, teinte(cape, -0.25), teinte(cape, -0.3), teinte(cape, -0.4), teinte(cape, -0.45)]);
  switch (nom) {
    case "royale": repeindre(g, cols, y1 - 2, y1, x => x % 3 === 0 ? "#2d3436" : "#f5f6fa"); break;
    case "etoilee": repeindre(g, cols, y0, y1, (x, y) => (x * 7 + y * 13) % 17 === 0 ? "#ffe066" : (x * 5 + y * 3) % 29 === 0 ? "#ffffff" : undefined); break;
    case "flammes": repeindre(g, cols, y0, y1, (x, y) => y >= y1 - 2 ? ((x + y) % 2 ? "#ffe066" : "#ffb142") : y >= y1 - 5 ? "#ff793f" : undefined); break;
    case "aurore": repeindre(g, cols, y0, y1, (x, y, c) => { const a = ARC[Math.floor(x / 2) % 6]; return c === cape ? a : teinte(a, -0.25); }); break;
    case "ombre": repeindre(g, cols, y1 - 1, y1, x => x % 2 === 0 ? null : undefined); break;
    case "cape_guerre": repeindre(g, cols, y0, y1, (x, y) => y >= y1 - 1 ? "#f1c40f" : x % 6 === 2 ? "#5e0f0f" : undefined); break;
    case "cape_astrale": repeindre(g, cols, y0, y1, (x, y) => (x * 7 + y * 13) % 19 === 0 ? "#ffe066" : (x * 5 + y * 3) % 13 === 0 ? "#a29bfe" : y >= y1 ? "#a29bfe" : undefined); break;
    case "cape_nuit": repeindre(g, cols, y0, y1, (x, y) => y >= y1 - 1 && x % 2 === 0 ? null : (x + y) % 7 === 0 ? "#4b2a63" : undefined); break;
    case "cape_feuilles": repeindre(g, cols, y0, y1, (x, y) => y >= y1 && x % 2 ? null : (x * 5 + y * 3) % 7 === 0 ? "#8bc34a" : (x * 3 + y * 7) % 11 === 0 ? "#cddc39" : undefined); break;
  }
}
/* Aura : quelques pixels lumineux autour de la silhouette (après le contour). pas : fait scintiller en marchant. */
const AURAS = {
  etincelles: { cols: ["#fff7c2", "#ffe066"], m: 6 }, braises: { cols: ["#ff793f", "#ffb142", "#e74c3c"], m: 4 },
  flocons: { cols: ["#ffffff", "#bfefff"], m: 5 }, ombres: { cols: ["#6c3483", "#8e44ad", "#3d1f52"], m: 3 },
  divine: { cols: ["#fff7c2", "#ffe066", "#ffffff"], m: 2 }, prisme: { cols: ARC, m: 3 },
  // récompenses de classe (niveau 80)
  rage: { cols: ["#e74c3c", "#ff793f", "#c0392b"], m: 2 }, arcane: { cols: ["#a29bfe", "#6c5ce7", "#74b9ff"], m: 2 },
  fumee: { cols: ["#4b4b5a", "#636e72", "#2d2d36"], m: 2 }, lucioles: { cols: ["#d4ff6b", "#fff7c2", "#7bed9f"], m: 4 },
};
function dessinerAura(g, nom, pas) {
  const A = AURAS[nom]; if (!A) return;
  const copie = g.c.slice(), plein = (x, y) => x >= 0 && y >= 0 && x < g.w && y < g.h && copie[y * g.w + x];
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    if (copie[y * g.w + x]) continue;
    if (!(plein(x - 1, y) || plein(x + 1, y) || plein(x, y - 1) || plein(x, y + 1))) continue;
    const k = x * 7 + y * 13 + (pas || 0) * 5;
    if (k % A.m === 0) g.c[y * g.w + x] = A.cols[(x + y + (pas || 0)) % A.cols.length];
  }
}

/* ======================================================================== AVATAR (32 × 40)
   opts.vue : "face" (défaut), "dos" ou "profil" (tourné vers la droite ; retourner pour la gauche).
   opts.pas : 0 à 3 = cycle de marche (0 et 2 : pieds écartés, 1 et 3 : corps soulevé),
              4 = respiration au repos. Sans opts : la pose de face habituelle. */
function couleursAvatar(av, palettes) {
  const spe = TENUES_SPE[av.tenue] || {};
  const S = palettes.teint[av.teint] || "#f5c9a0", H = CHEVEUX_SPE[av.coiffure] || palettes.cheveux[av.cheveux] || "#5b3a1e";
  const T = spe.T || palettes.tenue[av.couleur_tenue] || "#2980b9", B = palettes.bas[av.bas] || "#4a3b2c";
  const METAL = spe.METAL || "#b2bec3";
  return { S, Sd: teinte(S, -0.18), H, Hd: teinte(H, -0.25), Hl: teinte(H, 0.25), Y: palettes.yeux[av.yeux] || "#3b2a1a",
    T, Td: teinte(T, -0.25), Tl: teinte(T, 0.25), B, Bd: teinte(B, -0.25),
    OR: "#f1c40f", BOTTE: "#4e342e", METAL, METALd: spe.METAL ? teinte(METAL, -0.35) : "#636e72" };
}
/* Cheveux arc-en-ciel ou étoilés : on repeint la chevelure déjà dessinée. */
function cheveuxSpeciaux(g, K, coiffure) {
  if (coiffure !== "arcenciel" && coiffure !== "etoilee") return;
  const cols = new Set([K.H, K.Hd, K.Hl]);
  if (coiffure === "arcenciel") repeindre(g, cols, 0, 28, (x, y, c) => { const a = ARC[Math.floor(y / 3) % 6]; return c === K.Hd ? teinte(a, -0.25) : a; });
  else repeindre(g, cols, 0, 28, (x, y) => (x * 7 + y * 13) % 11 === 0 ? "#ffe066" : (x * 3 + y * 5) % 17 === 0 ? "#ffffff" : undefined);
}
const rebond = pas => pas === 1 || pas === 3 ? -1 : pas === 4 ? 1 : 0;

function dessinerAvatar(av, palettes, opts) {
  const vue = (opts && opts.vue) || "face", pas = (opts && opts.pas) || 0;
  if (vue === "profil") return avatarProfil(av, palettes, pas, opts && opts.garde);
  const dos = vue === "dos";
  const g = new Grille(32, 40);
  const K = couleursAvatar(av, palettes);
  const { S, Sd, H, Hd, Hl, Y, T, Td, Tl, B, Bd, OR, BOTTE, METAL, METALd } = K;
  const haut = rebond(pas);
  // jambe qui avance : un pixel plus bas ; l'autre se lève
  const jg = pas === 0 ? 1 : pas === 2 ? -1 : 0, jd = -jg;
  // la main opposée à la jambe qui avance remonte (balancement des bras)
  const mg = pas === 2 ? -1 : 0, md = pas === 0 ? -1 : 0;
  const cape = av.cape && av.cape !== "aucune" ? COULEURS_CAPE[av.cape] || "#c0392b" : null;
  const forme = formeTenue(av.tenue), spe = TENUES_SPE[av.tenue];

  // ---- cape (derrière, vue de face)
  g.oy = haut;
  if (cape && !dos) {
    const Cd = teinte(cape, -0.3);
    g.r(9, 21, 14, 9, Cd); g.r(8, 30, 16, 7, Cd); g.r(8, 36, 16, 1, teinte(cape, -0.45));
    if (av.cape === "doree") g.r(8, 35, 16, 1, "#fff3a0");
    motifCape(g, cape, av.cape, 21 + haut, 36 + haut);
  }
  // ---- jambes et bottes (ne rebondissent pas)
  g.oy = 0;
  g.r(12, 29, 4, 7 + jg, B); g.r(15, 29, 1, 7 + jg, Bd); g.r(16, 29, 4, 7 + jd, Bd);
  g.r(11, 36 + jg, 5, 2, BOTTE); g.r(16, 36 + jd, 5, 2, teinte(BOTTE, -0.2));
  // ---- tenue
  g.oy = haut;
  const bras = (col, colD) => { g.r(8, 21, 3, 8, col); g.r(21, 21, 3, 8, colD); };
  switch (forme) {
    case "robe":
      g.r(11, 21, 10, 7, T); g.r(10, 28, 12, 4, T); g.r(9, 32, 14, 5, T);
      g.r(16, 21, 5, 16, Td); g.r(9, 36, 14, 1, OR); if (!dos) g.r(15, 21, 2, 2, Tl);
      g.r(7, 21, 4, 7, T); g.r(21, 21, 4, 7, Td); g.r(7, 27, 4, 1, OR); g.r(21, 27, 4, 1, OR);
      g.r(11, 27, 10, 1, teinte(T, -0.4));
      break;
    case "veste":
      g.r(11, 21, 10, 9, T); if (!dos) { g.r(14, 21, 4, 9, "#f5f6fa"); g.r(16, 21, 2, 9, "#dcdde1"); }
      g.r(11, 27, 10, 1, "#5d4037"); if (!dos) g.p(15, 27, OR); bras(T, Td);
      g.r(11, 30, 3, 2, T); g.r(18, 30, 3, 2, Td);
      break;
    case "armure":
      g.r(11, 21, 10, 9, METAL); g.r(16, 21, 5, 9, METALd); if (!dos) { g.r(14, 22, 4, 8, T); g.r(14, 22, 4, 1, Tl); }
      g.r(11, 27, 10, 1, "#5d4037"); g.r(7, 20, 4, 3, METAL); g.r(21, 20, 4, 3, METALd);
      bras(METAL, METALd); g.r(12, 30, 8, 2, T);
      break;
    case "manteau":
      g.r(11, 21, 10, 13, T); g.r(16, 21, 5, 13, Td); g.r(15, 22, 1, 12, teinte(T, -0.4));
      g.r(10, 20, 12, 2, Td); bras(T, Td); g.r(11, 27, 10, 1, "#3e2723"); if (!dos) g.p(15, 27, METAL);
      break;
    case "royale":
      g.r(11, 21, 10, 9, T); g.r(16, 21, 5, 9, Td); if (!dos) g.r(15, 21, 2, 9, OR);
      g.r(10, 20, 12, 2, "#ffffff"); g.p(12, 21, "#2d3436"); g.p(16, 20, "#2d3436"); g.p(19, 21, "#2d3436");
      bras(T, Td); g.r(8, 27, 3, 1, OR); g.r(21, 27, 3, 1, OR);
      g.r(11, 30, 10, 2, T); g.r(11, 31, 10, 1, OR);
      break;
    default: // tunique
      g.r(11, 21, 10, 9, T); g.r(16, 21, 5, 9, Td); if (!dos) g.r(15, 21, 2, 2, Tl);
      g.r(11, 27, 10, 1, "#5d4037"); if (!dos) g.r(15, 27, 2, 1, OR); bras(T, Td);
      g.r(11, 30, 10, 2, T); g.r(16, 30, 5, 2, Td);
  }
  if (spe) {
    motifTenue(g, K, spe.motif);
    if (spe.motif === "croix" && !dos) { g.r(13, 21, 6, 10, "#ecf0f1"); g.r(17, 21, 2, 10, "#c8d0d4"); g.r(15, 22, 2, 7, T); g.r(13, 24, 6, 2, T); }
    if (spe.motif === "croix" && dos) { g.r(13, 21, 6, 10, "#c8d0d4"); }
  }
  // ---- cape (vue de dos : elle couvre le dos)
  if (cape && dos) {
    const Cd = teinte(cape, -0.25);
    g.r(10, 20, 12, 16, cape); g.r(16, 20, 6, 16, Cd); [12, 15, 18].forEach(x => g.r(x, 24, 1, 12, teinte(cape, -0.4)));
    g.r(10, 36, 12, 1, teinte(cape, -0.45)); if (av.cape === "doree") g.r(10, 35, 12, 1, "#fff3a0");
    motifCape(g, cape, av.cape, 20 + haut, 36 + haut);
  }
  // ---- mains (balancement)
  const yMain = forme !== "robe" ? 29 : 28;
  g.r(8, yMain + mg, 3, 2, S); g.r(21, yMain + md, 3, 2, Sd);
  // ---- cou et tête
  g.r(14, 20, 4, 1, Sd);
  g.r(10, 9, 12, 11, S);
  g.efface(10, 9); g.efface(21, 9); g.efface(10, 19); g.efface(21, 19);
  g.r(20, 10, 1, 9, teinte(S, -0.08));
  g.p(9, 14, S); g.p(9, 15, Sd); g.p(22, 14, Sd); g.p(22, 15, Sd);
  let coiffure = av.coiffure;
  if (dos) {
    // l'arrière du crâne
    if (coiffure === "rase") { g.r(10, 8, 12, 9, Hd); g.r(11, 17, 10, 2, teinte(S, -0.1)); }
    else if (coiffure === "crete") { g.r(11, 9, 10, 9, teinte(S, -0.08)); }
    else if (coiffure === "flamme") { g.r(10, 8, 12, 10, "#ff4d00"); g.r(12, 10, 8, 6, "#ff9f1a"); }
    else if (coiffure === "afro") { g.r(7, 4, 18, 15, H); g.r(18, 4, 7, 15, Hd); g.r(10, 4, 5, 1, Hl); }
    else { g.r(10, 9, 12, 10, H); g.r(18, 9, 4, 10, Hd); g.r(12, 9, 4, 2, Hl); g.r(11, 18, 10, 1, Hd); }
    if (coiffure === "long" || coiffure === "arcenciel" || coiffure === "etoilee") { g.r(9, 10, 14, 13, H); g.r(17, 10, 6, 13, Hd); g.r(10, 22, 12, 1, Hd); }
    if (coiffure === "carre") { g.r(9, 10, 14, 8, H); g.r(17, 10, 6, 8, Hd); }
    if (coiffure === "queue" || coiffure === "tresse") {
      if (coiffure === "queue") { g.r(15, 18, 3, 9, H); g.r(16, 18, 2, 9, Hd); g.p(16, 27, Hd); }
      else { for (let y = 18; y < 28; y += 2) { g.r(15, y, 3, 1, H); g.r(16, y + 1, 2, 1, Hd); } g.p(16, 28, "#e74c3c"); }
      coiffure = "court";
    }
    if (av.chapeau === "capuche") { g.r(9, 6, 14, 15, Td); g.r(16, 6, 7, 15, teinte(Td, -0.2)); }
  } else {
    // yeux, bouche et accessoires du visage
    g.r(12, 13, 2, 2, Y); g.p(12, 13, "#ffffff");
    g.r(18, 13, 2, 2, Y); g.p(18, 13, "#ffffff");
    g.r(15, 17, 2, 1, "#8a3b3b");
    const a = av.accessoire;
    if (a === "taches") { const c = teinte(S, -0.3); g.p(11, 16, c); g.p(13, 16, c); g.p(12, 17, c); g.p(18, 16, c); g.p(20, 16, c); g.p(19, 17, c); }
    if (a === "joues") { g.r(11, 16, 2, 1, "#ff8fa3"); g.r(19, 16, 2, 1, "#ff8fa3"); }
    if (a === "barbe") { g.r(10, 16, 12, 4, H); g.r(11, 20, 10, 1, H); g.r(12, 21, 8, 1, Hd); g.r(14, 17, 4, 1, "#8a3b3b"); g.r(14, 16, 4, 1, S); }
    if (a === "cicatrice") { g.p(12, 11, "#a83232"); g.p(13, 12, "#a83232"); g.p(14, 15, "#a83232"); g.p(15, 16, "#a83232"); }
    if (a === "lunettes") {
      const L = "#2d3436";
      [11, 17].forEach(x => { g.r(x, 12, 4, 1, L); g.r(x, 15, 4, 1, L); g.r(x, 12, 1, 4, L); g.r(x + 3, 12, 1, 4, L); });
      g.r(15, 13, 2, 1, L);
    }
    if (a === "moustache") { g.r(13, 16, 6, 1, H); g.p(12, 17, H); g.p(19, 17, H); }
    if (a === "monocle") { g.r(17, 12, 4, 1, OR); g.r(17, 15, 4, 1, OR); g.r(17, 12, 1, 4, OR); g.r(20, 12, 1, 4, OR); g.p(20, 16, OR); g.p(21, 17, OR); }
    if (a === "cache_oeil") { g.r(11, 12, 4, 4, "#1e1e1e"); g.r(15, 11, 7, 1, "#1e1e1e"); g.r(10, 12, 1, 1, "#1e1e1e"); }
    if (a === "masque") { g.r(11, 12, 10, 4, "#6c3483"); g.r(11, 12, 10, 1, "#8e44ad"); g.r(12, 13, 2, 2, Y); g.r(18, 13, 2, 2, Y); g.r(21, 9, 1, 4, "#e84393"); }
    if (a === "peinture") { g.r(11, 15, 3, 1, "#c0392b"); g.r(18, 15, 3, 1, "#c0392b"); g.r(15, 11, 2, 1, "#2980b9"); g.r(11, 16, 2, 1, "#c0392b"); g.r(19, 16, 2, 1, "#c0392b"); }
    if (a === "yeux_etoiles") { g.r(12, 13, 2, 2, "#ffe066"); g.r(18, 13, 2, 2, "#ffe066"); g.p(13, 14, "#ffffff"); g.p(19, 14, "#ffffff"); g.p(11, 12, "#fff7c2"); g.p(20, 12, "#fff7c2"); }
    if (a === "masque_nuit") { g.r(10, 15, 12, 4, "#1e1e24"); g.r(10, 15, 12, 1, "#6c3483"); g.r(11, 11, 10, 1, "#1e1e24"); g.r(9, 11, 2, 2, "#1e1e24"); }
  }
  if (av.accessoire === "guirlande_lierre") { g.r(11, 20, 10, 1, "#2e7d32"); [11, 14, 17, 20].forEach(x => g.p(x, 21, "#55efc4")); if (!dos) { g.p(13, 21, "#ff8fa3"); g.p(18, 21, "#fff7c2"); } }
  if (av.accessoire === "collier") { g.r(12, 20, 8, 1, OR); if (!dos) { g.p(15, 21, "#e74c3c"); g.p(16, 21, "#e74c3c"); } }
  if (av.accessoire === "echarpe") { g.r(11, 19, 10, 2, "#e74c3c"); g.r(11, 19, 10, 1, "#ff6b5b"); g.r(dos ? 12 : 18, 21, 2, 5, "#c0392b"); }
  // ---- cheveux et chapeau
  if (!(dos && (coiffure === "rase" || coiffure === "afro"))) dessinerCoiffure(g, coiffure, H, Hd, Hl);
  cheveuxSpeciaux(g, K, av.coiffure);
  if (!(dos && av.chapeau === "capuche")) dessinerChapeau(g, av.chapeau, T, Td);
  // ---- bouclier (bras gauche du personnage) et arme (main droite) : de dos, ils changent de côté
  g.miroir = dos;
  if (av.accessoire === "bouclier" || av.accessoire === "ecu_champion") {
    const ecu = av.accessoire === "ecu_champion", BO = ecu ? "#8e1b1b" : "#8d6e63", BM = ecu ? "#f1c40f" : METAL, BE = ecu ? "#f1c40f" : T;
    g.oy = haut + (dos ? mg : md);
    if (dos) { g.r(22, 22, 6, 9, ecu ? "#5e0f0f" : "#6d4c41"); g.r(22, 22, 6, 1, BM); g.r(22, 30, 6, 1, BM); g.r(24, 24, 2, 5, "#4e342e"); }
    else { g.r(22, 22, 6, 9, BO); g.r(22, 22, 6, 1, BM); g.r(22, 30, 6, 1, BM);
      g.r(22, 22, 1, 9, BM); g.r(27, 22, 1, 9, BM); g.r(24, 25, 2, 3, BE); g.r(23, 26, 4, 1, BE);
      if (ecu) { g.r(23, 31, 4, 1, BO); g.r(24, 32, 2, 1, BM); g.p(24, 24, "#fff3a0"); } }
  }
  g.oy = haut + (dos ? md : mg);
  dessinerArme(g, av.arme, T);
  g.miroir = false; g.oy = 0;
  if (av.accessoire === "orbe_arcane") dessinerOrbe(g, 25, 6 + haut, pas);
  // ---- familier (à côté, sans rebond)
  dessinerFamilier(g, av.familier);
  g.contour(CONTOUR);
  dessinerAura(g, av.aura, pas);
  return g;
}

/* Profil tourné vers la droite : jambes en foulée, bras qui balancent.
   En marche, l'arme est portée dans le dos ; en garde (combat), elle est tenue devant. */
function avatarProfil(av, palettes, pas, garde) {
  const g = new Grille(32, 40);
  const K = couleursAvatar(av, palettes);
  const { S, Sd, H, Hd, Hl, Y, T, Td, B, Bd, OR, BOTTE, METAL, METALd } = K;
  const haut = rebond(pas);
  const cape = av.cape && av.cape !== "aucune" ? COULEURS_CAPE[av.cape] || "#c0392b" : null;
  // ---- poses des jambes
  const jambe = (pose, col, botte) => {
    if (pose === "avant") { g.r(15, 29, 3, 3, col); g.r(16, 32, 3, 3, col); g.r(17, 35, 3, 1, col); g.r(17, 36, 5, 2, botte); }
    else if (pose === "arriere") { g.r(13, 29, 3, 3, col); g.r(12, 32, 3, 3, col); g.r(11, 35, 3, 1, col); g.r(10, 36, 4, 2, botte); }
    else if (pose === "leve") { g.r(14, 29, 3, 4, col); g.r(15, 33, 3, 2, col); g.r(15, 35, 5, 2, botte); }
    else { g.r(14, 29, 3, 7, col); g.r(14, 36, 5, 2, botte); }
  };
  const P = [["arriere", "avant"], ["leve", "droit"], ["avant", "arriere"], ["droit", "leve"], ["droit", "droit"]][pas] || ["droit", "droit"];
  // bras : le bras proche recule quand la jambe proche avance
  const brasProche = garde ? "garde" : pas === 0 ? "arriere" : pas === 2 ? "avant" : "bas";
  const brasLoin = pas === 0 ? "avant" : pas === 2 ? "arriere" : "bas";
  const forme = formeTenue(av.tenue), spe = TENUES_SPE[av.tenue];
  const brasCol = forme === "armure" ? METAL : T;
  const MAINS = { bas: [15, 28], avant: [18, 27], arriere: [12, 27], garde: [21, 25] };
  const dessineBras = (pose, col, peau) => {
    if (pose === "garde") { g.r(16, 21, 3, 3, col); g.r(18, 23, 4, 3, col); }
    else if (pose === "avant") { g.r(16, 21, 3, 3, col); g.r(17, 24, 3, 3, col); }
    else if (pose === "arriere") { g.r(14, 21, 3, 3, col); g.r(13, 24, 3, 3, col); }
    else g.r(15, 21, 3, 7, col);
    const [hx, hy] = MAINS[pose]; g.r(hx, hy, 3, 2, peau);
  };

  // ---- arme portée dans le dos (marche)
  g.oy = haut;
  if (!garde) { const ta = new Grille(32, 40); dessinerArme(ta, av.arme, T); g.fusion(ta, 2, -2); }
  // ---- cape, derrière
  if (cape) {
    const Cd = teinte(cape, -0.3), flotte = pas === 1 || pas === 3 ? 1 : 0;
    g.r(9, 20, 4, 11, Cd); g.r(8 - flotte, 31, 5, 5, Cd); g.r(8 - flotte, 35, 5, 1, teinte(cape, -0.45));
    motifCape(g, cape, av.cape, 20 + haut, 35 + haut);
  }
  // ---- jambe éloignée, puis bras éloigné et bouclier
  g.oy = 0; g.ox = -1; jambe(P[0], Bd, teinte(BOTTE, -0.25)); g.ox = 0;
  g.oy = haut;
  dessineBras(brasLoin, teinte(brasCol, -0.35), Sd);
  if (av.accessoire === "bouclier") { g.r(9, 22, 4, 9, "#8d6e63"); g.r(9, 22, 1, 9, METAL); g.r(9, 22, 4, 1, METAL); g.r(9, 30, 4, 1, METAL); }
  if (av.accessoire === "ecu_champion") { g.r(9, 22, 4, 9, "#8e1b1b"); g.r(9, 22, 1, 9, "#f1c40f"); g.r(9, 22, 4, 1, "#f1c40f"); g.r(9, 30, 4, 1, "#f1c40f"); }
  // ---- jambe proche
  g.oy = 0; jambe(P[1], B, BOTTE);
  // ---- torse
  g.oy = haut;
  switch (forme) {
    case "robe": g.r(12, 21, 8, 7, T); g.r(11, 28, 10, 4, T); g.r(10, 32, 12, 5, T); g.r(10, 21, 3, 16, Td); g.r(10, 36, 12, 1, OR); g.r(12, 27, 8, 1, teinte(T, -0.4)); break;
    case "veste": g.r(12, 21, 8, 9, T); g.r(17, 21, 3, 9, "#f5f6fa"); g.r(12, 21, 2, 9, Td); g.r(12, 27, 8, 1, "#5d4037"); g.r(12, 30, 7, 2, T); break;
    case "armure": g.r(12, 21, 8, 9, METAL); g.r(12, 21, 2, 9, METALd); g.r(16, 22, 3, 7, T); g.r(13, 19, 5, 3, METAL); g.r(12, 27, 8, 1, "#5d4037"); g.r(12, 30, 8, 2, T); break;
    case "manteau": g.r(11, 21, 9, 13, T); g.r(11, 21, 2, 13, Td); g.r(12, 20, 7, 2, Td); g.r(11, 27, 9, 1, "#3e2723"); break;
    case "royale": g.r(12, 21, 8, 9, T); g.r(12, 21, 2, 9, Td); g.r(18, 21, 2, 9, OR); g.r(12, 20, 8, 2, "#ffffff"); g.r(12, 30, 8, 2, T); g.r(12, 31, 8, 1, OR); break;
    default: g.r(12, 21, 8, 9, T); g.r(12, 21, 2, 9, Td); g.r(12, 27, 8, 1, "#5d4037"); g.p(18, 27, OR); g.r(12, 30, 8, 2, T); g.r(12, 30, 2, 2, Td);
  }
  if (spe) {
    motifTenue(g, K, spe.motif);
    if (spe.motif === "croix") { g.r(15, 21, 4, 10, "#ecf0f1"); g.r(16, 22, 2, 6, T); g.r(15, 24, 4, 2, T); }
  }
  // ---- tête
  g.r(14, 20, 3, 1, Sd);
  g.r(10, 9, 12, 11, S); g.efface(10, 9); g.efface(21, 9); g.efface(10, 19); g.efface(21, 19);
  g.p(22, 15, S); g.r(10, 10, 1, 9, Sd);
  g.r(13, 14, 2, 2, Sd);
  g.r(18, 13, 2, 2, Y); g.p(19, 13, "#ffffff"); g.p(20, 17, "#8a3b3b");
  const a = av.accessoire;
  if (a === "taches") { const c = teinte(S, -0.3); g.p(17, 16, c); g.p(19, 16, c); g.p(18, 17, c); }
  if (a === "joues") g.r(18, 16, 2, 1, "#ff8fa3");
  if (a === "cicatrice") { g.p(19, 11, "#a83232"); g.p(20, 12, "#a83232"); }
  if (a === "barbe") { g.r(15, 16, 7, 4, H); g.r(16, 20, 5, 1, Hd); g.p(20, 17, "#8a3b3b"); }
  if (a === "moustache") g.r(18, 16, 4, 1, H);
  if (a === "cache_oeil") { g.r(17, 12, 4, 4, "#1e1e1e"); g.r(10, 11, 7, 1, "#1e1e1e"); }
  if (a === "masque") { g.r(16, 12, 6, 4, "#6c3483"); g.r(18, 13, 2, 2, Y); }
  if (a === "peinture") { g.r(17, 15, 3, 1, "#c0392b"); g.r(18, 16, 2, 1, "#c0392b"); }
  if (a === "yeux_etoiles") { g.r(18, 13, 2, 2, "#ffe066"); g.p(18, 14, "#ffffff"); g.p(21, 12, "#fff7c2"); }
  if (a === "collier") { g.r(13, 20, 6, 1, OR); g.p(17, 21, "#e74c3c"); }
  if (a === "masque_nuit") { g.r(15, 15, 8, 4, "#1e1e24"); g.r(15, 15, 8, 1, "#6c3483"); }
  if (a === "guirlande_lierre") { g.r(13, 20, 6, 1, "#2e7d32"); g.p(14, 21, "#55efc4"); g.p(17, 21, "#ff8fa3"); }
  // ---- cheveux : l'arrière du crâne, puis la coiffure sans ce qui cacherait le visage
  let coiffure = av.coiffure;
  if (coiffure === "rase") g.r(10, 8, 7, 4, Hd);
  else if (coiffure === "afro") { g.r(6, 4, 12, 14, H); g.r(6, 12, 4, 6, Hd); }
  else if (coiffure !== "crete" && coiffure !== "flamme") { g.r(10, 8, 6, 9, H); g.r(10, 13, 3, 4, Hd); }
  if (coiffure === "queue" || coiffure === "tresse") {
    if (coiffure === "queue") { g.r(7, 9, 3, 3, H); g.r(6, 12, 3, 10, H); g.r(6, 18, 2, 4, Hd); }
    else { for (let y = 11; y < 25; y += 2) { g.r(7, y, 3, 1, H); g.r(7, y + 1, 2, 1, Hd); } g.p(8, 25, "#e74c3c"); }
    coiffure = "court";
  }
  const visage = (x, y) => !(x >= 15 && y >= 11);
  const tc = new Grille(32, 40); dessinerCoiffure(tc, coiffure, H, Hd, Hl); g.fusion(tc, 0, 0, visage);
  const tch = new Grille(32, 40); dessinerChapeau(tch, av.chapeau, T, Td); g.fusion(tch, 0, 0, visage);
  cheveuxSpeciaux(g, K, av.coiffure);
  if (a === "monocle") { g.r(17, 12, 4, 1, OR); g.r(17, 15, 4, 1, OR); g.r(17, 12, 1, 4, OR); g.r(20, 12, 1, 4, OR); g.p(20, 16, OR); }
  if (a === "lunettes") { const L = "#2d3436"; g.r(17, 12, 4, 1, L); g.r(17, 15, 4, 1, L); g.r(17, 12, 1, 4, L); g.r(20, 12, 1, 4, L); g.r(13, 13, 4, 1, L); }
  if (a === "echarpe") { g.r(12, 19, 9, 2, "#e74c3c"); g.r(12, 19, 9, 1, "#ff6b5b"); g.r(10 - (pas === 1 || pas === 3 ? 1 : 0), 21, 2, 5, "#c0392b"); }
  // ---- en garde : l'arme dans la main proche, puis le bras par-dessus la poignée
  if (garde) { const ta = new Grille(32, 40); dessinerArme(ta, av.arme, T); g.fusion(ta, 18, -4); }
  dessineBras(brasProche, brasCol, S);
  // ---- familier : il suit, derrière
  g.oy = 0;
  const tf = new Grille(32, 40); dessinerFamilier(tf, av.familier); g.fusion(tf, -22, 0);
  if (a === "orbe_arcane") dessinerOrbe(g, 4, 6 + haut, pas);
  g.contour(CONTOUR);
  dessinerAura(g, av.aura, pas);
  return g;
}

function dessinerCoiffure(g, c, H, Hd, Hl) {
  const dessus = () => { g.r(10, 7, 12, 3, H); g.r(11, 6, 10, 1, H); g.r(12, 7, 5, 1, Hl); g.r(9, 9, 1, 4, H); g.r(22, 9, 1, 4, Hd); };
  switch (c) {
    case "rase": g.r(10, 8, 12, 2, Hd); g.r(11, 7, 10, 1, Hd); break;
    case "long": dessus(); g.r(10, 10, 12, 1, H); g.r(8, 9, 3, 14, H); g.r(21, 9, 3, 14, Hd); g.r(8, 22, 3, 1, Hd); break;
    case "meche": dessus(); g.r(10, 10, 7, 1, H); g.r(10, 11, 4, 1, H); g.r(10, 12, 2, 1, H); g.r(19, 10, 3, 1, Hd); break;
    case "queue": dessus(); g.r(10, 10, 12, 1, H); g.r(22, 9, 2, 2, Hd); g.r(23, 11, 2, 9, H); g.r(23, 19, 2, 1, Hd); break;
    case "couettes": dessus(); g.r(10, 10, 12, 1, H); g.r(5, 10, 4, 6, H); g.r(23, 10, 4, 6, Hd); g.r(6, 16, 2, 2, Hd); g.r(24, 16, 2, 2, Hd); break;
    case "tresse": dessus(); g.r(10, 10, 12, 1, H);
      for (let y = 11; y < 27; y += 2) { g.r(21, y, 3, 1, H); g.r(22, y + 1, 2, 1, Hd); }
      g.p(22, 27, "#e74c3c"); break;
    case "boucles":
      g.r(8, 5, 16, 6, H); for (let x = 8; x < 24; x += 3) { g.p(x, 4, H); g.p(x + 1, 4, Hl); }
      g.r(7, 9, 3, 9, H); g.r(22, 9, 3, 9, Hd); g.r(10, 10, 12, 1, H); g.r(11, 6, 4, 1, Hl); break;
    case "herisse": dessus(); g.r(10, 10, 12, 1, H);
      [[10, 4], [13, 3], [16, 3], [19, 4]].forEach(([x, y]) => { g.r(x, y + 2, 3, 2, H); g.p(x + 1, y, H); g.r(x, y + 1, 3, 1, H); g.p(x + 1, y + 1, Hl); });
      g.p(9, 7, H); g.p(22, 7, Hd); break;
    case "chignon": dessus(); g.r(10, 10, 12, 1, H); g.r(13, 2, 6, 4, H); g.r(14, 2, 2, 1, Hl); break;
    case "crete": g.r(10, 9, 12, 1, Hd); g.r(14, 1, 4, 9, H); g.r(15, 1, 1, 8, Hl); break;
    case "flamme": {
      const F1 = "#ff4d00", F2 = "#ff9f1a", F3 = "#ffe066";
      g.r(10, 7, 12, 4, F1); g.r(9, 9, 1, 4, F1); g.r(22, 9, 1, 4, F1);
      [[10, 2], [13, 0], [16, 1], [19, 3]].forEach(([x, y]) => { g.r(x, y, 3, 7 - y, F1); g.r(x + 1, y + 1, 1, 6 - y, F2); });
      g.r(12, 7, 8, 2, F2); g.r(14, 7, 4, 1, F3); break;
    }
    case "afro":
      g.r(7, 3, 18, 8, H); g.r(6, 5, 20, 5, H); g.r(6, 9, 3, 8, H); g.r(23, 9, 3, 8, Hd); g.r(18, 3, 7, 8, Hd);
      g.r(10, 10, 12, 1, H); g.r(9, 3, 6, 1, Hl); g.r(8, 4, 2, 2, Hl); break;
    case "carre": dessus(); g.r(10, 10, 12, 2, H); g.r(8, 9, 3, 9, H); g.r(21, 9, 3, 9, Hd); g.r(8, 17, 3, 1, Hd); g.r(21, 17, 3, 1, teinte(Hd, -0.2)); break;
    case "givre": dessinerCoiffure(g, "herisse", H, Hd, "#ffffff"); g.p(13, 3, "#ffffff"); g.p(19, 4, "#ffffff"); break;
    case "arcenciel": case "etoilee": dessinerCoiffure(g, "long", H, Hd, Hl); break;
    default: dessus(); g.r(10, 10, 12, 1, H); g.p(13, 11, H); g.p(18, 11, Hd);
  }
}

function dessinerChapeau(g, c, T, Td) {
  const OR = "#f1c40f", M = "#b2bec3", Md = "#636e72";
  switch (c) {
    case "bandeau": g.r(10, 10, 12, 2, T); g.r(22, 10, 2, 1, T); g.r(23, 11, 2, 3, Td); break;
    case "capuche": g.r(9, 6, 14, 4, Td); g.r(10, 5, 12, 1, Td); g.r(8, 9, 2, 12, Td); g.r(22, 9, 2, 12, teinte(Td, -0.2)); g.r(10, 9, 12, 1, teinte(Td, -0.25)); break;
    case "casque": g.r(9, 5, 14, 6, M); g.r(16, 5, 7, 6, Md); g.r(10, 4, 12, 1, M); g.r(15, 10, 2, 4, Md); g.r(9, 10, 14, 1, Md); break;
    case "sorcier":
      g.r(6, 9, 20, 2, Td); g.r(10, 7, 12, 2, T); g.r(11, 5, 10, 2, T); g.r(12, 3, 8, 2, T); g.r(14, 1, 5, 2, T); g.r(17, 0, 4, 1, T); g.r(20, 0, 2, 2, Td);
      g.r(10, 8, 12, 1, OR); break;
    case "plume": g.r(7, 8, 18, 2, "#5d4037"); g.r(10, 4, 12, 4, "#6d4c41"); g.r(10, 7, 12, 1, T); g.r(21, 0, 2, 7, "#e74c3c"); g.r(22, 0, 1, 5, "#ff7675"); break;
    case "cornes": g.r(9, 5, 14, 6, M); g.r(16, 5, 7, 6, Md); g.r(9, 10, 14, 1, Md); g.r(15, 10, 2, 4, Md);
      g.r(6, 6, 3, 2, "#f5f6fa"); g.r(5, 3, 2, 3, "#f5f6fa"); g.r(23, 6, 3, 2, "#dfe6e9"); g.r(25, 3, 2, 3, "#dfe6e9"); break;
    case "couronne": g.r(10, 6, 12, 3, OR); g.p(10, 5, OR); g.p(13, 4, OR); g.p(13, 5, OR); g.p(16, 4, OR); g.p(16, 5, OR); g.p(19, 4, OR); g.p(19, 5, OR); g.p(21, 5, OR);
      g.p(13, 7, "#e74c3c"); g.p(16, 7, "#3498db"); g.p(19, 7, "#2ecc71"); break;
    case "beret": g.r(9, 6, 13, 3, T); g.r(10, 5, 10, 1, T); g.r(8, 7, 2, 1, T); g.p(15, 4, Td); g.r(9, 8, 13, 1, Td); break;
    case "bonnet": g.r(10, 4, 12, 5, T); g.r(11, 3, 10, 1, T); g.r(16, 4, 6, 5, Td); g.r(9, 8, 14, 2, "#ecf0f1"); g.r(14, 0, 4, 3, "#ecf0f1"); break;
    case "paille": g.r(5, 8, 22, 2, "#e1c16e"); g.r(10, 4, 12, 4, "#d4a845"); g.r(10, 3, 12, 1, "#e1c16e"); g.r(10, 7, 12, 1, "#c0392b"); g.r(5, 9, 22, 1, "#b8963e"); break;
    case "hautforme": g.r(7, 8, 18, 2, "#1e1e24"); g.r(10, 0, 12, 8, "#2d2d36"); g.r(17, 0, 5, 8, "#1e1e24"); g.r(10, 6, 12, 1, T); g.r(11, 1, 2, 4, "#4b4b5a"); break;
    case "tricorne": g.r(6, 6, 20, 3, "#2d2d36"); g.r(9, 3, 14, 3, "#2d2d36"); g.r(5, 4, 3, 3, "#2d2d36"); g.r(24, 4, 3, 3, "#2d2d36");
      g.r(6, 8, 20, 1, OR); g.r(15, 4, 2, 2, "#ecf0f1"); g.p(15, 6, "#ecf0f1"); g.p(16, 6, "#ecf0f1"); break;
    case "diademe": g.r(10, 8, 12, 1, "#dfe6e9"); g.r(14, 7, 4, 1, "#dfe6e9"); g.r(15, 5, 2, 2, "#e84393"); g.p(12, 7, "#74b9ff"); g.p(19, 7, "#74b9ff"); break;
    case "aile": g.r(9, 5, 14, 6, M); g.r(16, 5, 7, 6, Md); g.r(10, 4, 12, 1, M); g.r(9, 10, 14, 1, Md);
      g.r(5, 5, 4, 2, "#ffffff"); g.r(4, 3, 3, 2, "#ffffff"); g.r(3, 1, 2, 2, "#ffffff"); g.r(6, 7, 3, 1, "#dfe6e9");
      g.r(23, 5, 4, 2, "#ffffff"); g.r(25, 3, 3, 2, "#ffffff"); g.r(27, 1, 2, 2, "#ffffff"); g.r(23, 7, 3, 1, "#dfe6e9"); break;
    case "demon": g.r(9, 6, 3, 3, "#8e1b1b"); g.r(8, 3, 2, 3, "#b33939"); g.p(7, 2, "#2d3436"); g.p(8, 2, "#2d3436");
      g.r(20, 6, 3, 3, "#8e1b1b"); g.r(22, 3, 2, 3, "#b33939"); g.p(23, 2, "#2d3436"); g.p(24, 2, "#2d3436"); break;
    case "couronne_givre": g.r(10, 6, 12, 3, "#bfefff"); g.r(10, 3, 1, 3, "#ffffff"); g.r(13, 1, 2, 5, "#e0f7ff"); g.r(15, 0, 2, 6, "#ffffff");
      g.r(17, 1, 2, 5, "#e0f7ff"); g.r(21, 3, 1, 3, "#ffffff"); g.p(16, 7, "#2e86de"); g.p(12, 7, "#74b9ff"); g.p(19, 7, "#74b9ff"); break;
    case "heaume_champion": { const G = "#f1c40f", Gd = "#b7950b";
      g.r(9, 5, 14, 6, G); g.r(16, 5, 7, 6, Gd); g.r(10, 4, 12, 1, G); g.r(15, 10, 2, 4, Gd); g.r(9, 10, 14, 1, Gd);
      g.r(15, 0, 2, 4, "#c0392b"); g.r(17, 1, 2, 3, "#8e1b1b"); g.p(12, 7, "#fff3a0"); break; }
    case "chapeau_archimage": { const P = "#2c1e6e", Pd = "#1b1f4b";
      g.r(5, 9, 22, 2, Pd); g.r(10, 7, 12, 2, P); g.r(11, 5, 10, 2, P); g.r(12, 3, 8, 2, P); g.r(13, 1, 6, 2, P); g.r(16, 0, 5, 1, P); g.r(21, 0, 2, 3, Pd);
      g.r(10, 8, 12, 1, "#ffe066"); g.p(14, 4, "#ffe066"); g.p(17, 2, "#ffffff"); g.p(13, 6, "#a29bfe"); g.p(19, 5, "#a29bfe"); g.p(22, 3, "#ffe066"); break; }
    case "capuche_maitre": { const N = "#1e1e24";
      g.r(9, 6, 14, 4, N); g.r(10, 5, 12, 1, N); g.r(11, 4, 8, 1, N); g.r(8, 9, 2, 12, N); g.r(22, 9, 2, 12, "#14141a");
      g.r(10, 9, 12, 1, "#6c3483"); g.r(8, 20, 2, 1, "#6c3483"); g.r(22, 20, 2, 1, "#6c3483"); break; }
    case "couronne_bois": { const W = "#6d4c41", L = "#2ecc71";
      g.r(10, 7, 12, 2, W); g.r(9, 3, 1, 4, W); g.r(8, 2, 1, 2, W); g.r(10, 4, 1, 1, W); g.r(22, 3, 1, 4, W); g.r(23, 2, 1, 2, W); g.r(21, 4, 1, 1, W);
      g.r(15, 4, 2, 3, W); g.p(11, 6, L); g.p(13, 6, "#55efc4"); g.p(18, 6, L); g.p(20, 6, "#55efc4"); g.p(15, 3, L); g.p(16, 3, "#ff8fa3"); g.p(7, 1, L); g.p(24, 1, L); break; }
    case "aureole": g.r(11, 1, 10, 1, "#ffe066"); g.r(11, 3, 10, 1, "#f1c40f"); g.p(10, 2, "#ffe066"); g.p(21, 2, "#ffe066"); g.r(12, 2, 8, 1, "#fff7c2"); break;
  }
}

function dessinerArme(g, a, T) {
  const M = "#dfe6e9", Md = "#95a5a6", BOIS = "#8d6e63", BOISd = "#5d4037", OR = "#f1c40f";
  switch (a) {
    case "baton": g.r(5, 13, 1, 24, BOIS); g.r(6, 13, 1, 24, BOISd); g.r(4, 10, 4, 3, T); g.p(5, 10, teinte(T, 0.5)); break;
    case "dague": g.r(5, 23, 2, 6, M); g.p(6, 23, Md); g.p(5, 22, M); g.r(3, 29, 6, 1, OR); g.r(5, 30, 2, 2, BOISd); break;
    case "arc": for (let y = 17; y <= 37; y++) { const x = 3 + Math.round(Math.abs(y - 27) / 4); g.p(x, y, BOIS); } g.r(6, 17, 1, 21, "#ecf0f1"); break;
    case "marteau": g.r(5, 18, 2, 18, BOIS); g.r(2, 14, 8, 5, Md); g.r(2, 14, 8, 1, M); g.r(2, 18, 8, 1, teinte(Md, -0.3)); break;
    case "plume_geante": g.r(4, 12, 3, 14, "#ffffff"); g.r(3, 14, 1, 10, "#f5f6fa"); g.r(7, 13, 1, 10, "#dfe6e9"); g.r(5, 12, 1, 18, "#b2bec3"); g.r(5, 30, 1, 3, "#2d3436"); g.p(5, 33, "#2d3436"); break;
    case "epee_feu": g.r(5, 15, 2, 14, "#ff9f1a"); g.r(5, 15, 1, 14, "#ffe066"); g.p(5, 14, "#ffe066"); g.r(4, 17, 1, 10, "#ff4d00"); g.r(7, 18, 1, 9, "#ff4d00");
      g.r(3, 29, 6, 1, OR); g.r(5, 30, 2, 2, BOISd); g.p(5, 32, OR); break;
    case "baton_etoile": g.r(5, 14, 1, 23, "#6c5ce7"); g.r(6, 14, 1, 23, "#4834d4");
      g.r(3, 10, 5, 3, "#ffe066"); g.r(4, 8, 3, 7, "#ffe066"); g.p(5, 7, "#ffe066"); g.p(5, 15, "#ffe066"); g.p(2, 11, "#ffe066"); g.p(8, 11, "#ffe066"); g.p(5, 11, "#ffffff"); break;
    case "lance": g.r(5, 8, 1, 29, BOIS); g.r(6, 8, 1, 29, BOISd); g.r(4, 5, 3, 3, M); g.p(5, 4, M); g.p(5, 3, Md); g.r(4, 8, 3, 1, "#c0392b"); break;
    case "hache": g.r(5, 14, 2, 22, BOIS); g.r(6, 14, 1, 22, BOISd); g.r(1, 14, 4, 7, Md); g.r(1, 14, 4, 1, M); g.r(0, 15, 1, 5, M); g.r(7, 15, 2, 4, Md); break;
    case "baguette": g.r(5, 20, 1, 12, "#5d4037"); g.r(6, 20, 1, 12, "#3e2723"); g.p(5, 19, "#ffffff"); g.p(4, 18, "#ffe066"); g.p(7, 18, "#ffe066"); g.p(5, 17, "#ffe066"); g.p(6, 19, "#ffe066"); g.p(3, 16, "#fff7c2"); break;
    case "rapiere": g.r(5, 12, 1, 17, M); g.r(6, 12, 1, 17, Md); g.p(5, 11, M); g.r(3, 29, 5, 1, OR); g.r(3, 29, 1, 3, OR); g.r(7, 29, 1, 3, OR); g.r(5, 30, 2, 2, BOISd); g.p(5, 32, OR); break;
    case "trident": { const D = "#d4a845"; g.r(5, 12, 2, 25, D); g.r(6, 12, 1, 25, "#a67c1e"); g.r(2, 8, 8, 1, D); g.r(2, 4, 1, 4, D); g.r(5, 3, 2, 5, D); g.r(9, 4, 1, 4, D);
      g.p(2, 3, "#fff3a0"); g.p(9, 3, "#fff3a0"); g.p(5, 2, "#fff3a0"); break; }
    case "epee_glace": g.r(4, 13, 3, 16, "#bfefff"); g.r(6, 13, 1, 16, "#74b9ff"); g.p(5, 12, "#ffffff"); g.r(5, 14, 1, 12, "#ffffff");
      g.r(2, 29, 7, 1, "#74b9ff"); g.r(5, 30, 2, 2, "#2d3436"); g.p(5, 32, "#74b9ff"); g.p(3, 18, "#ffffff"); g.p(8, 22, "#ffffff"); break;
    case "plume_or": g.r(4, 12, 3, 14, "#ffe066"); g.r(3, 14, 1, 10, "#f1c40f"); g.r(7, 13, 1, 10, "#d4a845"); g.r(5, 12, 1, 18, "#b7950b"); g.r(5, 30, 1, 3, "#2d3436"); g.p(5, 33, "#2d3436"); g.p(2, 11, "#fff7c2"); break;
    case "faux_lune": g.r(5, 10, 1, 27, "#4834d4"); g.r(6, 10, 1, 27, "#30336b"); g.r(0, 8, 6, 2, "#dfe6e9"); g.r(0, 10, 2, 3, "#dfe6e9"); g.r(0, 13, 1, 2, "#b2bec3");
      g.r(1, 8, 5, 1, "#ffffff"); g.p(5, 7, "#ffe066"); g.p(7, 9, "#fff7c2"); break;
    case "grimoire": g.r(2, 22, 7, 8, "#6c1b1b"); g.r(3, 23, 5, 6, "#8e2b2b"); g.r(4, 24, 3, 4, "#d4a845"); g.r(8, 22, 1, 8, "#d4a845");
      g.p(5, 25, "#ffffff"); g.p(5, 26, "#1a1424"); g.p(1, 20, "#ffe066"); g.p(9, 19, "#ffe066"); g.p(0, 26, "#fff7c2"); break;
    case "lame_champion": g.r(4, 10, 3, 19, M); g.r(6, 10, 1, 19, Md); g.p(5, 9, M); g.r(5, 12, 1, 14, "#ffffff");
      g.r(1, 29, 9, 1, OR); g.r(1, 28, 1, 2, OR); g.r(9, 28, 1, 2, OR); g.p(5, 29, "#c0392b"); g.r(5, 30, 2, 3, "#8e1b1b"); g.r(4, 33, 3, 1, OR); break;
    case "baton_archimage": g.r(5, 14, 1, 23, "#2c1e6e"); g.r(6, 14, 1, 23, "#1b1f4b"); g.r(4, 20, 4, 1, OR); g.r(4, 28, 4, 1, OR);
      g.r(4, 12, 4, 2, OR); g.r(3, 7, 6, 5, "#a29bfe"); g.r(4, 6, 4, 7, "#a29bfe"); g.r(4, 8, 2, 2, "#ffffff"); g.p(7, 11, "#6c5ce7"); g.p(1, 5, "#fff7c2"); g.p(9, 6, "#74b9ff"); break;
    case "dagues_jumelles": { const L = "#b2bec3", V = "#6c5ce7";
      g.r(5, 22, 2, 7, L); g.p(6, 22, V); g.p(5, 21, L); g.r(3, 29, 6, 1, "#2d2d36"); g.r(5, 30, 2, 2, "#4b2a63");
      g.r(1, 25, 2, 6, L); g.p(2, 25, V); g.p(1, 24, L); g.r(0, 31, 4, 1, "#2d2d36"); g.r(1, 32, 2, 2, "#4b2a63"); break; }
    case "baton_seve": { const W = "#6d4c41", Wd = "#4e342e";
      for (let y = 12; y < 37; y++) { g.p(5 + ((y >> 2) % 2), y, W); g.p(6 - ((y >> 2) % 2), y, Wd); }
      g.r(3, 8, 5, 4, "#55efc4"); g.r(4, 7, 3, 6, "#55efc4"); g.p(4, 9, "#ffffff"); g.p(2, 12, "#2ecc71"); g.p(8, 13, "#2ecc71"); g.p(3, 18, "#2ecc71"); g.p(8, 24, "#8bc34a"); g.p(2, 6, "#d4ff6b"); break; }
    default: g.r(5, 16, 2, 13, M); g.r(6, 16, 1, 13, Md); g.p(5, 15, M); g.r(3, 29, 6, 1, OR); g.r(5, 30, 2, 2, BOISd); g.p(5, 32, OR);
  }
}

/* Orbe arcanique (accessoire du mage, niveau 90) : flotte près de la tête. */
function dessinerOrbe(g, x, y, pas) {
  const dy = pas === 1 || pas === 3 ? -1 : 0;
  g.r(x, y + dy + 1, 4, 2, "#6c5ce7"); g.r(x + 1, y + dy, 2, 4, "#6c5ce7"); g.p(x + 1, y + dy + 1, "#ffffff"); g.p(x + 2, y + dy + 1, "#a29bfe");
  g.p(x - 1, y + dy + 4, "#74b9ff"); g.p(x + 4, y + dy - 1, "#fff7c2");
}

/* Lignées de familiers de classe (niveaux 10, 40, 70, 100) : loup (guerrier), chouette (mage), félin (voleur), cerf (druide).
   s = stade 0 à 3 ; K = couleurs du stade. Tournés vers la droite, comme les autres familiers. */
function famLoup(g, s, K) {
  const { C, Cd, Cl, E } = K;
  if (s === 0) {
    g.r(25, 34, 5, 3, C); g.r(28, 31, 4, 3, C); g.p(28, 30, C); g.p(30, 30, C); g.p(30, 32, E); g.p(31, 33, CONTOUR);
    g.r(26, 36, 3, 1, Cl); g.r(23, 33, 2, 1, C); g.p(25, 37, Cd); g.p(28, 37, Cd); return;
  }
  const big = s >= 3 ? 1 : 0;
  g.r(23 - big * 2, 32 - big, 7 + big * 2, 4 + big, C); g.r(24 - big * 2, 35, 5 + big, 1, Cl);
  g.r(28, 29 - big, 4, 4, C); g.r(31, 31 - big, 1, 2, Cl); g.p(31, 31 - big, CONTOUR);
  g.r(28, 27 - big, 1, 2, C); g.r(30, 27 - big, 1, 2, Cd); g.p(30, 30 - big, E);
  g.r(20 - big * 2, 30 - big, 3, 2, C); g.p(20 - big * 2, 29 - big, Cl);
  [23, 25, 28, 29].forEach(x => g.r(x - (x < 27 ? big * 2 : 0), 36, 1, 3, Cd));
  if (s >= 2) { g.r(24, 32, 4, 1, K.M); g.r(28, 33 - big, 3, 1, K.M); }
  if (s >= 3) { g.p(22, 28, E); g.p(18, 33, E); g.p(31, 25, "#ffffff"); g.p(25, 29, "#74b9ff"); }
}
function famChouette(g, s, K) {
  const { C, Cd, Cl, E, F } = K;
  if (s === 0) {
    g.r(26, 33, 5, 5, C); g.r(30, 33, 1, 5, Cd); g.r(27, 34, 3, 2, F); g.p(27, 34, E); g.p(29, 34, E); g.p(28, 36, "#ff9f1a");
    g.p(26, 32, C); g.p(30, 32, C); g.p(27, 38, "#ff9f1a"); g.p(29, 38, "#ff9f1a"); return;
  }
  const x0 = s >= 2 ? 24 : 25, w = s >= 2 ? 7 : 6, y0 = s >= 2 ? 30 : 31;
  g.r(x0, y0, w, 38 - y0, C); g.r(x0 + w - 2, y0 + 2, 2, 36 - y0, Cd); g.r(x0 + 1, y0 + 4, w - 2, 34 - y0 - 4 + 4, Cl);
  g.r(x0 + 1, y0 + 1, w - 2, 3, F); g.r(x0 + 1, y0 + 1, 2, 2, E); g.r(x0 + w - 3, y0 + 1, 2, 2, E);
  g.p(x0 + 2, y0 + 2, CONTOUR); g.p(x0 + w - 2, y0 + 2, CONTOUR); g.p(x0 + (w >> 1), y0 + 3, "#ff9f1a");
  g.p(x0, y0 - 1, C); g.p(x0 + w - 1, y0 - 1, C);
  if (s >= 2) { g.r(x0, y0 - 2, 1, 2, Cd); g.r(x0 + w - 1, y0 - 2, 1, 2, Cd); }
  g.r(x0 + 1, 38, 1, 1, "#ff9f1a"); g.r(x0 + w - 2, 38, 1, 1, "#ff9f1a");
  if (K.R) { g.p(x0 + 2, y0 + 5, K.R); g.p(x0 + 4, y0 + 6, K.R); g.p(x0 + 3, y0 + 7, K.R); }
  if (s >= 3) { g.r(x0 - 2, y0 + 1, 2, 4, Cd); g.r(x0 + w, y0 + 1, 1, 4, Cd); g.r(x0 + 1, y0 - 3, w - 2, 1, "#ffe066");
    g.p(x0 - 3, y0 - 1, "#ffffff"); g.p(x0 + w + 1, y0 + 6, "#ffe066"); g.p(x0 - 2, y0 + 7, "#fff7c2"); }
}
function famFelin(g, s, K) {
  const { C, Cd, Cl, E } = K;
  if (s <= 1) {
    const k = s === 0 ? 2 : 0;
    g.r(25, 34 + k / 2, 5, 4 - k / 2, C); g.r(25, 30 + k, 5, 4, C); g.p(25, 29 + k, C); g.p(29, 29 + k, C);
    g.p(26, 31 + k, E); g.p(28, 31 + k, E); g.p(27, 32 + k, Cl); g.r(30, 35, 2, 1, C); g.r(31, 32 + k, 1, 3, C);
    if (s === 1) { g.p(32, 31, Cl); g.p(24, 36, Cl); g.p(23, 33, Cl); }
    return;
  }
  const sp = s >= 3;
  g.r(21, 33, 8, 4, C); g.r(22, 36, 6, 1, Cd); g.r(27, 30, 5, 4, C); g.p(27, 29, C); g.p(30, 29, C);
  g.p(29, 31, E); g.p(31, 31, E); g.r(30, 33, 2, 1, Cd);
  g.r(18, 31, 3, 1, C); g.r(18, 32, 1, 3, C); [21, 23, 26, 28].forEach(x => g.r(x, 37, 1, 2, Cd));
  if (sp) { repeindre(g, new Set([C, Cd]), 29, 38, (x, y) => (x + y) % 3 === 0 ? Cl : undefined); g.p(25, 27, "#74b9ff"); g.p(19, 29, "#ffffff"); g.p(31, 27, "#74b9ff"); }
}
function famCerf(g, s, K) {
  const { C, Cd, Cl, E, A } = K;
  if (s === 0) {
    g.r(25, 33, 5, 3, C); g.r(29, 30, 3, 3, C); g.p(28, 30, C); g.p(30, 31, E); g.p(31, 32, CONTOUR);
    g.p(26, 33, "#ffffff"); g.p(28, 34, "#ffffff"); g.r(25, 36, 1, 3, Cd); g.r(29, 36, 1, 3, Cd); g.p(24, 33, Cl); return;
  }
  g.r(22, 32, 8, 4, C); g.r(23, 35, 6, 1, Cl); g.r(28, 28, 3, 5, C); g.r(30, 29, 2, 2, C); g.p(31, 30, CONTOUR); g.p(29, 29, E);
  g.p(27, 28, Cd); [22, 24, 27, 29].forEach(x => g.r(x, 36, 1, 3, Cd)); g.p(21, 32, Cl);
  // bois : plus grands à chaque stade
  const h = s === 1 ? 2 : s === 2 ? 4 : 5;
  g.r(28, 28 - h, 1, h, A); g.r(30, 28 - h, 1, h, A);
  if (s >= 2) { g.p(27, 25, A); g.p(31, 25, A); g.p(26, 24, A); g.p(32, 24, A); }
  if (s >= 3) { g.p(27, 22, A); g.p(31, 22, A); g.p(28, 22, "#2ecc71"); g.p(30, 23, "#2ecc71"); g.p(25, 27, "#d4ff6b"); g.p(20, 30, "#d4ff6b"); g.p(23, 31, "#55efc4"); }
}
const FAMILIERS_CLASSE = {
  louveteau: [famLoup, 0, { C: "#95a5a6", Cd: "#636e72", Cl: "#dfe6e9", E: "#1a1424" }],
  loup: [famLoup, 1, { C: "#7f8c8d", Cd: "#4b5559", Cl: "#dfe6e9", E: "#ffe066" }],
  loup_acier: [famLoup, 2, { C: "#a4b0be", Cd: "#57606f", Cl: "#f1f2f6", E: "#00e5ff", M: "#dfe6e9" }],
  fenrir: [famLoup, 3, { C: "#2c3e50", Cd: "#1b2631", Cl: "#5d6d7e", E: "#00e5ff", M: "#ecf0f1" }],
  chouette: [famChouette, 0, { C: "#d7ccc8", Cd: "#a1887f", Cl: "#efebe9", E: "#1a1424", F: "#ffffff" }],
  chouette_arcane: [famChouette, 1, { C: "#6c5ce7", Cd: "#4834d4", Cl: "#a29bfe", E: "#ffe066", F: "#d6d0ff", R: "#ffe066" }],
  grand_duc: [famChouette, 2, { C: "#8d6e63", Cd: "#5d4037", Cl: "#bcaaa4", E: "#ff9f1a", F: "#d7ccc8", R: "#f1c40f" }],
  chouette_celeste: [famChouette, 3, { C: "#1b1f4b", Cd: "#0f1230", Cl: "#3742fa", E: "#ffffff", F: "#74b9ff", R: "#ffe066" }],
  chaton_ombre: [famFelin, 0, { C: "#4b4b5a", Cd: "#2d2d36", Cl: "#8e8ea0", E: "#a29bfe" }],
  chat_ombre: [famFelin, 1, { C: "#1e1e24", Cd: "#111116", Cl: "#6c3483", E: "#a29bfe" }],
  panthere: [famFelin, 2, { C: "#1e1e24", Cd: "#111116", Cl: "#3d3d4a", E: "#ffe066" }],
  panthere_spectrale: [famFelin, 3, { C: "#6c3483", Cd: "#4b2a63", Cl: "#a29bfe", E: "#00e5ff" }],
  faon: [famCerf, 0, { C: "#c68652", Cd: "#8d5a34", Cl: "#e0a878", E: "#1a1424" }],
  cerf: [famCerf, 1, { C: "#8d5a34", Cd: "#5c3920", Cl: "#c68652", E: "#1a1424", A: "#d7ccc8" }],
  grand_cerf: [famCerf, 2, { C: "#7a4a2a", Cd: "#4e2e14", Cl: "#b07a4e", E: "#1a1424", A: "#efebe9" }],
  cerf_ancestral: [famCerf, 3, { C: "#f5f6fa", Cd: "#b2bec3", Cl: "#ffffff", E: "#00b894", A: "#55efc4" }],
};

function dessinerFamilier(g, f) {
  const fc = FAMILIERS_CLASSE[f];
  if (fc) { fc[0](g, fc[1], fc[2]); return; }
  switch (f) {
    case "slime": g.r(25, 34, 6, 4, "#55efc4"); g.r(26, 33, 4, 1, "#55efc4"); g.r(26, 34, 2, 1, "#c7fff0"); g.p(26, 35, "#1a1424"); g.p(29, 35, "#1a1424"); break;
    case "hibou": g.r(25, 31, 6, 7, "#8d6e63"); g.r(26, 34, 4, 4, "#d7ccc8"); g.r(25, 30, 1, 1, "#8d6e63"); g.r(30, 30, 1, 1, "#8d6e63");
      g.r(26, 32, 2, 2, "#ffffff"); g.r(28, 32, 2, 2, "#ffffff"); g.p(27, 33, "#1a1424"); g.p(28, 33, "#1a1424"); g.p(27, 34, "#ff9f1a"); g.r(24, 38, 8, 1, "#5d4037"); break;
    case "chat": g.r(25, 34, 5, 4, "#2d3436"); g.r(25, 30, 5, 4, "#2d3436"); g.p(25, 29, "#2d3436"); g.p(29, 29, "#2d3436");
      g.p(26, 31, "#ffe066"); g.p(28, 31, "#ffe066"); g.r(30, 35, 2, 1, "#2d3436"); g.r(31, 32, 1, 3, "#2d3436"); break;
    case "lapin": g.r(25, 34, 6, 4, "#dfe6f9"); g.r(28, 31, 4, 4, "#dfe6f9"); g.r(28, 27, 1, 4, "#dfe6f9"); g.r(30, 27, 1, 4, "#c8d0f0");
      g.p(28, 28, "#ff8fa3"); g.p(30, 28, "#ff8fa3"); g.p(29, 32, "#4834d4"); g.p(31, 33, "#ff8fa3"); g.r(24, 35, 1, 2, "#ffffff");
      g.r(26, 35, 3, 1, "#b8c2f0"); g.r(26, 38, 2, 1, "#c8d0f0"); g.r(29, 38, 2, 1, "#c8d0f0"); g.p(23, 30, "#ffe066"); g.p(33, 29, "#fff7c2"); g.p(22, 34, "#fff7c2"); break;
    case "dragonnet": g.r(25, 33, 5, 4, "#2ecc71"); g.r(28, 30, 3, 3, "#2ecc71"); g.p(30, 31, "#1a1424"); g.r(24, 31, 3, 2, "#27ae60"); g.r(23, 30, 2, 1, "#27ae60");
      g.r(25, 36, 5, 1, "#a3e4b7"); g.r(30, 35, 2, 1, "#27ae60"); g.p(31, 32, "#ff9f1a"); break;
    case "grenouille": g.r(25, 34, 6, 4, "#27ae60"); g.r(25, 33, 2, 2, "#2ecc71"); g.r(29, 33, 2, 2, "#2ecc71"); g.p(25, 33, "#ffffff"); g.p(29, 33, "#ffffff");
      g.p(26, 33, "#1a1424"); g.p(30, 33, "#1a1424"); g.r(26, 36, 4, 1, "#a3e4b7"); g.r(24, 37, 2, 1, "#27ae60"); g.r(30, 37, 2, 1, "#27ae60"); break;
    case "poussin": g.r(26, 33, 5, 5, "#ffe066"); g.r(27, 31, 3, 2, "#ffe066"); g.p(28, 32, "#1a1424"); g.p(30, 32, "#ff9f1a"); g.r(25, 34, 1, 2, "#f1c40f");
      g.p(27, 38, "#ff9f1a"); g.p(29, 38, "#ff9f1a"); break;
    case "renard": g.r(24, 34, 6, 3, "#e67e22"); g.r(28, 31, 4, 4, "#e67e22"); g.p(28, 30, "#e67e22"); g.p(31, 30, "#e67e22"); g.r(29, 33, 3, 2, "#fdf2e9");
      g.p(29, 32, "#1a1424"); g.p(31, 33, "#1a1424"); g.r(22, 32, 3, 3, "#e67e22"); g.p(22, 32, "#ffffff"); g.r(25, 37, 1, 2, "#5d4037"); g.r(28, 37, 1, 2, "#5d4037"); break;
    case "corbeau": g.r(25, 32, 5, 5, "#2d3436"); g.r(28, 30, 3, 3, "#2d3436"); g.p(29, 31, "#e74c3c"); g.p(31, 31, "#636e72"); g.r(24, 33, 2, 3, "#1e272e");
      g.r(26, 37, 1, 2, "#636e72"); g.r(28, 37, 1, 2, "#636e72"); break;
    case "fantome": g.r(25, 29, 6, 7, "#dfe6e9"); g.r(26, 28, 4, 1, "#dfe6e9"); g.p(25, 36, "#dfe6e9"); g.p(27, 36, "#dfe6e9"); g.p(29, 36, "#dfe6e9");
      g.p(27, 31, "#1a1424"); g.p(29, 31, "#1a1424"); g.r(27, 33, 3, 1, "#636e72"); break;
    case "golem": g.r(25, 32, 6, 6, "#7f8c8d"); g.r(28, 32, 3, 6, "#636e72"); g.r(26, 29, 4, 3, "#7f8c8d"); g.p(27, 30, "#00e5ff"); g.p(29, 30, "#00e5ff");
      g.p(26, 35, "#2ecc71"); g.r(24, 33, 1, 3, "#636e72"); break;
    case "phenix": g.r(25, 32, 5, 4, "#e74c3c"); g.r(28, 29, 3, 3, "#ff793f"); g.p(29, 30, "#1a1424"); g.p(31, 30, "#ffe066"); g.r(22, 30, 4, 3, "#ff9f1a");
      g.r(21, 29, 2, 1, "#ffe066"); g.r(24, 36, 2, 3, "#ffb142"); g.p(23, 38, "#ffe066"); g.p(27, 36, "#ffe066"); g.p(28, 28, "#ffe066"); break;
    case "licorne": g.r(24, 33, 7, 4, "#ffffff"); g.r(28, 30, 3, 4, "#ffffff"); g.p(30, 31, "#1a1424"); g.p(30, 29, "#ffe066"); g.p(31, 28, "#ffe066");
      g.r(27, 30, 1, 4, "#e84393"); g.r(26, 31, 1, 2, "#74b9ff"); g.r(25, 37, 1, 2, "#dfe6e9"); g.r(29, 37, 1, 2, "#dfe6e9"); g.r(23, 33, 1, 3, "#a29bfe"); break;
  }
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

window.Sprites = { dessinerAvatar, dessinerMonstre, teinte, peindreMonstreZone, dessinerBerbra };
