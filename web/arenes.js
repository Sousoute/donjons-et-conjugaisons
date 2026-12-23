/* Donjons et Conjugaisons — les arènes des boss : une par carte, accordée au boss qui l'habite.
   Sur la carte, le boss garde son repaire ; une fois le combat lancé, on est DANS l'arène.
   Chaque arène est un vrai volume : un sol ouvragé, des murs circulaires vus de l'intérieur (lancer de rayons, une colonne
   d'écran à la fois), des monuments dressés autour, puis la nuit, les lumières et le flou de relief.js.
   Le décor est peint une seule fois à l'entrée, puis il ne bouge plus : l'attention reste sur la question.
   Repère : le boss est en (0, 0), une unité = une tuile, y négatif = vers le fond. Dépend de sprites.js, decor.js, relief.js. */
"use strict";

const Arenes = (function () {
  const T = 16, Q = 32;                     // pixels par tuile : objets et murs, sol de l'arène
  const C = { x: -0.4, y: 0.8 };            // centre de l'arène, entre le boss et le héros
  const CADRE = { horizon: 0.48, tuiles: 3.4 };   // hauteur de l'horizon dans l'image ; taille d'un boss en tuiles
  const AXE = -17;                          // les monuments se dressent à gauche du boss, sinon il les cache
  const { hash2, bruit, bayer, masse, hasard, LIQ } = Decor;
  const toile = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const rgbs = l => l.map(rgb), mel = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const frac = v => v - Math.floor(v), TAU = Math.PI * 2;

  /* ------------------------------------------------------------------ outils de dessin */
  function peintre(w, h) {
    const cv = toile(w, h), c = cv.getContext("2d");
    const g = { cv, c, w, h,
      r(x, y, l, ht, col) { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(l)), Math.max(1, Math.round(ht))); },
      p(x, y, col) { c.fillStyle = col; c.fillRect(Math.floor(x), Math.floor(y), 1, 1); },
      vide(x, y, l, ht) { c.clearRect(Math.round(x), Math.round(y), Math.round(l), Math.round(ht)); },
      // forme définie rangée par rangée : demi(k) = demi-largeur à la fraction k de la hauteur (0 en haut)
      forme(x, y, ht, demi, col, col2, part) {
        for (let i = 0; i < ht; i++) { const d = demi(i / Math.max(1, ht - 1), i); if (d < 0.5) continue; g.r(x - d, y + i, 2 * d, 1, col); if (col2) { const s = d * 2 * (part || 0.35); g.r(x + d - s, y + i, s, 1, col2); } }
      },
      trait(x0, y0, x1, y1, ep, col) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) g.r(x0 + (x1 - x0) * i / n - ep / 2, y0 + (y1 - y0) * i / n, ep, Math.max(1, ep * 0.8), col); },
      disque(x, y, rx, ry, col) { for (let j = -Math.ceil(ry); j <= ry; j++) { const d = rx * Math.sqrt(Math.max(0, 1 - (j * j) / (ry * ry))); if (d > 0.3) g.r(x - d, y + j, 2 * d, 1, col); } },
    };
    return g;
  }
  // blocs de pierre appareillés, chacun d'une nuance différente
  function pierres(g, x, y, w, h, clair, fonce, bl, bh, gr) {
    g.r(x, y, w, h, teinte(fonce, -0.25));
    for (let j = 0; j * bh < h; j++) for (let i = -1; i * bl < w; i++) {
      const X = x + i * bl + (j % 2 ? bl / 2 : 0), Y = y + j * bh, n = hash2(i, j, gr || 3), a = Math.max(x, X), b = Math.min(x + w, X + bl - 1), hb = Math.min(bh - 1, y + h - Y);
      if (b <= a || hb <= 0) continue;
      const col = n < 0.3 ? teinte(clair, -0.14) : n > 0.8 ? teinte(clair, 0.08) : clair;
      g.r(a, Y, b - a, hb, col); g.r(a, Y, b - a, 1, teinte(col, 0.16)); g.r(a, Y + hb - 1, b - a, 1, teinte(col, -0.18));
    }
  }
  function mousse(g, x, y, w, long, cols, gr) {   // coulées de mousse ou de lierre
    for (let i = 0; i < w; i++) { const n = Math.pow(hash2(i >> 1, gr, 9), 2) * long; for (let j = 0; j < n; j++) if (hash2(i, j, gr) > 0.18) g.p(x + i, y + j, cols[Math.floor(hash2(i, j, gr + 1) * cols.length)]); }
  }
  // fût rond : quatre bandes, éclairé à gauche
  function fut(g, x, y, w, h, col) { [[0, 0.14, 0.05], [0.14, 0.26, 0.22], [0.4, 0.3, 0], [0.7, 0.3, -0.28]].forEach(([a, l, t]) => g.r(x + a * w, y, Math.ceil(l * w), h, teinte(col, t))); }
  function volume(g, a) {   // le bas et la droite s'assombrissent
    const c = g.c; c.save(); c.globalCompositeOperation = "source-atop";
    let d = c.createLinearGradient(0, 0, g.w, 0); d.addColorStop(0.35, "rgba(6,4,14,0)"); d.addColorStop(1, "rgba(6,4,14," + a + ")"); c.fillStyle = d; c.fillRect(0, 0, g.w, g.h);
    d = c.createLinearGradient(0, g.h * 0.5, 0, g.h); d.addColorStop(0, "rgba(6,4,14,0)"); d.addColorStop(1, "rgba(6,4,14," + a + ")"); c.fillStyle = d; c.fillRect(0, 0, g.w, g.h); c.restore();
  }
  // figurine : dessin + contour sombre ; o.relief : force de l'ombrage, o.voile : [couleur, force] pour le lointain
  function figure(w, h, fn, o) {
    o = o || {}; const g = peintre(w, h); fn(g); volume(g, o.relief === undefined ? 0.35 : o.relief);
    if (o.voile) { g.c.globalCompositeOperation = "source-atop"; g.c.globalAlpha = o.voile[1]; g.c.fillStyle = o.voile[0]; g.c.fillRect(0, 0, w, h); }
    if (o.net) return { cv: g.cv, ax: w / 2, ay: h };
    const e = toile(w + 2, h + 1), x = e.getContext("2d"), s = Relief.silhouette(g.cv);
    [[0, 1], [2, 1], [1, 0]].forEach(([a, b]) => x.drawImage(s, a, b)); x.drawImage(g.cv, 1, 1);
    return { cv: e, ax: w / 2 + 1, ay: h + 1 };
  }
  const mur = (n, h, fn) => { const g = peintre(n * T, h * T); fn(g, g.w, g.h); return g.cv; };
  // place d'un objet autour de l'arène : angle en degrés (0 = droit derrière le boss, positif vers la droite), distance au centre
  const autour = (fig, deg, R, o) => { const a = deg * Math.PI / 180; return Object.assign({ fig, x: C.x + R * Math.sin(a), y: C.y - R * Math.cos(a), R }, o || {}); };
  const paire = (fig, deg, R, o) => [autour(fig, -deg, R, o), autour(fig, deg, R, Object.assign({}, o, { miroir: true }))];

  /* ------------------------------------------------------------------ objets communs */
  const FEUX = { orange: ["#ff5a10", "#ff9a2a", "#ffe07a"], bleu: ["#2a6ae0", "#5ab8ff", "#e0f8ff"] };
  const vasque = (pierre, haut, feux) => figure(20, haut, g => { const F = FEUX[feux || "orange"];
    fut(g, 7, 12, 6, haut - 15, pierre); g.r(4, haut - 4, 12, 4, teinte(pierre, -0.1)); g.r(5, haut - 5, 10, 1, teinte(pierre, 0.2));
    g.forme(10, 6, 7, k => 9 - k * 5, "#3a3038", "#1e181e"); g.r(1, 6, 18, 1, "#6a5a5a"); g.r(4, 5, 12, 2, F[1]); g.r(6, 4, 8, 1, F[2]);
  });
  const feu = (c, z, feux) => ({ flamme: z, feux, lum: { r: 3.6, coul: c || "#ff9a3a", z } });
  function arbre(w, h, cols, tronc, gr, o) {
    return figure(w, h, g => {
      const tw = w * (o && o.gros || 0.13), m = w / 2, hc = h * (o && o.couronne || 0.62);
      g.forme(m, hc * 0.6, h - hc * 0.6, k => tw * (0.62 + 0.25 * k + Math.pow(k, 9) * 1.6), tronc, teinte(tronc, -0.35), 0.45);
      for (let y = Math.round(hc * 0.7); y < h; y += 2) if (hash2(y, gr, 2) > 0.4) g.r(m - tw * 0.5 + hash2(y, gr, 4) * tw * 0.8, y, 1, 3, teinte(tronc, -0.45));
      [[-1, 0.7], [1, 0.78], [-0.4, 0.55]].forEach(([s, k]) => g.trait(m, h * k, m + s * w * 0.3, h * k - hc * 0.35, 3, tronc));
      [[0.26, 0.62, 0.25], [0.74, 0.6, 0.25], [0.5, 0.7, 0.26], [0.36, 0.34, 0.27], [0.66, 0.36, 0.26], [0.5, 0.24, 0.23]].forEach(([x, y, r], i) => masse(g, x * w, y * hc + 2, r * w, r * w * 0.68, cols, gr + i * 3, 0.07));
    }, o);
  }
  function arbreMort(w, h, col, gr, pend, o) {
    return figure(w, h, g => {
      const m = w / 2; g.forme(m, h * 0.3, h * 0.7, k => w * (0.05 + 0.05 * k + Math.pow(k, 7) * 0.14), col, teinte(col, -0.35), 0.45);
      const br = (x, y, a, l, e) => { if (l < 5) return; const X = x + Math.cos(a) * l, Y = y - Math.sin(a) * l; g.trait(x, y, X, Y, e, e > 2 ? col : teinte(col, -0.12));
        if (pend && hash2(X | 0, Y | 0, gr) > 0.35) for (let i = 0; i < pend * (0.4 + hash2(X | 0, 3, gr)); i++) g.p(X + (i % 5 === 0 ? 1 : 0), Y + i, i % 3 ? "#4e5e2c" : "#6a7a3a");
        br(X, Y, a + 0.35 + hash2(X | 0, 1, gr) * 0.4, l * 0.68, e * 0.7); br(X, Y, a - 0.35 - hash2(X | 0, 2, gr) * 0.4, l * 0.66, e * 0.7); };
      br(m, h * 0.42, 2.2, h * 0.2, 4); br(m, h * 0.36, 1.0, h * 0.2, 4); br(m, h * 0.32, 1.6, h * 0.14, 4);
    }, o);
  }
  const banniere = (g, x, y, l, ht, col, motif) => { g.r(x, y, l, ht, col); g.r(x + l * 0.7, y, l * 0.3, ht, teinte(col, -0.25)); for (let i = 0; i < l / 2; i++) g.r(x + i, y + ht + i * 0 , l - 2 * i, 1, col), y++; if (motif) g.r(x + l / 2 - 1.5, y + ht * 0.25, 3, 5, motif), g.r(x + l / 2 - 3, y + ht * 0.25 + 1, 6, 2, motif); };

  /* ------------------------------------------------------------------ sols */
  // dalles en couronnes : { ton de 0 à 1, joint } ; e = largeur d'une couronne
  function couronnes(d, a, e, gr) {
    const c = Math.floor(d / e), n = Math.max(1, Math.round(TAU * (c + 0.5) * 0.8)), s = (a / TAU + 0.5) * n + (c % 2) * 0.5, arc = TAU * d / n;
    return { ton: hash2(c, Math.floor(s) % n, gr || 5), joint: frac(d / e) * e < 0.07 || frac(s) * arc < 0.07 };
  }
  const carreaux = (x, y, e, gr) => { const j = Math.floor(y / e), s = x / e + (j % 2) * 0.5; return { ton: hash2(Math.floor(s), j, gr || 5), joint: frac(s) * e < 0.06 || frac(y / e) * e < 0.06, i: Math.floor(s), j }; };
  const rampe = (cols, n, X, Y) => cols[Math.max(0, Math.min(cols.length - 1, Math.floor(n * cols.length + (bayer(X, Y) - 0.5) * 0.9)))];
  const grain = (x, y, s) => bruit(x * 1.6, y * 1.6, s) * 0.6 + bruit(x * 5, y * 5, s + 1) * 0.4;
  const anneau = (d, r, e) => Math.abs(d - r) < e;
  // f(x, y, d, a, X, Y) : couleur au point (x, y) compté depuis le centre ; d distance, a angle ; null = on voit l'extérieur
  function dallage(f) {
    const x0 = -9.5, y0 = -8.5, W = 18.6 * Q, H = 12.6 * Q, cv = toile(W, H), c = cv.getContext("2d"), im = c.createImageData(cv.width, cv.height), D = im.data;
    for (let Y = 0; Y < cv.height; Y++) for (let X = 0; X < cv.width; X++) {
      const x = x0 + (X + 0.5) / Q - C.x, y = y0 + (Y + 0.5) / Q - C.y, col = f(x, y, Math.hypot(x, y), Math.atan2(x, -y), X >> 1, Y >> 1);
      if (!col) continue; const k = (Y * cv.width + X) * 4; D[k] = col[0]; D[k + 1] = col[1]; D[k + 2] = col[2]; D[k + 3] = col[3] === undefined ? 255 : col[3];
    }
    c.putImageData(im, 0, 0); return { cv, ox: x0, oy: y0, y1: y0 + H / Q, T: Q };
  }
  // tout autour : un motif répété en miroir (sans couture) ; liquide : reflets horizontaux
  function etendue(cols, liquide, ecume, gr) {
    const n = 96, L = rgbs(cols), g = toile(n, n), c = g.getContext("2d"), im = c.createImageData(n, n), e = ecume && rgb(ecume);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const v = liquide ? bruit(x / 14, y / 4, gr || 4) * 0.7 + bruit(x / 5, y / 2, 8) * 0.3 : bruit(x / 11, y / 11, gr || 4) * 0.6 + bruit(x / 3, y / 3, 8) * 0.4;
      const col = e && v > 0.78 ? e : rampe(L, (v - 0.2) / 0.6, x, y), k = (y * n + x) * 4; im.data[k] = col[0]; im.data[k + 1] = col[1]; im.data[k + 2] = col[2]; im.data[k + 3] = 255;
    }
    c.putImageData(im, 0, 0);
    const W = 64 * T, H = 44 * T, cv = toile(W, H), x = cv.getContext("2d");
    for (let j = 0; j * n < H; j++) for (let i = 0; i * n < W; i++) { x.setTransform(i % 2 ? -1 : 1, 0, 0, j % 2 ? -1 : 1, (i + i % 2) * n, (j + j % 2) * n); x.drawImage(g, 0, 0); }
    return { cv, ox: -32, oy: -38, y1: 6 };
  }

  /* ------------------------------------------------------------------ rendu des volumes */
  // premier mur rencontré par le rayon d'une colonne d'écran : profondeur d, abscisse u le long du mur, exposition l
  function croise(m, cam, q) {
    if (m.R) {
      const A = cam.cx - C.x, B = cam.camY - C.y, a = q * q + 1, b = A * q - B, disc = b * b - a * (A * A + B * B - m.R * m.R);
      if (disc < 0) return null; const d = (-b + Math.sqrt(disc)) / a; if (d < 0.3) return null;
      const an = Math.atan2(A + q * d, -(B - d)); return { d, u: an * m.R, l: an };
    }
    let r = null;
    for (const [x0, y0, x1, y1, u0] of m.pans) {   // pans droits
      const ex = x1 - x0, ey = y1 - y0, det = ex + ey * q; if (Math.abs(det) < 1e-6) continue;   // rayon : (cx + q·d, camY − d)
      const dx = cam.cx - x0, dy = cam.camY - y0, s = (dx + q * dy) / det, d = dy - ey * s;
      if (s >= 0 && s <= 1 && d > 0.3 && (!r || d < r.d)) r = { d, u: u0 + s * Math.hypot(ex, ey), l: Math.atan2(ey, ex) * 0.8 };
    }
    return r;
  }
  function dresserMur(ctx, cam, m) {
    const w = cam.cw, h = cam.ch, tmp = toile(w, h), x = tmp.getContext("2d"), tw = m.tex.width, th = m.tex.height, ht = m.h || th / T, base = m.base || 0;
    x.imageSmoothingEnabled = false; const jour = [];
    for (let sx = 0; sx < w; sx++) {
      const c = croise(m, cam, (sx + 0.5 - w / 2) / cam.F); if (!c) continue;
      const k = cam.F / c.d, yb = cam.horizon + k * (cam.Hc - base), yh = yb - k * ht, u = ((Math.floor(c.u * T) % tw) + tw) % tw;
      x.drawImage(m.tex, u, 0, 1, th, sx, yh, 1, yb - yh + 1); jour.push([sx, yh, yb, 0.1 + 0.2 * (1 - Math.cos(c.l)) + (c.l > 0 ? 0.12 * Math.sin(c.l) : 0)]);
    }
    x.globalCompositeOperation = "source-atop";
    for (const [sx, a, b, o] of jour) { x.fillStyle = "rgba(4,3,10," + o.toFixed(2) + ")"; x.fillRect(sx, a, 1, b - a + 1); }
    if (m.voile) { x.globalAlpha = m.voile[1]; x.fillStyle = m.voile[0]; x.fillRect(0, 0, w, h); }
    ctx.drawImage(tmp, 0, 0);
  }
  function dresser(ctx, cam, e, reflet) {
    const d = cam.camY - e.y; if (d < 1) return;
    const k = cam.F / d / T * (e.e || 1), [x, y] = cam.ecran(e.x, e.y, e.z || 0), f = e.fig, w = f.cv.width * k, h = f.cv.height * k;
    if (x + w < 0 || x - w > cam.cw) return;
    ctx.save(); ctx.translate(x, y); if (e.miroir) ctx.scale(-1, 1);
    if (reflet) { ctx.globalAlpha = 0.42; ctx.scale(1, -0.8); }
    else if (!e.z && !e.sansOmbre) { ctx.fillStyle = "rgba(0,0,0,.4)"; ctx.beginPath(); ctx.ellipse(w * 0.05, 0, w * (e.pied || 0.46), Math.max(2, w * (e.pied || 0.46) * cam.Hc / d * 0.8), 0, 0, TAU); ctx.fill(); }
    ctx.drawImage(f.cv, -f.ax * k, -f.ay * k, w, h); ctx.restore();
  }

  /* ------------------------------------------------------------------ les seize arènes
     Chacune : accent (lueur du boss), sol, dehors, murs, objets ; au besoin ciel, météo et réglages de lumière (u). */
  const A = {};

  // p01 — Grammatikos, gardien de la Citadelle : la cour d'une forteresse avalée par la forêt
  A.foret = u => {
    const P = ["#66735e", "#3e4a3a"], V = ["#1e4a20", "#2e6a2c", "#4a8a38"], M = rgbs(["#4a5644", "#5a6852", "#6c7a60"]), H = rgbs(["#16301a", "#1e4022", "#2a5228"]), J = rgb("#26301f");
    const tour = figure(46, 96, g => {
      pierres(g, 6, 16, 34, 80, P[0], P[1], 10, 6, 7); for (let i = 0; i < 5; i++) g.r(4 + i * 8, 8, 5, 8, P[0]); g.r(3, 15, 40, 4, teinte(P[0], 0.12)); g.r(3, 19, 40, 2, P[1]);
      g.vide(28, 0, 18, 13); g.vide(35, 13, 11, 9); g.r(20, 34, 6, 12, "#14100c"); g.r(21, 35, 4, 10, "#ffb84a"); g.r(20, 62, 6, 10, "#0e0c0a"); mousse(g, 6, 18, 34, 46, V, 4); mousse(g, 3, 12, 26, 16, V, 9);
    });
    const racine = figure(76, 34, g => { [[2, 44, 30], [30, 42, 20], [50, 24, 12]].forEach(([x0, l, h], i) => { for (let x = 0; x < l; x++) { const y = 33 - Math.sin(x / l * Math.PI) * h, e = 6 - i - x / l * 2; g.r(x0 + x, y, 2, e + 1, i % 2 ? "#5a4026" : "#6a4c2c"); g.r(x0 + x, y + e, 2, 2, "#38261a"); if (hash2(x, i, 5) > 0.45) g.r(x0 + x, y - 1, 2, 2, V[1 + x % 2]); } }); });
    const geant = i => arbre(120, 134, ["#1a4420", "#26602c", "#3a7e3c", "#5a9e4e"], "#4a3220", 11 + i * 5, { voile: ["#16402a", 0.2], gros: 0.11 });
    return { nom: "La Cour engloutie", accent: "#ff7a40", dehors: etendue(["#122616", "#18331c", "#224224"]), u: { sombre: 0.46 },
      sol: dallage((x, y, d, a, X, Y) => { const n = grain(x, y, 3), bord = 5.9 + n * 0.9; if (d > bord) return null; const c = couronnes(d, a, 0.95, 4);
        if (anneau(d, 2.1, 0.1) || anneau(d, 4.55, 0.07)) return rgb("#b89a4a"); if (c.joint || (n > 0.62 && c.ton > 0.35)) return n > 0.5 ? rampe(H, n, X, Y) : J; return rampe(M, c.ton * 0.7 + n * 0.3, X, Y); }),
      murs: [{ R: 9, tex: mur(28, 2.6, (g, w, h) => { pierres(g, 0, 8, w, h - 8, P[0], P[1], 16, 8, 5); for (let i = 0; i < w; i += 14) g.r(i, 0, 8, 9, P[0]), g.r(i, 0, 8, 1, teinte(P[0], 0.2));
        [[20, 54, 20], [150, 74, 26], [300, 60, 24], [400, 30, 14]].forEach(([x, l, t]) => { for (let i = 0; i < l; i++) g.vide(x + i, 0, 1, t * Math.sin(i / l * Math.PI) + hash2(i >> 2, x, 1) * 7); });
        [130, 290, 420].forEach(x => { g.r(x, 26, 5, 14, "#100c0a"); }); mousse(g, 0, 6, w, 36, V, 12); }) }],
      objets: [autour(geant(0), -26, 13), autour(geant(1), -10, 15, { e: 1.1 }), autour(geant(2), 6, 13.5), autour(geant(0), 22, 14.5, { e: 1.1 }), autour(geant(1), 38, 12.5), autour(geant(2), -44, 12), autour(geant(1), -62, 11.5), autour(geant(0), 58, 11.5),
        autour(tour, -36, 8.4), autour(tour, 44, 8.2, { miroir: true }), autour(racine, -60, 6.6), autour(racine, 26, 7.4, { miroir: true }), autour(racine, -8, 7.8), autour(vasque(P[0], 34), -22, 6.8, feu(null, 1.95)), autour(vasque(P[0], 34), 60, 6, feu(null, 1.95))] };
  };

  // p02 — Fonctionnor le Juge : un tribunal de pierre au sommet, au-dessus des nuages
  A.montagne = u => {
    const P = ["#8c8c98", "#565664"], D = rgbs(["#5c5c68", "#6e6e7a", "#82828e"]), J = rgb("#383844"), OR = rgb("#d8b04a");
    const trone = figure(84, 92, g => {
      pierres(g, 6, 74, 72, 18, P[0], P[1], 18, 9, 2); pierres(g, 14, 64, 56, 11, teinte(P[0], 0.06), P[1], 14, 6, 4);
      g.forme(42, 6, 60, k => 14 + Math.min(10, k * 34), teinte(P[0], -0.08), P[1], 0.3); pierres(g, 22, 22, 40, 42, P[0], P[1], 13, 7, 6); g.r(26, 26, 32, 36, "#4a2a5a"); g.r(48, 26, 10, 36, "#38204a"); g.r(26, 26, 32, 2, "#d8b04a"); g.r(26, 60, 32, 2, "#d8b04a");
      [10, 62].forEach(x => { pierres(g, x, 40, 12, 26, P[0], P[1], 12, 7, 5); g.r(x - 1, 38, 14, 4, teinte(P[0], 0.15)); });
      // la balance du juge
      g.r(41, 1, 2, 18, "#e8c860"); g.r(24, 5, 36, 2, "#e8c860"); [[24, 0], [58, 1]].forEach(([x]) => { g.trait(x + 1, 7, x - 4, 15, 1, "#c8a040"); g.trait(x + 1, 7, x + 6, 15, 1, "#c8a040"); g.r(x - 5, 15, 12, 2, "#e8c860"); g.r(x - 3, 17, 8, 1, "#a8842a"); });
    });
    const pilier = h => figure(26, h, g => { fut(g, 5, 8, 16, h - 14, P[0]); for (let y = 16; y < h - 8; y += 12) g.r(5, y, 16, 1, P[1]); g.r(2, 2, 22, 7, teinte(P[0], 0.1)); g.r(2, 8, 22, 1, P[1]); g.r(1, h - 6, 24, 6, P[0]); g.r(3, 0, 20, 3, "#eef4fc"); banniere(g, 8, 14, 10, 20, "#5a3a7a", "#e8c860"); });
    const pic = i => figure(170, 120, g => { const S = 9 + i * 7;
      g.forme(85, 4, 116, (k, y) => k * 82 + bruit(y / 7, i, S) * 7 - 3, "#5a6a88", "#3a4664", 0.52); for (let y = 0; y < 52; y++) { const d = (4 + y) / 116 * 82; for (let x = -d; x < d; x++) if (hash2(x >> 2, y >> 2, S) + y / 60 < 1.05) g.p(85 + x, 4 + y, x > d * -0.04 ? "#8ea0c0" : "#dce8f8"); }
      for (let n = 0; n < 40; n++) { const y = 40 + hash2(n, 1, S) * 76, x = 85 + (hash2(n, 2, S) - 0.5) * y * 1.2; g.trait(x, y, x + 5, y + 7, 1, "#2e3a56"); } }, { net: true, relief: 0, voile: ["#4a5c80", 0.32] });
    return { nom: "Le Tribunal des Cimes", accent: "#8ab0ff", dehors: etendue(["#5e7090", "#7486a6", "#8c9ebc"], true, "#b8c8de"), u: { brume: "150,170,205", sombre: 0.4 },
      sol: dallage((x, y, d, a, X, Y) => { const n = grain(x, y, 6); if (d > 7) return null; if (d > 6.8) return rgb("#34343f"); if (d > 6.35) return rampe(rgbs(["#a8b4c8", "#c8d4e6", "#e4ecf8"]), n, X, Y);
        const r8 = Math.abs(((a / TAU * 8 + 8.5) % 1) - 0.5) * 2, c = couronnes(d, a, 1.05, 8);
        if (anneau(d, 4.3, 0.06) || anneau(d, 1.5, 0.06)) return OR; if (d > 1.5 && d < 4.3 && r8 < (4.3 - d) / 4.3 * 0.8) return r8 < 0.05 ? J : rampe(rgbs(["#4a3a5e", "#5a4872"]), n, X, Y);
        if (c.joint) return J; return rampe(D, c.ton * 0.65 + n * 0.35, X, Y); }),
      murs: [{ R: 7, tex: mur(22, 1, (g, w, h) => { pierres(g, 0, 5, w, h - 5, P[0], P[1], 11, 6, 3); for (let i = 0; i < w; i += 22) { g.r(i, 0, 9, 6, P[0]); g.r(i, 0, 9, 2, "#eef4fc"); } }) }],
      objets: [autour(pic(0), -38, 26, { e: 1.2 }), autour(pic(1), 14, 30, { e: 1.5 }), autour(pic(2), 48, 25, { e: 1.15 }), autour(pic(1), -8, 34, { e: 1.35 }), autour(pic(2), -68, 24), autour(pic(0), 74, 24),
        autour(trone, AXE, 6.6, { e: 1.05 }), ...paire(pilier(78), 42, 6.8), ...paire(pilier(66), 66, 6.8), autour(pilier(70), 15, 7), autour(vasque(P[0], 30, "bleu"), -40, 5.4, feu("#8ab8ff", 1.7, "bleu")), autour(vasque(P[0], 30, "bleu"), 34, 5.6, feu("#8ab8ff", 1.7, "bleu"))] };
  };

  // p03 — Chronos : un amphithéâtre brisé dont le sol est un cadran
  A.ruines = u => {
    const P = ["#a89a7c", "#6a5e48"], V = ["#3a5a26", "#547a34"], S = rgbs(["#8a7850", "#a08c60", "#b6a274"]), D = rgbs(["#7a6e56", "#94866a", "#aa9c7e"]), J = rgb("#4a4030"), N = rgb("#3a2a1a"), OR = rgb("#e0b04a");
    const sablier = figure(44, 74, g => {
      [2, 64].forEach(y => { g.r(3, y, 38, 8, P[0]); g.r(3, y, 38, 2, teinte(P[0], 0.2)); g.r(3, y + 7, 38, 1, P[1]); }); [6, 34].forEach(x => fut(g, x, 10, 4, 54, "#b8863a"));
      g.forme(22, 10, 54, k => Math.max(1.5, 13 * Math.pow(Math.abs(k - 0.5) * 2, 0.7)), "#8fb8c4", "#5e8a9c"); g.forme(22, 21, 15, k => 10 * (1 - k) + 1, "#f0c860", "#c89a38"); g.r(21, 36, 2, 20, "#f0c860"); g.forme(22, 51, 13, k => k * 12 + 1, "#f0c860", "#c89a38"); g.r(13, 13, 2, 9, "#e0f4f8");
    });
    const colonne = (h, gr) => figure(24, h, g => { fut(g, 5, 0, 14, h - 6, P[0]); for (let x = 7; x < 18; x += 3) g.r(x, 0, 1, h - 6, teinte(P[0], -0.16)); g.r(2, h - 6, 20, 6, P[0]); g.r(2, h - 6, 20, 1, teinte(P[0], 0.2)); for (let x = 4; x < 20; x++) g.vide(x, 0, 1, hash2(x >> 1, gr, 3) * 10); mousse(g, 5, 6, 14, 26, V, gr); });
    const arc = (g, x, y, l, h) => { g.vide(x, y + l / 2, l, h - l / 2); for (let i = 0; i < l; i++) { const t = l / 2 - Math.sqrt(Math.max(0, l * l / 4 - (i + 0.5 - l / 2) ** 2)); g.vide(x + i, y + t, 1, l / 2); } };
    const gradin = (h, brise, gr) => mur(30, h, (g, w, H) => { pierres(g, 0, 0, w, H, P[0], P[1], 14, 7, gr); g.r(0, 0, w, 3, teinte(P[0], 0.18)); g.r(0, 3, w, 1, P[1]);
      for (let x = 5; x < w; x += 24) arc(g, x, 9, 14, H - 9);
      if (brise) for (let x = 0; x < w; x++) { const n = bruit(x / 26, 3, gr) * 1.7 - 0.55; if (n > 0) g.vide(x, 0, 1, n * H + hash2(x >> 2, 1, gr) * 5); } mousse(g, 0, 2, w, 18, V, gr); });
    return { nom: "Le Colisée de Chronos", accent: "#c890ff", dehors: etendue(["#7a6a48", "#8c7a54", "#a08c62"]), u: { sombre: 0.42 },
      sol: dallage((x, y, d, a, X, Y) => { const n = grain(x, y, 9), sable = rampe(S, n, X, Y); if (d > 7.4) return null; if (d > 5.4 + n * 0.8) return sable;
        const h = frac(a / TAU * 12 + 0.5) - 0.5, arcH = Math.abs(h) * d * TAU / 12, m = Math.abs(frac(a / TAU * 60 + 0.5) - 0.5) * d * TAU / 60;
        if (anneau(d, 5.1, 0.09) || anneau(d, 3.75, 0.06) || d < 0.42) return OR; if (d > 3.95 && d < 4.85 && arcH < 0.13) return N; if (d > 4.85 && d < 5 && m < 0.03) return N;
        const ai = (deg, l, e) => { const t = deg * Math.PI / 180, L = x * Math.sin(t) - y * Math.cos(t), W = Math.abs(x * Math.cos(t) + y * Math.sin(t)); return L > -0.6 && L < l && W < e * (1 - Math.max(0, L) / l * 0.75); };
        if (ai(-128, 3.6, 0.3) || ai(118, 2.6, 0.4)) return N; const c = couronnes(d, a, 1.2, 6); if (c.joint) return J; return rampe(D, c.ton * 0.55 + n * 0.45, X, Y); }),
      murs: [{ R: 13, base: 3.3, tex: gradin(3, true, 8), voile: ["#6a5236", 0.2] }, { R: 11, base: 1.7, tex: gradin(2, false, 5), voile: ["#6a5236", 0.08] }, { R: 9, tex: mur(24, 2, (g, w, h) => { pierres(g, 0, 0, w, h, P[0], P[1], 20, 9, 3); g.r(0, 0, w, 4, teinte(P[0], 0.2)); g.r(0, 4, w, 1, P[1]); for (let x = 40; x < w; x += 96) { g.r(x, 10, 20, 22, "#120c0a"); for (let i = 2; i < 20; i += 5) g.r(x + i, 10, 2, 22, "#4a4038"); } mousse(g, 0, 3, w, 14, V, 6); }) }],
      objets: [autour(sablier, AXE, 7, { e: 1.25 }), autour(sablier, 30, 7.2), autour(colonne(72, 3), -47, 7.2), autour(colonne(46, 5), 48, 7.2), autour(colonne(34, 8), -64, 6.9), autour(colonne(80, 2), 64, 6.9), ...paire(vasque(P[0], 30), 38, 6.6, feu(null, 1.7))] };
  };

  // p04 — la Reine des Marais : un ponton rond au milieu du poison, sous les lanternes
  A.marais = u => {
    const B = rgbs(["#4a3826", "#5e4830", "#74593a"]), J = rgb("#20180f"), VASE = LIQ.marais;
    const couronne = figure(110, 92, g => { for (let i = 0; i < 13; i++) { const a = (i - 6) / 6, x0 = 55 + a * 38; let x = x0, y = 91; const h = 78 - Math.abs(a) * 34 + (i % 2) * -12; for (let k = 0; k < h; k++) { x = x0 + a * k * 0.18 + Math.sin(k / 9 + i * 1.7) * 3.5; y = 91 - k; const e = 6 * (1 - k / h) + 1; g.r(x - e / 2, y, e, 1, i % 2 ? "#5a7030" : "#748a3c"); g.r(x + e * 0.1, y, e * 0.4, 1, "#3a4a22"); if (k % 11 === 6) { const s = k % 2 ? 1 : -1; g.r(x + s * e * 0.7, y, 3, 1, "#8a9a4a"); g.p(x + s * (e * 0.7 + 2), y - 1, "#b8c86a"); } } } [[26, 26], [55, 10], [84, 28], [40, 40], [70, 42]].forEach(([x, y]) => { g.disque(x, y, 4, 4, "#8a2a7a"); g.disque(x - 1, y - 1, 2, 2, "#e070c8"); }); });
    const lanterne = h => figure(30, h, g => { g.r(4, 4, 3, h - 4, "#3a2a1a"); g.r(6, 4, 1, h, "#22180e"); g.r(4, 5, 18, 2, "#3a2a1a"); g.trait(6, 14, 14, 6, 2, "#2e2014"); g.r(20, 7, 1, 5, "#7a6a4a"); g.r(16, 12, 9, 2, "#2a2418"); g.r(17, 14, 7, 9, "#d8f07a"); g.r(19, 15, 3, 7, "#fbffd0"); g.r(16, 23, 9, 2, "#2a2418"); g.r(20, 14, 1, 9, "#6a7a2a"); });
    const roseaux = figure(34, 32, g => { for (let i = 0; i < 14; i++) { const x = 3 + i * 2.1, h = 14 + hash2(i, 2, 3) * 16; g.trait(x, 32, x + (hash2(i, 4, 1) - 0.5) * 7, 32 - h, 1, i % 2 ? "#5a7030" : "#3e5224"); if (i % 3 === 0) g.r(x - 1, 32 - h - 1, 3, 6, "#6a4526"); } });
    const mort = i => arbreMort(110, 128, "#4a4228", 5 + i * 4, 26, { voile: ["#34482a", 0.25] });
    return { nom: "Le Ponton de la Reine", accent: "#a8f060", dehors: etendue(VASE.fond, true, "#4e6030"), liquide: true, u: { sombre: 0.44 },
      sol: dallage((x, y, d, a, X, Y) => { const f = Math.PI / 4, o = d * Math.cos(((a + f / 2) % f + f) % f - f / 2), n = grain(x, y, 4);
        if (o > 5.6) { const h = hash2(Math.floor(x / 1.3), Math.floor(y / 1.1), 6), lx = frac(x / 1.3) - 0.5, ly = frac(y / 1.1) - 0.5; return h > 0.66 && lx * lx + ly * ly < 0.1 && !(Math.abs(ly) < 0.06 && lx > 0) ? rampe(rgbs(["#3a6a2a", "#4e8436"]), n, X, Y) : null; }
        if (o > 5.35) return J; if (o > 5.0) return rampe(B, n * 0.5, X, Y); const s = Math.floor((a + f / 2) / f), t = s * f, L = x * Math.cos(t) + y * Math.sin(t), p = Math.floor(o / 0.42);
        if (frac(o / 0.42) < 0.12 || Math.abs(((a + f / 2) % f + f) % f - f / 2) > f / 2 - 0.02 / Math.max(0.3, d)) return J; if (hash2(p, Math.floor(L / 1.7 + p * 0.37), 5) > 0.93 && o < 4.6) return rgb("#1c2612");
        if (Math.abs(frac(L / 1.7 + p * 0.37) - 0.04) < 0.03) return J; return rampe(B, hash2(p, s, 7) * 0.55 + bruit(L * 1.2, p * 9, 3) * 0.45, X, Y); }),
      murs: [{ R: 5.8, tex: mur(18, 1, (g, w) => { for (let x = 0; x < w; x += 18) { g.r(x, 1, 5, 15, "#5a452c"); g.r(x + 3, 1, 2, 15, "#33261a"); g.r(x, 0, 5, 2, "#7a6040"); for (let i = 0; i < 13; i++) g.r(x + 5 + i, 4 + Math.sin(i / 12 * Math.PI) * 5, 1, 2, "#a08a5a"); } }) }],
      objets: [autour(mort(0), -36, 12, { reflet: true }), autour(mort(1), 30, 13, { reflet: true }), autour(mort(2), -66, 10, { reflet: true }), autour(mort(0), 64, 10.5, { reflet: true, miroir: true }), autour(mort(1), -12, 17, { reflet: true }), autour(mort(2), 10, 19, { reflet: true }),
        autour(couronne, AXE, 7.2, { reflet: true, e: 1.05, sansOmbre: true, lum: { r: 3, coul: "#e070d0", z: 3 } }), ...paire(roseaux, 42, 7.4, { reflet: true, sansOmbre: true }), autour(roseaux, 22, 8.6, { reflet: true, sansOmbre: true }), ...paire(lanterne(62), 27, 5.6, { lum: { r: 3.4, coul: "#c8e85a", z: 2.8 } }), ...paire(lanterne(70), 54, 5.6, { lum: { r: 3.4, coul: "#c8e85a", z: 3.3 } })] };
  };

  // p05 — le Gardien des Glaces : un lac gelé cerné de cristaux, sous l'aurore
  A.neige = u => {
    const G = rgbs(["#5a8ab4", "#74a4cc", "#92c0e0"]), N = rgbs(["#a4b8d2", "#c0d0e4", "#dce8f6"]), F = rgb("#d8f4ff"), J = rgb("#2e5a86");
    const cristaux = (w, h, gr) => figure(w, h, g => { const n = 6; for (let i = 0; i < n; i++) { const o = [0, 5, 1, 4, 2, 3][i], x = w * (0.16 + o * 0.136), ht = h * (0.45 + 0.55 * Math.sin((o + 0.7) / 6.4 * Math.PI)) * (0.8 + hash2(o, gr, 2) * 0.2), l = w * 0.105, p = (o - 2.5) * 0.16;
      for (let k = 0; k < ht; k++) { const d = Math.min(l, (k + 1) * 0.55), X = x + p * (ht - k), Y = h - ht + k; g.r(X - d, Y, d, 1, "#a8dcf4"); g.r(X, Y, d * 0.5, 1, "#6cb0dc"); g.r(X + d * 0.5, Y, d * 0.5, 1, "#3c78b0"); if (k % 9 < 3) g.r(X - d * 0.7, Y, 1, 1, "#ffffff"); } } g.r(2, h - 4, w - 4, 4, "#dce8f6"); g.r(6, h - 6, w - 14, 2, "#f4faff"); }, { relief: 0.2 });
    const sapin = figure(64, 104, g => { g.r(29, 90, 6, 14, "#3a2e28"); for (let i = 0; i < 6; i++) g.forme(32, 2 + i * 15, 24, k => 2 + k * (11 + i * 3.6), i % 2 ? "#244a4c" : "#1e3e42", "#142c30", 0.45); for (let i = 0; i < 6; i++) for (let x = -10 - i * 3; x < 9 + i * 3; x++) if (hash2(x, i, 5) > 0.3) g.r(32 + x, 24 + i * 15 - Math.abs(x) * 0.12 - hash2(x, i, 8) * 5, 1, 3, "#e8f2fc"); }, { voile: ["#3a5a88", 0.3] });
    return { nom: "Le Cirque des Glaces", accent: "#7ad8ff", dehors: etendue(["#94a8c4", "#aabcd4", "#c4d4e6"]), u: { sombre: 0.42, clarte: 0.55 }, ciel: aurore,
      sol: dallage((x, y, d, a, X, Y) => { const n = grain(x, y, 5); if (d > 7.6) return null; if (d > 6 + n * 0.7) return rampe(N, n, X, Y); if (d > 5.8 + n * 0.6) return F;
        const v = Math.abs(bruit(x * 0.9 + 9, y * 0.9 + 4, 21) - 0.5), v2 = Math.abs(bruit(x * 1.9 + 3, y * 1.9 + 7, 22) - 0.5); if (v < 0.012 || (v2 < 0.012 && n > 0.45)) return F; if (v < 0.03) return J;
        const f6 = Math.abs(frac(a / TAU * 6 + 0.5) - 0.5) * d * TAU / 6; if (anneau(d, 4.6, 0.05) || (d < 4.6 && f6 < 0.05) || (d > 1 && d < 4 && Math.abs(f6 - frac(d * 0.8) * 0.8) < 0.045 && f6 < 0.7)) return rgb("#b8e4fa");
        return rampe(G, n * 0.8 + 0.2 * (1 - d / 6), X, Y); }),
      murs: [{ R: 10, tex: mur(26, 4, (g, w, h) => { for (let x = 0; x < w; x++) { const t = h * (0.12 + 0.5 * Math.abs(frac(x / 34 + hash2(x / 34 | 0, 1, 4) * 0) - 0.5) + 0.28 * bruit(x / 19, 2, 7)), s = frac(x / 17); g.r(x, t, 1, h - t, s < 0.35 ? "#8ac4e8" : s < 0.7 ? "#5e9ccc" : "#3e74a8"); g.r(x, t, 1, 3, "#f0f8ff"); if (hash2(x, 3, 3) > 0.86) g.r(x, t + 6 + hash2(x, 4, 3) * 20, 1, 12, "#d0f0ff"); } g.r(0, h - 5, w, 5, "#dce8f6"); }), voile: ["#3a6090", 0.15] }],
      objets: [autour(sapin, -34, 14, { e: 1.2 }), autour(sapin, -22, 15.5, { e: 1.3 }), autour(sapin, 24, 15, { e: 1.25 }), autour(sapin, 40, 13.5, { e: 1.2 }), autour(sapin, 6, 17, { e: 1.3 }), autour(sapin, -52, 13), autour(sapin, 58, 13),
        ...paire(cristaux(74, 84, 3), 26, 7.6, { lum: { r: 3.2, coul: "#7ad0ff", z: 1.6 } }), ...paire(cristaux(60, 60, 5), 50, 7, { lum: { r: 2.6, coul: "#7ad0ff", z: 1.4 } }), autour(cristaux(100, 78, 8), 2, 8.6, { lum: { r: 3, coul: "#a0e0ff", z: 2.4 } })] };
  };

  // p06 — le Nécromancien des Échos : des cercles qui se propagent, entre des arches gothiques
  A.cimetiere = u => {
    const P = ["#6e6e80", "#42424f"], D = rgbs(["#34343f", "#42424e", "#52525f"]), J = rgb("#1c1c26"), R = rgb("#5af0c8"), R2 = rgb("#2e8a80");
    const faucheuse = figure(52, 88, g => { pierres(g, 8, 72, 36, 16, P[0], P[1], 12, 8, 3); g.forme(26, 12, 62, k => k < 0.2 ? 5 + k * 20 : 9 + k * 9, teinte(P[0], -0.1), P[1], 0.42); g.disque(26, 14, 8, 9, teinte(P[0], 0.04)); g.disque(26, 16, 5, 6, "#12121c"); g.r(23, 15, 2, 2, "#6affd8"); g.r(27, 15, 2, 2, "#6affd8"); g.r(12, 36, 26, 5, teinte(P[0], 0.05)); g.trait(43, 78, 40, 8, 2, "#8a7a6a"); for (let i = 0; i < 26; i++) g.r(41 - i, 8 - Math.sin(i / 25 * 2.2) * 6 + i * 0.35, 2, 3 - i / 12, "#c8d0dc"); [18, 26, 33].forEach(x => g.trait(x, 46, x - 1, 72, 1, P[1])); });
    const tombe = i => figure(26, 34, g => { if (i) { g.r(10, 2, 6, 32, P[0]); g.r(3, 9, 20, 6, P[0]); g.r(14, 2, 2, 32, P[1]); g.disque(13, 12, 8, 8, P[0]); g.vide(9, 8, 3, 3); g.vide(15, 8, 3, 3); g.vide(9, 14, 3, 3); g.vide(15, 14, 3, 3); g.r(11, 2, 4, 32, P[0]); g.r(3, 10, 20, 4, P[0]); } else { g.forme(13, 2, 32, k => Math.min(10, 3 + k * 50), P[0], P[1]); g.r(7, 13, 11, 2, P[1]); g.r(8, 18, 9, 1, P[1]); g.r(8, 21, 7, 1, P[1]); } mousse(g, 3, 24, 20, 8, ["#3a4a34", "#4c5e40"], i + 3); });
    const cierges = figure(26, 24, g => { [[4, 12], [9, 5], [14, 9], [19, 14]].forEach(([x, y]) => { g.r(x, y, 4, 24 - y, "#d8d0b8"); g.r(x + 2, y, 2, 24 - y, "#a09880"); g.r(x + 1, y - 4, 2, 4, "#8affe0"); g.p(x + 1, y - 5, "#e0fff4"); }); g.r(2, 21, 22, 3, "#c8c0a8"); });
    const arche = mur(27, 6, (g, w, h) => { pierres(g, 0, 0, w, h, P[0], P[1], 14, 8, 4); g.r(0, 0, w, 3, teinte(P[0], 0.15));
      for (let x = 12; x + 48 <= w + 12; x += 72) { const l = 48, m = l / 2; for (let i = 0; i < l; i++) { const a = Math.abs(i + 0.5 - m) / m, t = 12 + 40 * Math.pow(a, 1.7); g.vide(x + i, t, 1, h - t); g.r(x + i, t - 3, 1, 3, teinte(P[0], 0.22)); } g.r(x + m - 2, 12, 4, h - 12, P[0]); g.r(x + m + 1, 12, 1, h, P[1]); g.r(x, 52, l, 4, P[0]); g.r(x, 55, l, 1, P[1]); for (let k = 0; k < 2; k++) { g.disque(x + m, 34, 9 - k * 4, 9 - k * 4, k ? "#1a1a28" : P[0]); } g.vide(x + m - 3, 31, 7, 7); g.r(x - 3, 40, 4, h, teinte(P[0], 0.1)); g.r(x + l, 40, 4, h, P[1]); }
      for (let x = 0; x < w; x++) g.vide(x, 0, 1, Math.max(0, bruit(x / 30, 6, 4) - 0.62) * 90); });
    return { nom: "La Crypte des Échos", accent: "#6affd0", dehors: etendue(["#1e2420", "#282e28", "#343a32"]), u: { sombre: 0.52 }, ciel: lune("#dfe6ff", 0.3, 0.4, 0.26),
      sol: dallage((x, y, d, a, X, Y) => { const n = grain(x, y, 8); if (d > 6.3 + n) return null; for (const [r, e] of [[1.2, 0.06], [2, 0.055], [2.9, 0.05], [3.9, 0.045], [5, 0.04]]) if (anneau(d, r, e)) return R; if (anneau(d, 3.4, 0.3)) { const s = a / TAU * 18, i = Math.floor(s), lx = (frac(s) - 0.5) * 1.1, ly = (d - 3.4) / 0.3; if (Math.abs(lx) < 0.3 && ((hash2(i, 1, 5) > 0.4 && Math.abs(lx) < 0.05) || (Math.abs(ly - (hash2(i, 2, 5) - 0.5)) < 0.16) || Math.abs(lx * 2 - ly * (hash2(i, 3, 5) > 0.5 ? 1 : -1)) < 0.12)) return R; }
        const c = carreaux(x, y, 1.05, 7); if (c.joint) return d < 5.2 && n > 0.55 ? R2 : J; return rampe(D, c.ton * 0.6 + n * 0.4, X, Y); }),
      murs: [{ R: 9.4, tex: arche }],
      objets: [autour(arbreMort(96, 110, "#1e1a20", 9, 0, { voile: ["#20203a", 0.3] }), -30, 14), autour(arbreMort(96, 110, "#1e1a20", 4, 0, { voile: ["#20203a", 0.3] }), 34, 14), autour(faucheuse, AXE - 4, 7.5), autour(faucheuse, 33, 7.5, { miroir: true }), autour(tombe(1), -47, 6.6), autour(tombe(0), 46, 6.7), autour(tombe(0), -60, 6.1), autour(tombe(1), 60, 6.2), autour(tombe(1), -6, 8), autour(tombe(1), 16, 8.1),
        autour(cierges, -30, 6, { lum: { r: 2.4, coul: "#5af0d0", z: 0.9 } }), autour(cierges, 22, 6.1, { lum: { r: 2.4, coul: "#5af0d0", z: 0.9 } }), ...paire(cierges, 48, 5.2, { lum: { r: 2.4, coul: "#5af0d0", z: 0.9 } })] };
  };

  // p07 — l'Hydre aux Trois Visages : trois têtes de pierre, et leur reflet dans l'eau
  A.lac = u => {
    const P = ["#7c94a0", "#4a5e6c"], D = rgbs(["#8a9a9e", "#a2b2b4", "#bccac8"]), B = rgbs(["#2a6a8a", "#3a86a6"]), J = rgb("#4e6068");
    const hydre = s => figure(76, 104, g => {   // s : sens de la courbure du cou
      for (let k = 0; k < 84; k++) { const q = k / 84, y = 103 - k, x = 38 + Math.sin(q * 2.6) * 11 * s, e = 13 - q * 5; g.r(x - e, y, 2 * e, 1, P[0]); g.r(x + e * 0.35, y, e * 0.65, 1, P[1]); g.r(x - e * 0.5, y, e * 0.8, 1, k % 6 < 1 ? P[1] : teinte(P[0], 0.24)); if (k % 9 < 5) g.r(x + e, y, 5 - k % 9, 1, "#3a6a78"); if (k % 9 < 5) g.r(x - e - 5 + k % 9, y, 5 - k % 9, 1, "#5a8e9c"); }
      const X = 38 + Math.sin(2.6) * 11 * s, Y = 24;
      [-1, 1].forEach(c => { g.trait(X + c * 9, Y - 8, X + c * 17, 1, 4, P[1]); g.trait(X + c * 9, Y - 8, X + c * 15, 4, 2, teinte(P[0], 0.2)); for (let j = 0; j < 14; j++) g.r(X + (c > 0 ? 13 : -13 - (14 - j) * 0.7), Y - 6 + j, (14 - j) * 0.7, 1, j % 4 ? "#4a8090" : "#2e5a68"); });
      g.forme(X, Y - 11, 20, k => 10 + Math.sin(k * 2.6) * 6, P[0], P[1], 0.32); g.r(X - 12, Y - 7, 24, 2, teinte(P[0], 0.25));
      [-1, 1].forEach(c => { g.r(X + c * 7 - 3, Y - 4, 6, 4, "#0c1820"); g.r(X + c * 7 - 1, Y - 4, 3, 3, "#7afaff"); g.r(X + c * 3 - 1, Y + 5, 2, 2, P[1]); });
      g.r(X - 11, Y + 9, 22, 9, "#0c1820"); for (let t = -10; t < 10; t += 4) { g.r(X + t, Y + 9, 2, 4, "#e8f0ee"); g.r(X + t + 1, Y + 15, 2, 3, "#c8d4d2"); } g.forme(X, Y + 18, 5, k => 11 - k * 5, P[0], P[1], 0.35);
      g.r(X - 4, Y + 13, 8, 88 - Y, "#7ad0ea"); g.r(X - 2, Y + 13, 3, 88 - Y, "#e8faff"); for (let j = Y + 16; j < 100; j += 5) g.r(X - 4 + (j % 3) * 2, j, 2, 2, "#b0e8f6"); g.disque(X, 100, 13, 3, "#c8f0fa");
    }, { relief: 0.25 });
    const falaise = mur(40, 7, (g, w, h) => { for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) { const v = bruit(x / 7, y / 15, 4) * 0.7 + bruit(x / 2.5, y / 5, 5) * 0.3; g.p(x, y, v < 0.38 ? "#263844" : v < 0.56 ? "#34505c" : "#466470"); } for (let x = 0; x < w; x++) { const t = 3 + bruit(x / 13, 2, 6) * 14; g.r(x, 0, 1, t, ["#24502e", "#2e643a", "#3c7a48"][hash2(x, 1, 2) * 3 | 0]); g.vide(x, 0, 1, bruit(x / 21, 7, 6) * 12); }
      [30, 118, 204, 330, 452, 560].forEach((X, n) => { const l = 12 + (n % 3) * 8; for (let i = 0; i < l; i++) { const c = hash2(i, n, 3); g.r(X + i, 8, 1, h - 8, c < 0.3 ? "#7ac0d8" : c < 0.7 ? "#b0e0ee" : "#f0fcff"); } g.r(X - 5, h - 8, l + 10, 8, "#d8f2fa"); }); });
    return { nom: "Le Miroir des Trois Visages", accent: "#6af0d8", dehors: etendue(["#0e3450", "#164868", "#1e5c80"], true, "#5aa8c8"), liquide: true, u: { sombre: 0.44 },
      sol: dallage((x, y, d, a, X, Y) => { const n = grain(x, y, 6); if (d > 5.7) return null; if (d > 5.45) return rgb("#2e3e48"); if (d > 5.1) return rampe(D, 0.5 + n * 0.5, X, Y);
        const o = d + Math.sin(a * 12) * 0.16; if (d > 3.7 && d < 5.1) { const k = frac(o * 2.4); return k < 0.5 ? rampe(B, n, X, Y) : rampe(D, n, X, Y); } if (anneau(d, 3.6, 0.09)) return rgb("#d8b050");
        const t3 = frac(a / TAU * 3 + 0.5), b3 = Math.abs(t3 - 0.5) * 2; if (d < 3.2 && d > 0.7 && b3 < Math.sin(Math.min(1, d / 3.2) * Math.PI) * 0.62) return b3 < Math.sin(Math.min(1, d / 3.2) * Math.PI) * 0.62 - 0.12 ? rampe(B, n, X, Y) : rgb("#d8b050"); const c = couronnes(d, a, 1.2, 3); return c.joint ? J : rampe(D, c.ton * 0.6 + n * 0.4, X, Y); }),
      murs: [{ R: 14, tex: falaise, voile: ["#1c4058", 0.2] }],
      objets: [autour(hydre(1), -38, 8.2, { reflet: true, sansOmbre: true, e: 0.9 }), autour(hydre(-0.6), -17, 9, { reflet: true, sansOmbre: true }), autour(hydre(-1), 31, 8.2, { reflet: true, sansOmbre: true, e: 0.9 }), ...paire(vasque(P[0], 32, "bleu"), 58, 5.2, feu("#6ae0ff", 1.8, "bleu"))] };
  };

  // p08 — la Fée des Métaphores : le rond de sorcières géant
  A.enchante = u => {
    const M = rgbs(["#241c48", "#30265c", "#3e3272"]), L = rgb("#c8a0ff"), Cy = rgb("#7af0ff"), Ro = rgb("#ff8ae0");
    const champi = (w, h, c, gr) => figure(w, h, g => { const m = w / 2, ch = h * 0.42; g.forme(m, ch * 0.75, h - ch * 0.75, k => w * (0.09 + 0.05 * Math.pow(k, 2)), "#d8cce8", "#9a88b8", 0.4); g.forme(m, ch * 0.9, 5, k => w * 0.3 * (1 - k * 0.5), "#8a74a8"); g.forme(m, 0, ch, k => w * 0.49 * Math.sqrt(1 - Math.pow(1 - k, 2)), c, teinte(c, -0.35), 0.32); g.r(m - w * 0.46, ch - 2, w * 0.92, 2, teinte(c, -0.45)); g.r(m - w * 0.42, ch, w * 0.84, 1, "#ffc8f4");
      for (let i = 0; i < 9; i++) { const k = 0.25 + hash2(i, gr, 1) * 0.6, X = m + (hash2(i, gr, 2) - 0.5) * w * 0.8 * Math.sqrt(k), r = 1.5 + hash2(i, gr, 3) * w * 0.045; if (Math.abs(X - m) < w * 0.47 * Math.sqrt(1 - (1 - k) ** 2) - r) g.disque(X, k * ch, r, r * 0.8, teinte(c, 0.62)); } }, { relief: 0.25 });
    const grandArbre = figure(200, 140, g => { g.forme(100, 40, 100, k => 13 + Math.pow(Math.abs(k - 0.35), 2) * 60, "#3a2a56", "#241a3a", 0.5); for (let i = 0; i < 6; i++) g.trait(100, 70, 100 + (i - 2.5) * 34, 34 + Math.abs(i - 2.5) * 5, 5, "#3a2a56"); [[30, 40, 32], [72, 24, 36], [126, 24, 36], [170, 42, 32], [100, 40, 34], [50, 56, 26], [150, 58, 26]].forEach(([x, y, r], i) => masse(g, x, y, r, r * 0.62, ["#2e1660", "#4c268a", "#7a42c0", "#b07af0"], 5 + i * 2, 0.08)); for (let i = 0; i < 90; i++) { const x = hash2(i, 1, 9) * 190 + 5, y = hash2(i, 2, 9) * 72 + 4; g.p(x, y, i % 3 ? "#e8c0ff" : "#8af4ff"); } for (let i = 0; i < 24; i++) { const x = 14 + i * 7.4, l = 8 + hash2(i, 3, 3) * 26; for (let y = 0; y < l; y += 2) g.p(x, 62 + y, y > l - 4 ? "#8af4ff" : "#7a5ac0"); } }, { voile: ["#2a1450", 0.12] });
    const orbe = c => figure(10, 10, g => { g.disque(5, 5, 3.6, 3.6, teinte(c, -0.3)); g.disque(4, 4, 1.6, 1.6, "#ffffff"); }, { net: true, relief: 0 });
    return { nom: "Le Rond des Fées", accent: "#ff8ae8", dehors: etendue(["#1a1436", "#241c48", "#30265a"]), u: { sombre: 0.46 },
      sol: dallage((x, y, d, a, X, Y) => { const n = grain(x, y, 7); if (d > 7.6) return null; const p = Math.abs(Math.cos(a * 4)) * 4.1, p2 = Math.abs(Math.sin(a * 4)) * 2.6; if (d < 5.6) { if (anneau(d, 5.3, 0.06) || anneau(d, 4.75, 0.04)) return L; if (Math.abs(d - p) < 0.075 && d > 0.6) return Ro; if (Math.abs(d - p2) < 0.06 && d > 0.5) return Cy; if (anneau(d, 5.02, 0.17) && frac(a / TAU * 40) < 0.5 && hash2(Math.floor(a / TAU * 40), Math.floor(d * 9), 4) > 0.42) return Cy; }
        if (hash2(X, Y, 12) > 0.993) return hash2(X, Y, 3) > 0.5 ? Cy : Ro; const k = Math.max(0, 1 - Math.abs(d - 5) * 1.4) * 0.35; return mel(rampe(M, n, X, Y), [140, 90, 220], k * n); }),
      murs: [{ R: 12, tex: mur(38, 5, (g, w, h) => { for (let i = 0; i < 46; i++) { const x = i * 13.3, r = 14 + hash2(i, 1, 4) * 12; masse(g, x, h - r * 0.9, r, r * 0.9, ["#1c1040", "#2c1a5c", "#40287e", "#5a3aa4"], 3 + i, 0.08); } for (let i = 0; i < 120; i++) g.p(hash2(i, 5, 5) * w, h - hash2(i, 6, 5) * 46, i % 2 ? "#c8a0ff" : "#7ae8ff"); }), voile: ["#241250", 0.15] }],
      objets: [autour(grandArbre, -10, 11.4, { e: 0.98 }), ...paire(champi(66, 88, "#a83ac8", 3), 33, 7.6, { lum: { r: 2.6, coul: "#d06af0", z: 2.4 } }), autour(champi(44, 54, "#3a7ad0", 5), -49, 6.8, { lum: { r: 2.4, coul: "#7ae0ff", z: 1.8 } }), autour(champi(48, 60, "#d0488a", 6), 50, 6.9, { lum: { r: 2.4, coul: "#ff8ad0", z: 2 } }), autour(champi(38, 40, "#d0488a", 8), -21, 7.2, { lum: { r: 2, coul: "#ff8ad0", z: 1.4 } }), autour(champi(38, 44, "#3a7ad0", 2), 20, 7.7, { lum: { r: 2, coul: "#7ae0ff", z: 1.5 } }), autour(champi(70, 84, "#6a48d8", 7), -66, 6.6), autour(champi(70, 90, "#a83ac8", 9), 66, 6.8),
        ...[[-40, 6, 3.6, "#ffb0f0"], [-12, 7, 4, "#a0f0ff"], [16, 6.5, 3.8, "#ffb0f0"], [42, 6, 3, "#a0f0ff"], [-26, 5.6, 2.2, "#a0f0ff"]].map(([an, R, z, c]) => autour(orbe(c), an, R, { z, lum: { r: 1, coul: c, z } }))] };
  };

  // p09 — le Jardinier des Mots : le cœur d'un labyrinthe de haies
  A.jardin = u => {
    const F = u.feuille, W = ["#e4dccc", "#a89e8c"], M = rgbs(["#c8bca6", "#dcd0ba", "#efe6d4"]), V = rgbs(["#8a4a5e", "#a45c72"]), G = rgbs(["#a8946c", "#bca880"]), J = rgb("#7a6e5c"), RO = ["#e0507a", "#ff8ab0", "#ffd0e0"];
    const haie = (n, h, gr, fl) => mur(n, h, (g, w, H) => { for (let x = 0; x < w; x++) for (let y = 3; y < H; y++) { const v = bruit(x / 4, y / 4, gr) * 0.6 + hash2(x, y, gr) * 0.4 - (y / H) * 0.12; g.p(x, y, F[v < 0.3 ? 0 : v < 0.5 ? 1 : v < 0.7 ? 2 : 3]); } for (let x = 0; x < w; x++) { g.r(x, 2 + (hash2(x, 3, gr) * 3 | 0), 1, 3, F[3]); if (hash2(x, 7, gr) > 0.5) g.p(x, 1, F[2]); } for (let i = 0; i < fl; i++) { const x = hash2(i, 1, gr) * w | 0, y = 6 + hash2(i, 2, gr) * (H - 12) | 0; g.r(x, y, 3, 3, RO[i % 2]); g.p(x + 1, y + 1, RO[2]); } });
    const topiaire = i => figure(34, 74, g => { g.r(8, 60, 18, 14, W[0]); g.r(20, 60, 6, 14, W[1]); g.r(6, 58, 22, 3, teinte(W[0], 0.2)); g.r(15, 46, 4, 14, "#5a3a22"); if (i) for (let k = 0; k < 4; k++) masse(g, 17 + (k % 2 ? 2 : -2), 48 - k * 13, 13 - k * 2.6, 6.5, F, 4 + k, 0.05); else [[46, 12], [28, 9], [13, 6]].forEach(([y, r], k) => masse(g, 17, y, r, r, F, 6 + k, 0.04)); });
    const tonnelle = figure(104, 90, g => { [6, 90].forEach(x => { fut(g, x, 26, 9, 60, W[0]); g.r(x - 2, 84, 13, 6, W[0]); g.r(x - 2, 24, 13, 4, W[0]); }); for (let e = 0; e < 5; e++) for (let i = 0; i <= 90; i++) { const a = i / 90 * Math.PI; g.p(52 - Math.cos(a) * (45 - e), 32 - Math.sin(a) * (29 - e), e % 4 ? W[0] : W[1]); } for (let i = 0; i <= 70; i++) { const a = i / 70 * Math.PI, x = 52 - Math.cos(a) * 44, y = 32 - Math.sin(a) * 28; if (hash2(i, 1, 3) > 0.25) { g.r(x - 2, y - 2, 5, 4, F[1 + i % 3]); if (i % 4 === 0) { g.r(x - 1, y - 2, 4, 4, RO[(i / 4) % 2]); g.p(x, y - 1, RO[2]); } } } [8, 92].forEach((x, k) => mousse(g, x - 4, 28, 15, 50, F.slice(1), 3 + k)); });
    const statue = figure(28, 72, g => { g.r(4, 52, 20, 20, W[0]); g.r(18, 52, 6, 20, W[1]); g.r(2, 50, 24, 3, teinte(W[0], 0.25)); g.forme(14, 12, 40, k => 4 + k * 5, W[0], W[1], 0.4); g.disque(14, 8, 4, 5, W[0]); g.trait(10, 20, 4, 32, 3, W[0]); g.trait(18, 20, 24, 12, 3, W[1]); g.r(22, 6, 5, 6, "#e0507a"); });
    return { nom: "Le Cœur du Labyrinthe", accent: "#ffa0c0", dehors: etendue(["#2c5a26", "#366a2e", "#427a38"]), u: { sombre: 0.42, clarte: 0.35 },
      sol: dallage((x, y, d, a, X, Y) => { const n = grain(x, y, 5); if (d > 7.2) return null; if (d > 6.1) return rampe(G, n, X, Y); if (d > 5.85) return J; const p = Math.abs(Math.cos(a * 3)) * 3.4, c = couronnes(d, a, 1.1, 5); if (anneau(d, 5.6, 0.1) || anneau(d, 3.9, 0.08)) return rampe(V, n, X, Y); if (d < p && d > 0.8) return d > p - 0.13 ? rgb("#c89a4a") : rampe(V, n, X, Y); if (d < 0.8) return rgb("#c89a4a"); if (d > 3.98 && d < 5.5) { const s = Math.floor(a / TAU * 28) + Math.floor((d - 3.98) / 0.76); return s & 1 ? rampe(V, n, X, Y) : rampe(M, n, X, Y); } return c.joint ? J : rampe(M, c.ton * 0.5 + n * 0.5, X, Y); }),
      murs: [{ R: 13, tex: haie(40, 5, 6, 30), voile: ["#2a4a4a", 0.25] }, { R: 10.6, tex: haie(34, 3.6, 4, 60), voile: ["#2a4a4a", 0.1] }, { R: 8.4, tex: haie(27, 2.1, 9, 90) }],
      objets: [autour(tonnelle, AXE + 3, 7.5, { e: 1, pied: 0.1 }), autour(topiaire(1), -37, 7.2), autour(topiaire(1), 22, 7.4), ...paire(statue, 49, 6.8), autour(topiaire(0), 36, 7), ...paire(topiaire(0), 64, 6.5), autour(vasque(W[0], 30), -58, 5.6, feu(null, 1.7)), autour(vasque(W[0], 30), 30, 6, feu(null, 1.7))] };
  };

  // p10 — le Sphinx des Racines : le parvis d'un temple, face aux deux sphinx
  A.desert = u => {
    const P = ["#cc9a60", "#8a5c34"], S = rgbs(["#b88a50", "#cc9e62", "#deb478"]), D = rgbs(["#a8784a", "#be8c58", "#d2a26a"]), J = rgb("#6e4826"), BL = rgb("#2a6a8a"), OR = rgb("#f0c04a");
    const sphinx = figure(92, 72, g => { g.r(4, 58, 84, 14, P[0]); g.r(4, 58, 84, 2, teinte(P[0], 0.25)); g.r(4, 70, 84, 2, P[1]); for (let x = 10; x < 86; x += 9) g.r(x, 62, 4, 6, "#a8482a"); g.forme(34, 30, 28, k => 28 + k * 2, teinte(P[0], -0.18), P[1], 0.2); g.disque(14, 46, 12, 14, teinte(P[0], -0.1)); g.forme(14, 40, 16, k => 4 + k * 5, P[1]); g.r(58, 50, 28, 8, P[0]); g.r(58, 56, 28, 2, P[1]); g.r(80, 50, 6, 8, teinte(P[0], 0.15)); g.r(50, 24, 16, 30, teinte(P[0], 0.04)); g.forme(62, 2, 34, k => 9 + k * 9, "#2e6a90", "#1e4a68", 0.4); for (let y = 6; y < 34; y += 4) g.forme(62, y, 1, () => 9 + (y - 2) / 34 * 9, "#f0c04a"); g.r(55, 8, 15, 19, "#b07c48"); g.r(66, 8, 4, 19, P[1]); g.r(57, 14, 4, 2, "#2a1a10"); g.r(64, 14, 4, 2, "#2a1a10"); g.r(61, 15, 3, 6, P[0]); g.r(59, 23, 7, 1, P[1]); g.r(61, 27, 4, 8, "#e0b040"); g.r(60, 0, 5, 5, "#f0c04a"); g.trait(4, 56, 2, 36, 3, P[1]); });
    const obelisque = figure(26, 96, g => { g.r(2, 86, 22, 10, P[0]); g.r(2, 86, 22, 2, teinte(P[0], 0.2)); g.forme(13, 10, 76, k => 6 + k * 3, P[0], P[1], 0.38); g.forme(13, 1, 10, k => k * 6.5, "#f8d868", "#c89430", 0.4); for (let y = 18; y < 82; y += 9) { const n = hash2(y, 3, 3) * 3 | 0; g.r(10, y, 4, 1, "#7a4a28"); if (n === 0) g.r(11, y, 1, 5, "#7a4a28"); else if (n === 1) { g.r(10, y, 1, 5, "#7a4a28"); g.r(10, y + 4, 4, 1, "#7a4a28"); } else g.r(10, y + 3, 4, 2, "#2e6a90"); } });
    const pyramide = figure(230, 130, g => { for (let y = 0; y < 130; y++) { const d = y * 0.88; g.r(115 - d, y, d, 1, y % 6 < 1 ? "#a87848" : "#c49058"); g.r(115, y, d, 1, y % 6 < 1 ? "#5e3c24" : "#7a5232"); } }, { net: true, relief: 0, voile: ["#6a3a2a", 0.35] });
    const temple = mur(48, 5, (g, w, h) => { pierres(g, 0, 0, w, h, P[0], P[1], 22, 10, 6); g.r(0, 0, w, 5, teinte(P[0], 0.18)); g.r(0, 5, w, 1, P[1]); for (let x = 0; x < w; x += 12) { g.r(x, 7, 6, 5, "#2e6a90"); g.r(x + 6, 7, 6, 5, "#a8482a"); } g.r(0, 12, w, 1, P[1]);
      for (let x = 0; x < w; x += 48) { fut(g, x + 16, 14, 16, h - 14, teinte(P[0], 0.06)); g.r(x + 13, 14, 22, 6, "#2e8a6a"); g.r(x + 13, 19, 22, 2, "#f0c04a"); g.r(x + 14, h - 5, 20, 5, P[0]); for (let y = 28; y < h - 10; y += 14) { g.r(x + 16, y, 16, 1, "#a8482a"); g.r(x + 16, y + 2, 16, 1, "#2e6a90"); } for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const X = x + 37 + i * 5, Y = 26 + j * 12, n = hash2(i + x, j, 8); g.r(X % w, Y, 3, 1, "#7a4a28"); if (n > 0.5) g.r(X % w, Y, 1, 6, "#7a4a28"); else if (n > 0.25) g.r((X + 2) % w, Y + 2, 1, 5, "#7a4a28"); else g.r(X % w, Y + 3, 3, 3, "#2e6a90"); } } });
    return { nom: "Le Parvis du Sphinx", accent: "#ffc050", dehors: etendue(["#b0824c", "#c4965c", "#d8ac70"]), u: { sombre: 0.34, clarte: 0.6 },
      sol: dallage((x, y, d, a, X, Y) => { const n = grain(x, y, 4), sable = bruit(x * 0.55 + 4, y * 0.55, 14); if (d > 7.4) return null; if (sable > 0.66 + 0.1 * n || d > 6.4 + n * 0.6) return rampe(S, n, X, Y); const c = carreaux(x, y, 1.25, 9), ry = Math.abs(frac(a / TAU * 16) - 0.5) * 2; if (d < 1.5) return anneau(d, 1.4, 0.1) ? BL : OR; if (d < 3.3 && ry < 0.55 * (1 - (d - 1.5) / 1.8)) return OR; if (anneau(d, 3.7, 0.11)) return BL; if (anneau(d, 3.95, 0.06) || anneau(d, 5.7, 0.06)) return OR; return c.joint ? J : rampe(D, c.ton * 0.6 + n * 0.4, X, Y); }),
      murs: [{ pans: [[-9.4, -7.6, 8.6, -7.6, 0], [-16, 6, -9.4, -7.6, 24], [8.6, -7.6, 15.2, 6, 18]], R: 0, rang: 9, tex: temple }],
      objets: [autour(pyramide, -16, 32, { e: 1.15 }), autour(pyramide, 24, 38, { e: 1.2 }), autour(obelisque, -5, 7.8), autour(obelisque, -52, 7), autour(obelisque, 52, 7), autour(sphinx, -27, 6.8), autour(sphinx, 31, 6.9, { miroir: true }), ...paire(vasque(P[0], 34), 62, 5.4, feu(null, 1.95))] };
  };

  // p11 — le Kraken des Liens : le pont d'un navire pris dans ses tentacules
  A.archipel = u => {
    const B = rgbs(["#6a4a2c", "#7e5a36", "#946c42"]), J = rgb("#2e1e12"), BO = ["#8a6238", "#4e341c"];
    const tentacule = (w, h, s, gr) => figure(w, h, g => { for (let k = 0; k < h * 1.25; k++) { const q = k / (h * 1.25), a = q * 1.25, bout = Math.max(0, q - 0.62) / 0.38, x = w / 2 + Math.sin(a * 2.7 + gr) * w * 0.17 * (0.3 + q) + s * bout * bout * w * 0.3, y = h - k * 0.98 * (1 - bout * 0.32) + bout * bout * h * 0.16, e = (w * 0.17) * Math.pow(1 - q, 0.75) + 1.5; g.disque(x, y, e, 2, "#5a3a8a"); g.r(x + e * 0.25, y, e * 0.75, 2, "#382260"); g.r(x - e * 0.85, y, e * 0.3, 2, "#8a62c0"); if (k % 6 === 0 && e > 2) { g.disque(x + s * e * 0.55, y, Math.max(1, e * 0.26), Math.max(1, e * 0.24), "#e0a8c8"); g.p(x + s * e * 0.55, y, "#8a4a70"); } } });
    const mat = figure(116, 140, g => { fut(g, 54, 0, 8, 140, "#7a5632"); g.r(10, 26, 96, 4, BO[0]); g.r(10, 29, 96, 1, BO[1]); g.r(20, 78, 78, 4, BO[0]); g.r(20, 81, 78, 1, BO[1]); for (let x = 14; x < 102; x++) { const l = 40 + Math.sin((x - 14) / 88 * Math.PI) * 8, tr = bruit(x / 7, 3, 5); g.r(x, 30, 1, l - (tr > 0.6 ? (tr - 0.6) * 90 : 0), x % 13 < 2 ? "#a89878" : "#d8c8a4"); } g.c.clearRect(30, 44, 9, 13); g.c.clearRect(76, 50, 12, 9); for (let i = 0; i < 26; i++) g.r(47 + (i % 7) * 3, 44 + (i * 5) % 19, 2, 2, "#8a3a3a"); fut(g, 54, 30, 8, 110, "#7a5632"); for (let i = 0; i < 7; i++) { g.trait(58, 82, 26 + i * 0, 138, 1, "#3a2a1a"); g.trait(58, 82, 90, 138, 1, "#3a2a1a"); g.r(54 - i * 4, 90 + i * 7, 8 + i * 8, 1, "#3a2a1a"); } });
    const barre = figure(56, 52, g => { fut(g, 24, 26, 8, 26, BO[0]); g.r(18, 48, 20, 4, BO[1]); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.trait(28, 22, 28 + Math.cos(a) * 20, 22 + Math.sin(a) * 20, 3, BO[0]); } for (let i = 0; i < 90; i++) { const a = i / 90 * TAU; g.r(28 + Math.cos(a) * 14 - 1, 22 + Math.sin(a) * 14 - 1, 3, 3, i % 9 < 2 ? "#e0b050" : BO[0]); } g.disque(28, 22, 4, 4, "#e0b050"); });
    const fanal = figure(16, 34, g => { g.r(7, 14, 3, 20, BO[1]); g.r(3, 2, 10, 2, "#3a3030"); g.r(4, 4, 8, 10, "#ffc050"); g.r(6, 5, 4, 8, "#fff0b0"); g.r(3, 14, 10, 2, "#3a3030"); });
    const tonneau = figure(24, 28, g => { g.forme(12, 0, 28, k => 9 + Math.sin(k * Math.PI) * 3, BO[0], BO[1]); [4, 13, 22].forEach(y => g.r(1, y, 22, 2, "#4a4a52")); });
    const coque = x => 6.1 - Math.pow(Math.max(0, -(x + 1)), 2) * 0.075;   // la proue se resserre vers le fond
    return { nom: "L'Épave du Kraken", accent: "#8a90ff", dehors: etendue(["#0a2440", "#103454", "#18486c"], true, "#8ac0d8"), liquide: true, meteo: ["pluie"], u: { sombre: 0.46, clarte: 0.2 }, ciel: orage,
      sol: dallage((x, y, d, a, X, Y) => { const n = grain(x, y, 4), b = coque(y); if (y < -7.2 || Math.abs(x) > b) { return Math.abs(x) < b + 0.5 && n > 0.45 && y > -7.6 ? rgb("#c8e4ee") : null; } if (Math.abs(x) > b - 0.35 || y < -6.95) return rgb("#3e2a18"); const p = Math.floor(x / 0.5), l = y / 2.6 + p * 0.41;
        const ry = Math.abs(((a / TAU * 8 + 8.5) % 1) - 0.5) * 2, pr = Math.floor(a / TAU * 8 + 0.5) & 1 ? 2.1 : 3.3; if (anneau(d, 3.5, 0.06) || anneau(d, 2.2, 0.04)) return rgb("#d8b060"); if (d < pr && ry < (1 - d / pr) * 0.75) return frac(a / TAU * 8 + 0.5) < 0.5 ? rgb("#c8a060") : rgb("#5a2a20");
        if (frac(x / 0.5) < 0.1 || frac(l) < 0.025) return J; return rampe(B, hash2(p, Math.floor(l), 5) * 0.6 + bruit(x * 7, y * 0.8, 3) * 0.4, X, Y); }),
      murs: [{ pans: [[-6.3, 4, -6.4, -1, 0], [-6.4, -1, -5.6, -4.4, 5], [-5.6, -4.4, -3.6, -6.35, 8.5], [-3.6, -6.35, 2.8, -6.35, 11.3], [2.8, -6.35, 4.8, -4.4, 17.7], [4.8, -4.4, 5.6, -1, 20.5], [5.6, -1, 5.5, 4, 24]], R: 0, rang: 6.9, tex: mur(8, 1.1, (g, w, h) => { g.r(0, 0, w, 3, BO[0]); g.r(0, 0, w, 1, teinte(BO[0], 0.3)); g.r(0, 3, w, 1, BO[1]); for (let x = 2; x < w; x += 10) { g.r(x, 3, 4, h - 3, BO[0]); g.r(x + 3, 3, 1, h, BO[1]); } g.r(0, h - 5, w, 5, "#5e4024"); g.r(0, h - 5, w, 1, BO[0]); }) }],
      objets: [autour(tentacule(70, 104, 1, 0.4), -30, 10.5, { reflet: true, sansOmbre: true }), autour(tentacule(64, 92, -1, 1.4), 31, 10, { reflet: true, sansOmbre: true }), autour(tentacule(60, 80, 1, 2.2), 13, 11.5, { reflet: true, sansOmbre: true }), autour(tentacule(56, 72, -1, 0.9), -14, 12, { reflet: true, sansOmbre: true }), autour(tentacule(74, 92, 1, 1.1), -58, 8.8, { reflet: true, sansOmbre: true }), autour(tentacule(74, 92, -1, 2.6), 60, 8.8, { reflet: true, sansOmbre: true }),
        autour(mat, -21, 6.2, { pied: 0.08 }), autour(barre, 24, 6, { pied: 0.2 }), autour(tonneau, -46, 5.6), autour(tonneau, -40, 6.1), autour(tonneau, 47, 5.6), ...paire(fanal, 33, 6.4, { z: 0.9, lum: { r: 3.4, coul: "#ffb04a", z: 2.4 } }), ...paire(fanal, 63, 5.9, { z: 0.9, lum: { r: 3.2, coul: "#ffb04a", z: 2.4 } })] };
  };

  // p12 — le Seigneur du Volcan : une île de basalte dans la caldeira
  A.volcan = u => {
    const D = rgbs(["#2a2426", "#38302f", "#483e3a"]), J = rgb("#141012"), L = rgbs(["#c83a08", "#f0700e", "#ffb83a"]);
    const orgues = (n, h, gr) => figure(n * 10, h, g => { for (let i = 0; i < n; i++) { const t = h * (0.05 + 0.6 * Math.pow(Math.abs(i - (n - 1) / 2) / (n / 2), 1.4) * (0.6 + hash2(i, gr, 3) * 0.6)), x = i * 10; g.r(x, t, 4, h - t, "#584a46"); g.r(x + 4, t, 4, h - t, "#3c3230"); g.r(x + 8, t, 2, h - t, "#221c1c"); g.r(x, t, 10, 3, "#7a6862"); for (let y = t + 8 + hash2(i, 1, gr) * 8; y < h; y += 13) g.r(x, y, 10, 1, "#1c1616"); if (hash2(i, 5, gr) > 0.45) for (let y = h * 0.55; y < h; y++) if (hash2(y >> 2, i, gr) > 0.3) g.r(x + 9, y, 1, 1, y > h * 0.8 ? "#ffb83a" : "#f0600e"); } });
    const crane = figure(70, 54, g => { g.disque(35, 24, 27, 22, "#94846e"); g.disque(44, 28, 18, 18, "#6e5e4e"); g.r(17, 36, 36, 16, "#84745f"); [-1, 1].forEach(s => { for (let i = 0; i < 24; i++) g.disque(35 + s * (22 + i * 0.5), 14 - i * 0.55 + Math.pow(i / 14, 2) * 1.5, 4 - i * 0.14, 3 - i * 0.09, i % 5 ? "#6a5a4c" : "#4a3e36"); g.disque(35 + s * 11, 25, 7, 6, "#180c0a"); g.disque(35 + s * 11, 26, 3, 3, "#ff7a1a"); }); g.forme(35, 32, 8, k => 1 + k * 3, "#2a1a14"); for (let x = 18; x < 53; x += 5) { g.r(x, 43, 3, 8, "#e0d4bc"); g.r(x + 3, 43, 2, 9, "#2a1a14"); } });
    const paroi = mur(46, 8, (g, w, h) => { for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) { const v = bruit(x / 6, y / 17, 7) * 0.7 + bruit(x / 2, y / 5, 5) * 0.3 - (y / h) * 0.05; g.p(x, y, v < 0.36 ? "#1a1214" : v < 0.55 ? "#2a1e1e" : v < 0.72 ? "#3a2a28" : "#4a3632"); } for (let x = 0; x < w; x++) g.vide(x, 0, 1, bruit(x / 17, 3, 8) * 34); [[40, 10], [168, 18], [262, 8], [400, 16], [520, 10], [640, 14]].forEach(([X, l], n) => { for (let y = 26; y < h; y++) { const o = Math.sin(y / 11 + n) * 3, e = l * (0.75 + y / h * 0.6); g.r(X + o, y, e, 1, "#d8480a"); g.r(X + o + e * 0.2, y, e * 0.6, 1, "#ff8a1e"); g.r(X + o + e * 0.38, y, e * 0.24, 1, "#ffd870"); } }); for (let x = 0; x < w; x++) g.r(x, h - 2 - hash2(x >> 1, 2, 4) * 4, 1, 6, "#ff9a2a"); });
    return { nom: "La Caldeira", accent: "#ff6a20", dehors: etendue(LIQ.lave.fond, true, "#ffd060"), u: { sombre: 0.36, nuit: "26,4,0" }, chaleur: true,
      sol: dallage((x, y, d, a, X, Y) => { const n = grain(x, y, 6), b = 6 + bruit(a * 2.2 + 9, 2, 5) * 1.1; if (d > b) return d < b + 0.16 ? rgb("#ffd870") : null; if (d > b - 0.3) return J;
        // pavage hexagonal du basalte
        const s = 0.62, qx = x / (s * 1.5), r0 = y / (s * 1.732) - (Math.round(qx) & 1) * 0.5; let hx = Math.round(qx), hy = Math.round(r0), m = 9, m2 = 9, id = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const cx = (hx + i) * s * 1.5, cy = (Math.round(y / (s * 1.732) - ((hx + i) & 1) * 0.5) + j + ((hx + i) & 1) * 0.5) * s * 1.732, e = Math.hypot(x - cx, y - cy); if (e < m) { m2 = m; m = e; id = hash2(Math.round(cx * 9), Math.round(cy * 9), 4); } else if (e < m2) m2 = e; }
        if (m2 - m < 0.09) return bruit(x * 0.8 + 5, y * 0.8, 31) > 0.5 + 0.16 * (1 - d / 7) ? rampe(L, n, X, Y) : J; return rampe(D, id * 0.65 + n * 0.35, X, Y); }),
      murs: [{ R: 14, tex: paroi, voile: ["#4a1206", 0.18] }],
      objets: [autour(crane, AXE + 1, 7.6, { e: 1.35, lum: { r: 2.2, coul: "#ff7a20", z: 1 } }), autour(orgues(7, 86, 3), -42, 7.8, { sansOmbre: true }), autour(orgues(8, 86, 3), 27, 7.8, { sansOmbre: true }), autour(orgues(6, 60, 6), -56, 7, { sansOmbre: true }), autour(orgues(6, 68, 9), 57, 7, { sansOmbre: true }), ...paire(vasque("#4a3e3c", 34), 44, 5.6, feu("#ff8a2a", 1.95))] };
  };

  // p13 — le Conteur Sans Fin : un cercle de pierres dressées, et une spirale au sol
  A.lande = u => {
    const P = ["#8e8a98", "#565264"], H = rgbs(["#3e3240", "#4c3e4c", "#5c4a5a"]), G = rgbs(["#2e3024", "#3c3e2c", "#4a4c36"]), Cl = rgbs(["#a8a2b0", "#c4becc"]);
    const trilithe = (h, gr, casse) => figure(64, h, g => { [[6, 0], [42, 1]].forEach(([x, i]) => { for (let y = 14; y < h; y++) { const o = Math.sin(y / 9 + gr + i * 2) * 1.2, l = 15 + Math.sin(y / 14 + i) * 1.4; g.r(x + o, y, l, 1, P[0]); g.r(x + o + l * 0.66, y, l * 0.34, 1, P[1]); g.r(x + o, y, 2, 1, teinte(P[0], 0.18)); } }); if (!casse) { g.r(1, 2, 61, 13, P[0]); g.r(1, 2, 61, 2, teinte(P[0], 0.22)); g.r(1, 13, 61, 2, P[1]); g.r(50, 2, 12, 12, teinte(P[0], -0.18)); } g.c.globalCompositeOperation = "source-atop"; for (let i = 0; i < 40; i++) g.p(4 + hash2(i, 1, gr) * 56, 6 + hash2(i, 2, gr) * (h - 8), hash2(i, 3, gr) > 0.5 ? P[1] : "#7a7a4a"); /* gravures */ [[13, 34], [49, 40]].forEach(([x, y]) => { for (let k = 0; k < 26; k++) { const a = k / 4; g.p(x + Math.cos(a) * k / 6, y + Math.sin(a) * k / 6, "#c8b0ff"); } }); mousse(g, 2, 3, 58, 12, ["#4a5434", "#626e42"], gr); g.c.globalCompositeOperation = "source-over"; });
    const menhir = (w, h, gr) => figure(w, h, g => { g.forme(w / 2, 1, h - 1, k => w * 0.5 * Math.min(1, 0.35 + Math.sqrt(k) * 0.75) - hash2(k * 20 | 0, gr, 1), P[0], P[1], 0.38); for (let i = 0; i < 12; i++) g.p(w * 0.25 + hash2(i, 1, gr) * w * 0.5, 6 + hash2(i, 2, gr) * (h - 8), P[1]); mousse(g, w * 0.2, 4, w * 0.5, 12, ["#4a5434", "#626e42"], gr); });
    const foyer = figure(26, 12, g => { g.trait(4, 9, 20, 4, 3, "#3a2416"); g.trait(5, 4, 21, 9, 3, "#4e301c"); for (let i = 0; i < 6; i++) g.disque(3 + i * 4, 10, 2.4, 1.8, i % 2 ? P[0] : P[1]); g.r(10, 4, 7, 3, "#ff9a30"); });
    const livre = figure(90, 62, g => { pierres(g, 24, 40, 42, 22, P[0], P[1], 14, 7, 3); g.r(20, 38, 50, 4, teinte(P[0], 0.15)); [-1, 1].forEach(s => { for (let x = 0; x < 40; x++) { const y = 16 - Math.sin(x / 40 * Math.PI) * 9 + x * 0.12; g.r(45 + s * x - (s < 0 ? 1 : 0), y, 1, 22, s < 0 ? "#b0a898" : "#8e8674"); g.r(45 + s * x - (s < 0 ? 1 : 0), y + 22, 1, 3, "#6a3a5a"); if (x > 5 && x < 35) for (let l = 0; l < 4; l++) if (hash2(x >> 2, l, s + 3) > 0.25) g.r(45 + s * x, y + 4 + l * 4, 1, 1, "#7a7080"); } }); g.r(44, 14, 2, 26, "#8a8290"); });
    return { nom: "Le Cercle du Conteur", accent: "#c8a8ff", dehors: etendue(["#322a34", "#3e3440", "#4c404c"]), u: { sombre: 0.42 }, ciel: lune("#f4ecd8", 0.42, 0.42, 0.42), meteo: ["poussiere", "vent"],
      sol: dallage((x, y, d, a, X, Y) => { const n = grain(x, y, 5); if (d > 8) return null; const t = frac(d / 1.15 - a / TAU); if (d < 5.6 && d > 0.25 && t < 0.26) return n > 0.68 && t > 0.1 ? rampe(G, n, X, Y) : rampe(Cl, n + (t < 0.05 ? -0.5 : 0), X, Y); if (d < 6.2 + n) return hash2(X, Y, 9) > 0.96 ? rgb("#76844e") : rampe(G, n, X, Y); return hash2(X, Y, 9) > 0.8 ? rgb("#a870b0") : rampe(H, n, X, Y); }),
      murs: [{ R: 15, tex: mur(48, 2.4, (g, w, h) => { for (let x = 0; x < w; x++) { const t = h * (0.3 + 0.5 * bruit(x / 40, 1, 4)); g.r(x, t, 1, h - t, "#2a2430"); g.r(x, t, 1, 2, "#4a3e52"); if (hash2(x, 1, 1) > 0.7) g.p(x, t - 1, "#6a4a72"); } }), voile: ["#3a3048", 0.3] }],
      objets: [autour(trilithe(74, 2), -38, 8), autour(trilithe(74, 5), 10, 8.4), autour(trilithe(78, 3), -63, 7.4), autour(trilithe(70, 8, true), 60, 7.4), autour(trilithe(74, 6), 36, 7.8), autour(livre, AXE + 1, 7.4, { e: 1, lum: { r: 1.6, coul: "#a890e0", z: 1 } }), autour(menhir(22, 48, 3), -34, 9.5), autour(menhir(20, 40, 6), 36, 9.8), autour(menhir(24, 44, 9), 13, 11), ...paire(foyer, 50, 5.6, feu(null, 0.55)), autour(foyer, 23, 6.4, feu(null, 0.55))] };
  };

  // p14 — la Dame de l'Automne : une souche géante, dont les cernes sont des années passées
  A.automne = u => {
    const B = rgbs(["#9a6838", "#b8844c", "#d2a068"]), Fo = rgbs(["#6e4424", "#84562e"]), E = rgbs(["#3a2414", "#4c301c"]), FE = ["#c0401a", "#e0782a", "#f0b030"].map(rgb);
    const cols = [["#6a1a0c", "#a0300e", "#d0561a", "#f08a2a"], ["#7a3a08", "#b0620e", "#e0961a", "#ffc23a"], ["#5a1410", "#8a2014", "#c03a1e", "#e86a3a"]];
    const geant = i => arbre(130, 136, cols[i], "#4a3020", 7 + i * 5, { gros: 0.13, voile: ["#5a2410", 0.2] });
    const arche = figure(110, 92, g => { [-1, 1].forEach(s => { for (let b = 0; b < 4; b++) for (let k = 0; k < 96; k++) { const q = k / 96, x = 55 + s * (44 - b * 3 - Math.pow(q, 2.6) * 42 + Math.sin(k / 8 + b * 1.6) * 3), y = 91 - Math.sin(q * Math.PI / 2) * (80 - b * 3), e = 6 - q * 3.5 - b * 0.4; g.r(x - e / 2, y, e, 2, b % 2 ? "#4a2e1a" : "#6a4426"); if (hash2(k, b, 5) > 0.72 && q > 0.25) { const c = cols[(k + b) % 3]; g.disque(x + (hash2(k, b, 6) - 0.5) * 12, y + (hash2(k, b, 7) - 0.5) * 8, 3, 2, c[2 + k % 2]); } } }); });
    const lampion = (h, c) => figure(18, h, g => { g.r(8, 0, 1, h - 20, "#3a2416"); g.r(5, h - 20, 8, 2, "#3a1a10"); g.forme(9, h - 18, 14, k => 4 + Math.sin(k * Math.PI) * 4, c, teinte(c, -0.2)); g.r(7, h - 15, 3, 8, "#fff0b0"); g.r(5, h - 4, 8, 2, "#3a1a10"); g.r(8, h - 2, 1, 2, "#f0b030"); });
    const champ = figure(30, 22, g => { [[8, 6, 7], [20, 2, 9]].forEach(([x, y, r]) => { g.r(x - 2, y + 5, 4, 17 - y, "#e0d0b0"); g.forme(x, y, 7, k => r * Math.sqrt(k + 0.1), "#b03a1a", "#7a2410"); g.p(x - 2, y + 3, "#ffe8c0"); g.p(x + 2, y + 4, "#ffe8c0"); }); });
    return { nom: "La Souche aux Mille Ans", accent: "#ffa050", dehors: etendue(["#5a3216", "#6e401c", "#8a5424"]), u: { sombre: 0.38 },
      sol: dallage((x, y, d, a, X, Y) => { const n = grain(x, y, 5), dd = d + (bruit(x * 0.7 + 3, y * 0.7, 17) - 0.5) * 0.55, b = 6.7 + Math.sin(a * 9) * 0.12 + n * 0.3; if (d > b + 0.05) return hash2(X >> 1, Y >> 1, 4) > 0.72 && d < 8.6 ? FE[(X + Y) % 3] : null; if (d > b - 0.75) return frac(a * 14 + n) < 0.25 ? rgb("#22140a") : rampe(E, n, X, Y);
        if (hash2(X >> 1, Y >> 1, 4) > 0.985) return FE[(X + Y) % 3]; const f = Math.abs(((a * 2.3 + 0.4) % 1.9 + 1.9) % 1.9 - 0.95); if (d > 2.2 && f < 0.012 * (d - 1.4)) return rgb("#3a2212"); const c = frac(dd * 2.15), an = hash2(Math.floor(dd * 2.15), 1, 6); if (dd < 0.4) return rgb("#5a3418"); return c < 0.2 + an * 0.14 ? rampe(Fo, n, X, Y) : rampe(B, 0.25 + n * 0.55 + (1 - d / 7) * 0.2, X, Y); }),
      murs: [{ R: 16, tex: mur(50, 7, (g, w, h) => { for (let i = 0; i < 30; i++) { const x = hash2(i, 1, 7) * w, e = 5 + hash2(i, 2, 7) * 9; g.r(x, 20, e, h - 20, "#3a2216"); g.r(x + e * 0.6, 20, e * 0.4, h - 20, "#26160e"); } for (let i = 0; i < 60; i++) { const x = i * 13.6, r = 16 + hash2(i, 3, 7) * 10; masse(g, x, r * 0.9 + hash2(i, 4, 7) * 22, r, r * 0.8, cols[i % 3], i, 0.08); } for (let i = 0; i < 40; i++) masse(g, i * 20, h - 3, 13, 9, cols[(i * 2) % 3], i + 9, 0.08); }), voile: ["#6a2c12", 0.35] }],
      objets: [autour(geant(0), -28, 12), autour(geant(1), 30, 12), autour(geant(2), -54, 10.5), autour(geant(0), 56, 10.5), autour(geant(1), -6, 15, { e: 1.1 }), autour(geant(2), 14, 14.5, { e: 1.1 }), autour(arche, AXE + 2, 7.7, { e: 1.05, pied: 0.1 }), ...paire(champ, 38, 7.2), ...paire(champ, 58, 6.6),
        ...[[-33, 6.8, 2.5, 40, "#e0482a"], [31, 6.8, 2.7, 40, "#f0902a"], [-50, 6.2, 2.1, 46, "#f0902a"], [50, 6.2, 2.2, 46, "#e0482a"], [-17, 7.4, 3.1, 34, "#f0902a"], [19, 7.4, 3, 34, "#e0482a"]].map(([an, R, z, h, c]) => autour(lampion(h, c), an, R, { z, lum: { r: 2.7, coul: "#ffa040", z: z + 0.8 } }))] };
  };

  // p15 — le Roi de la Citadelle : la salle du trône
  A.citadelle = u => {
    const P = ["#62627a", "#383848"], D = rgbs(["#3a3a48", "#484858", "#58586a"]), D2 = rgbs(["#24242e", "#2c2c38"]), J = rgb("#16161e"), TA = rgbs(["#8a1a22", "#a4242c"]), OR = rgb("#e0b04a");
    const VI = ["#d8433a", "#3a7ad8", "#e8b83a", "#4ab86a", "#9a4ad0"];
    const vitrail = (g, x, y, l, h, gr) => { for (let i = 0; i < l; i++) { const m = l / 2, t = Math.pow(Math.abs(i + 0.5 - m) / m, 1.8) * l * 0.8; for (let j = t; j < h; j++) { const cx = Math.floor(i / 5), cy = Math.floor((j + (cx % 2) * 3) / 7), jn = i % 5 === 0 || Math.floor(j + (cx % 2) * 3) % 7 === 0; g.p(x + i, y + j, jn ? "#14141c" : teinte(VI[Math.floor(hash2(cx, cy, gr) * 5)], hash2(i, j | 0, 2) * 0.3)); } g.r(x + i, y + t - 2, 1, 2, teinte(P[0], 0.25)); } g.r(x - 2, y + l * 0.7, 2, h - l * 0.7, teinte(P[0], 0.2)); g.r(x + l, y + l * 0.7, 2, h - l * 0.7, P[1]); g.r(x - 3, y + h, l + 6, 3, teinte(P[0], 0.15)); };
    const paroi = mur(44, 8, (g, w, h) => { pierres(g, 0, 0, w, h, P[0], P[1], 18, 9, 5); for (let i = 0; i * 64 < w; i++) { const x = i * 64; vitrail(g, x + 18, 24, 28, 66, i + 3); g.r(x - 4, 0, 8, h, teinte(P[0], 0.08)); g.r(x + 2, 0, 2, h, P[1]); } g.r(0, h - 12, w, 12, teinte(P[1], 0.05)); g.r(0, h - 12, w, 2, teinte(P[0], 0.2)); });
    const colonne = figure(30, 128, g => { fut(g, 6, 0, 18, 118, P[0]); for (let y = 10; y < 118; y += 16) g.r(6, y, 18, 1, P[1]); g.r(2, 116, 26, 12, P[0]); g.r(2, 116, 26, 2, teinte(P[0], 0.25)); g.r(3, 4, 24, 6, P[0]); g.r(9, 26, 12, 2, "#e0b04a"); banniere(g, 9, 28, 12, 44, "#8a1a22", "#e8c860"); });
    const trone = figure(76, 96, g => { g.r(2, 84, 72, 12, "#4a4a5a"); g.r(2, 84, 72, 2, "#7a7a8e"); g.r(10, 74, 56, 11, "#58586a"); g.r(10, 74, 56, 2, "#8a8aa0"); g.r(28, 74, 20, 22, "#a4242c"); g.forme(38, 8, 68, k => 17 + Math.min(4, k * 9), "#c89a38", "#8a6420", 0.25); g.r(24, 20, 28, 40, "#8a1a22"); g.r(44, 20, 8, 40, "#661018"); for (let y = 26; y < 58; y += 8) for (let x = 28; x < 50; x += 8) g.p(x, y, "#e8c860"); [[21, 0], [38, -6], [55, 0]].forEach(([x, y]) => { g.r(x - 3, 8 + y, 6, 8, "#e0b04a"); g.disque(x, 7 + y, 3, 3, "#f0d070"); g.disque(x, 7 + y, 1.4, 1.4, "#d8433a"); }); [12, 56].forEach(x => { g.r(x, 48, 9, 28, "#c89a38"); g.r(x + 6, 48, 3, 28, "#8a6420"); g.disque(x + 4, 46, 6, 5, "#e0b04a"); }); g.r(20, 58, 36, 8, "#a4242c"); });
    const lustre = figure(56, 40, g => { g.r(27, 0, 2, 20, "#2a2a30"); g.r(8, 22, 40, 3, "#8a6a30"); g.r(8, 22, 40, 1, "#d8b050"); g.trait(28, 12, 10, 22, 1, "#8a6a30"); g.trait(28, 12, 46, 22, 1, "#8a6a30"); [8, 17, 26, 35, 44].forEach(x => { g.r(x, 15, 4, 7, "#e8e0c8"); g.r(x + 1, 10, 2, 5, "#ffb030"); g.p(x + 1, 9, "#fff0a0"); }); g.disque(28, 27, 3, 3, "#d8b050"); });
    const armure = figure(28, 50, g => { g.r(4, 46, 20, 4, P[0]); g.r(9, 32, 4, 14, "#666c7c"); g.r(15, 32, 4, 14, "#5e6474"); g.forme(14, 14, 20, k => 8 - k * 2, "#747a8a", "#484e5c"); g.disque(14, 8, 5, 6, "#7c8292"); g.r(10, 7, 8, 2, "#14141c"); g.r(13, 0, 3, 4, "#a4242c"); g.r(23, 2, 2, 46, "#6a4a2a"); g.r(22, 0, 4, 6, "#c8d0dc"); });
    return { nom: "La Salle du Trône", accent: "#ff6a50", dehors: etendue(["#2a2a34", "#34343f", "#40404c"]), interieur: true, meteo: ["poussiere"], u: { sombre: 0.5, nuit: "8,8,22", brume: "60,60,100" },
      sol: dallage((x, y, d, a, X, Y) => { const n = grain(x, y, 5), cx = x + C.x + 1.7; if (Math.abs(cx) < 2.3) { if (Math.abs(cx) > 2.14) return OR; if (Math.abs(cx) > 1.94 && Math.abs(cx) < 2.03) return OR; const l = Math.abs(frac(y / 1.6) - 0.5) * 1.6 + Math.abs(cx); return l < 0.42 && l > 0.3 ? OR : rampe(TA, n, X, Y); } const c = carreaux(x, y, 1.1, 5), noir = (Math.floor((x + 40) / 1.1) + Math.floor((y + 40) / 1.1)) & 1, jo = frac((x + 40) / 1.1) < 0.05 || frac((y + 40) / 1.1) < 0.05; return jo ? J : rampe(noir ? D2 : D, c.ton * 0.3 + n * 0.7, X, Y); }),
      murs: [{ pans: [[-9.7, -8.5, 6.3, -8.5, 0], [-9.7, 8, -9.7, -8.5, 27.5], [6.3, -8.5, 6.3, 8, 16]], R: 0, rang: 12, tex: paroi }],
      objets: [{ fig: trone, x: -1.7, y: -7.3, R: 7.3, e: 1.15, lum: { r: 3, coul: "#ffb050", z: 3 } }, ...[-6.6, -3.9, -1.2].flatMap(y => [{ fig: colonne, x: -6.6, y, R: 6 }, { fig: colonne, x: 4.2, y, R: 6, miroir: true }]), { fig: armure, x: -5.2, y: -7.2, R: 7 }, { fig: armure, x: 2.2, y: -7.2, R: 7, miroir: true },
        { fig: lustre, x: -4, y: -4.2, z: 2.9, R: 5, lum: { r: 3, coul: "#ffb050", z: 4 } }, { fig: lustre, x: 1.6, y: -5, z: 3, R: 5, lum: { r: 3, coul: "#ffb050", z: 4 } }, ...[[-5.3, -4.6], [2.9, -4.6]].map(([x, y]) => Object.assign({ fig: vasque("#5a5a6e", 30), x, y, R: 5 }, feu(null, 1.7)))] };
  };

  // village (et toute carte ajoutée plus tard) : la lice du tournoi
  A.village = u => {
    const BO = ["#8a6238", "#4e341c"], S = rgbs(["#8a7450", "#9e865e", "#b29a70"]), H = rgbs(u.sol);
    const tribune = mur(36, 5, (g, w, h) => { for (let x = 0; x < w; x += 12) { g.r(x, 6, 12, 14, x % 24 ? "#a83030" : "#d8c8a4"); g.forme(x + 6, 20, 5, k => 6 * (1 - k), x % 24 ? "#a83030" : "#d8c8a4"); } g.r(0, 4, w, 3, BO[0]); g.r(0, 26, w, h - 26, "#1a1210"); for (let r = 0; r < 3; r++) { const y = 34 + r * 13; for (let x = 3; x < w; x += 9) { const n = hash2(x, r, 6); if (n > 0.22) { g.disque(x + 3, y, 3, 3, ["#c89a78", "#a87a58", "#e0b898"][n * 3 | 0]); g.r(x, y + 3, 7, 7, ["#4a5a8a", "#7a3a4a", "#4a6a3a", "#8a7a3a", "#5a4a6a"][hash2(x, r, 7) * 5 | 0]); } } g.r(0, y + 9, w, 4, BO[0]); g.r(0, y + 12, w, 1, BO[1]); } for (let x = 0; x < w; x += 48) { g.r(x, 4, 5, h - 4, BO[0]); g.r(x + 4, 4, 1, h, BO[1]); } });
    const mat = c => figure(34, 92, g => { fut(g, 4, 2, 4, 90, BO[0]); g.disque(6, 2, 2, 2, "#e8c860"); for (let x = 0; x < 26; x++) g.r(8 + x, 6 + Math.sin(x / 5) * 2, 1, 18 - x * 0.35, x % 26 < 13 ? c : teinte(c, -0.15)); });
    const mannequin = figure(30, 42, g => { g.r(13, 12, 4, 30, BO[1]); g.r(3, 16, 24, 3, BO[0]); g.forme(15, 14, 16, k => 6 + k, "#c8a860", "#8a7038"); g.disque(15, 8, 5, 6, "#d8b870"); g.disque(9, 24, 6, 7, "#a83030"); g.disque(9, 24, 3, 4, "#e8d8b0"); });
    return { nom: "La Lice du Tournoi", accent: "#ff8a4a", dehors: etendue(u.sol), u: { sombre: 0.42 },
      sol: dallage((x, y, d, a, X, Y) => { const n = grain(x, y, 5); if (d > 7 + n * 0.7) return null; if (d > 6.3 + n * 0.5) return rampe(H, n, X, Y); if (anneau(d, 5.3, 0.09) || anneau(d, 1.3, 0.07)) return rgb("#e8dcc0"); return rampe(S, n, X, Y); }),
      murs: [{ R: 11, tex: tribune }, { R: 8, tex: mur(12, 1.2, (g, w, h) => { for (let x = 0; x < w; x += 8) { g.r(x, 2 + (x % 16 ? 0 : 1), 7, h, x % 24 ? BO[0] : teinte(BO[0], -0.12)); g.r(x + 5, 3, 2, h, BO[1]); } g.r(0, 7, w, 2, "#5a3e22"); }) }],
      objets: [...paire(mat("#a83030"), 24, 8.4, { pied: 0.1 }), ...paire(mat("#3a5a9a"), 44, 8, { pied: 0.1 }), ...paire(mat("#c89a30"), 64, 7.6, { pied: 0.1 }), ...paire(mannequin, 35, 6.9), ...paire(vasque("#7a6a5a", 32), 18, 7.2, feu(null, 1.8)), ...paire(vasque("#7a6a5a", 32), 54, 6.2, feu(null, 1.8))] };
  };

  /* ------------------------------------------------------------------ ciels particuliers (basse résolution, puis agrandis) */
  function basse(ctx, w, hz, fn) { const P = 3, k = toile(w / P, hz / P), x = k.getContext("2d"); fn(x, k.width, k.height); ctx.save(); ctx.imageSmoothingEnabled = false; ctx.drawImage(k, 0, 0, k.width * P, k.height * P); ctx.restore(); }
  function aurore(ctx, w, hz) {
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    basse(ctx, w, hz, (x, W, H) => { [["70,240,180", 0.34, 0], ["110,130,255", 0.5, 2.4]].forEach(([c, y0, ph]) => { for (let i = 0; i < W; i++) { const y = H * (y0 + 0.16 * Math.sin(i / W * 7 + ph) + 0.05 * Math.sin(i / W * 19 + ph)), l = H * (0.28 + 0.16 * bruit(i / 6, ph, 4)), f = 0.4 * (0.5 + 0.5 * bruit(i / 9, 3 + ph, 5)); for (let j = 0; j < l; j++) { x.fillStyle = "rgba(" + c + "," + (f * (1 - j / l) * (bayer(i, j) * 0.5 + 0.6)).toFixed(3) + ")"; x.fillRect(i, y - j, 1, 1); } } }); });
    ctx.restore();
  }
  function lune(coul, fx, fy, fr) {   // grande lune derrière l'arène
    return (ctx, w, hz) => {
      const X = w * fx, Y = hz * fy, R = hz * fr, g = ctx.createRadialGradient(X, Y, R * 0.6, X, Y, R * 3); g.addColorStop(0, coul + "44"); g.addColorStop(1, coul + "00"); ctx.fillStyle = g; ctx.fillRect(0, 0, w, hz);
      basse(ctx, w, hz, x => { const r = R / 3, cx = X / 3, cy = Y / 3; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j < r * r) { const n = bruit(i / 5 + 20, j / 5 + 20, 6); x.fillStyle = n < 0.42 + (bayer(i + 99 | 0, j + 99 | 0) - 0.5) * 0.2 ? teinte(coul, -0.16) : coul; x.fillRect(Math.round(cx + i), Math.round(cy + j), 1, 1); } });
    };
  }
  function orage(ctx, w, hz) {
    basse(ctx, w, hz, (x, W, H) => { for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const n = bruit(i / 26, j / 8, 5) * 0.65 + bruit(i / 9, j / 4, 6) * 0.35, a = (n - 0.32) * 1.5 * (1 - j / H * 0.7) + (bayer(i, j) - 0.5) * 0.16; if (a > 0) { x.fillStyle = n > 0.62 ? "rgba(74,86,116," + Math.min(0.9, a) + ")" : "rgba(26,32,52," + Math.min(0.9, a + 0.2) + ")"; x.fillRect(i, j, 1, 1); } }
      let X = W * 0.13, Y = 0; x.fillStyle = "#e8f0ff"; for (let k = 0; Y < H; k++) { const nx = X + (hash2(k, 1, 12) - 0.5) * 16, ny = Y + 5 + hash2(k, 2, 12) * 6; for (let t = 0; t <= 8; t++) x.fillRect(Math.round(X + (nx - X) * t / 8), Math.round(Y + (ny - Y) * t / 8), 2, 2); X = nx; Y = ny; } });
    const g = ctx.createRadialGradient(w * 0.13, hz * 0.3, 4, w * 0.13, hz * 0.3, hz * 1.2); g.addColorStop(0, "rgba(160,180,255,.3)"); g.addColorStop(1, "rgba(160,180,255,0)"); ctx.fillStyle = g; ctx.fillRect(0, 0, w, hz);
  }

  /* ------------------------------------------------------------------ rendu complet */
  const pretes = {};   // textures et figurines : construites une fois par carte et par séance
  function arene(biome) {
    const b = A[biome] ? biome : "village";
    if (!pretes[b]) { const base = Decor.univers(b), d = A[b](base); d.u = Object.assign({}, base, { nom: b, clarte: 0 }, d.u); d.biome = b; pretes[b] = d; }
    return pretes[b];
  }
  /* g : cadrage { px : pixels par tuile à la place du boss, pxHeros, mx, my : pieds du boss, hy : pieds du héros } */
  function peindre(cv, biome, g) {
    const a = arene(biome), w = cv.width, h = cv.height, ctx = cv.getContext("2d"), u = a.u;
    const Hc = (g.hy - g.my) / (g.pxHeros - g.px), horizon = g.my - Hc * g.px, F = 1.25 * h;
    const cam = Relief.optique({ F, Hc, horizon, cw: w, ch: h, camY: F / g.px, cx: -(g.mx - w / 2) / g.px }), hz = Math.round(horizon);
    const info = Decor.peindreArene(cv, a.biome, true, { cielSeul: hz, sansAstre: !!a.ciel });
    ctx.save(); ctx.imageSmoothingEnabled = false;
    if (a.interieur) { ctx.fillStyle = "#0a0a12"; ctx.fillRect(0, 0, w, hz + 2); }
    if (a.ciel) a.ciel(ctx, w, hz);
    Relief.sol(ctx, cam, a.dehors);
    const brume = k => { const b = u.brume || u.nuit, y = horizon - h * 0.12, l = h * 0.3, d = ctx.createLinearGradient(0, y, 0, y + l); d.addColorStop(0, "rgba(" + b + ",0)"); d.addColorStop(0.45, "rgba(" + b + "," + k + ")"); d.addColorStop(1, "rgba(" + b + ",0)"); ctx.fillStyle = d; ctx.fillRect(0, y, w, l); };
    if (!a.interieur) brume(0.55);
    if (a.liquide) for (const e of a.objets) if (e.reflet) dresser(ctx, cam, e, true);
    Relief.nappe(ctx, cam, a.sol, 0, a.sol.ox, a.sol.ox + a.sol.cv.width / Q, a.sol.oy, a.sol.y1);
    // du plus lointain au plus proche : murs et objets classés par distance au centre, puis par profondeur
    const loin = [...a.murs.map(m => ({ m, r: m.R || m.rang })), ...a.objets.filter(e => e.R > 7.9).map(e => ({ e, r: e.R }))].sort((x, y) => y.r - x.r);
    let voile = a.interieur; for (const o of loin) { if (!voile && o.r < 10.5) { voile = true; brume(0.32); } if (o.m) dresserMur(ctx, cam, o.m); else dresser(ctx, cam, o.e); }
    for (const e of a.objets.filter(e => e.R <= 7.9).sort((x, y) => x.y - y.y)) dresser(ctx, cam, e);
    ctx.restore();
    const lumieres = a.objets.filter(e => e.lum).map(e => ({ x: e.x, y: e.y, z: e.lum.z, r: e.lum.r, coul: e.lum.coul }));
    Relief.eclairer(ctx, { cam, u, biome: a.biome, lumieres, trous: [[g.mx, g.my - h * 0.2, w * 0.4, 0.9], [w * 0.22, h * 0.8, h * 0.6, 0.55]], t: 4, fin: true, combat: true, haut: 0.15 });
    // la lueur du boss, à la couleur de l'arène
    const lueur = (x, y, r, k) => { const d = ctx.createRadialGradient(x, y, 6, x, y, r); d.addColorStop(0, a.accent + k); d.addColorStop(1, a.accent + "00"); ctx.fillStyle = d; ctx.fillRect(0, 0, w, h); };
    ctx.save(); ctx.globalCompositeOperation = "lighter"; lueur(g.mx, g.my - h * 0.25, h * 0.8, "30"); if (a.chaleur) { const d = ctx.createLinearGradient(0, horizon - h * 0.2, 0, horizon + h * 0.25); d.addColorStop(0, "rgba(255,80,10,0)"); d.addColorStop(0.6, "rgba(255,90,10,.2)"); d.addColorStop(1, "rgba(255,80,10,0)"); ctx.fillStyle = d; ctx.fillRect(0, 0, w, h); } ctx.restore();
    const flammes = a.objets.filter(e => e.flamme).map(e => { const k = cam.F / (cam.camY - e.y) / T, [x, y] = cam.ecran(e.x, e.y, e.flamme); return { x, y, e: k * 0.8, ph: e.x * 3, cols: FEUX[e.feux] }; }).filter(f => f.x > 0 && f.x < w);
    return Object.assign(info, { flammes, meteo: a.meteo || info.meteo, accent: a.accent, nom: a.nom });
  }
  return { peindre, preparer: b => { arene(b); }, CADRE, accent: b => arene(b).accent, liste: () => Object.keys(A).map(b => ({ biome: b, nom: arene(b).nom })) };
})();
