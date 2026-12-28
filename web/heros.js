/* Donjons et Conjugaisons — les héros : corps, visage, coiffures, tenues, chapeaux, armes, capes, accessoires,
 * familiers et auras. Tout est dessiné par le code, avec le moteur de pixels.js.
 *
 * Repère du personnage : l'axe du corps est en x = 24, le menton en y = 26, le sol en y = 61. Il regarde vers la gauche et
 * tient son arme à gauche. Les vues de profil et de dos sont retournées (t.miroir) : on dessine toujours « vers la gauche ».
 * La toile fait 64 × 80 ; les pieds sont à 96 % de la hauteur, comme dans l'ancien dessin (32 × 40).
 */
"use strict";

const Heros = (() => {
  const M = Pixels.matiere, T = Pixels.Toile;
  const fonce = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = v => Math.round(v * (1 - k)).toString(16).padStart(2, "0"); return "#" + f(n >> 16) + f((n >> 8) & 255) + f(n & 255); };
  // matières communes
  const CUIR = M("#7a4a2c"), CUIRF = M("#4f3226"), OR = M("#dcaa3a", { metal: 1 }), ACIER = M("#8f9bb0", { metal: 1 }), FERF = M("#5a6274", { metal: 1 }), LIN = M("#e6ddcc"), NOIR = M("#33293d"),
    BOIS = M("#7d5233"), HERMINE = M("#f0ebe2"), PLUME = M("#c8503f"), IVOIRE = M("#e8dcc0"), GEMME = M("#4fb6c9", { vif: 1, metal: 1 }), RUBIS = M("#c2374f", { vif: 1, metal: 1 }), GLACE = M("#9fdcf2", { metal: 1, ombre: "#2a4a9a" }),
    FEUILLE = M("#5e9a3c"), VIOLINE = M("#6c4a96"), JAIS = M("#2b2733"), FEU = M("#ff8a24", { vif: 1, ombre: "#a01c10", eclat: "#fff0a0" }), LUEUR = M("#ffe27a", { vif: 1, metal: 1, ombre: "#b86a1a" }), OEIL = M("#3a1f2e"), BLANC = M("#f4ece0"), ROSE = M("#e0567a", { vif: 1 });
  const ARC = ["#d9505a", "#e08a3c", "#e6c648", "#58b46a", "#4a90c8", "#8f62b4"].map(c => M(c, { vif: 1 }));
  const h2 = (x, y, a, b, m) => (((x * a + y * b) % m) + m) % m === 0;   // semis régulier (petites touches serrées)
  /* Semis irrégulier : un point par case de n × n, à une place tirée du numéro de la case. Rend 0 sur le point, 1 à côté, 9 ailleurs. */
  const semis = (x, y, n, g) => { const a = Math.floor((x + 40) / n), b = Math.floor((y + 40) / n), k = (a * 73 + b * 151 + g * 37) * 2654435761 >>> 0, d = Math.abs(x + 40 - a * n - 1 - k % (n - 2)) + Math.abs(y + 40 - b * n - 1 - (k >>> 9) % (n - 2)); return d > 1 ? 9 : d; };
  const etoiles = (x, y, n, g, m = LUEUR) => { const d = semis(x, y, n, g); return d === 0 ? { m, t: 4 } : d === 1 && (x + y + g) % 3 ? { m, t: 1 } : semis(x, y, n - 2, g + 5) === 0 ? { m: BLANC, t: 4 } : undefined; };

  /* ================================================================ postures
     pas : 0 debout, 1 foulée, 2 debout, 3 autre foulée, 4 respiration. */
  function posture(pas) {
    const f = pas === 1 ? 1 : pas === 3 ? -1 : 0;   // 1 : la jambe A (côté arme) avance ; -1 : la jambe B
    return { f, haut: pas === 1 || pas === 3 || pas === 4 ? 1 : 0, flotte: f || (pas === 4 ? 0.6 : 0) };
  }
  function jambe(t, tis, bot, [hx, kx, ky, ax, ay], o, bx, by) {
    t.membre(tis, [[hx, 41, 4], [kx, ky, 3.4], [ax, ay - 3, 2.9]], o);
    if (!bot) return;
    t.membre(bot, [[ax + (kx - ax) * 0.25, ay - (bot === ACIER ? 5 : 1.6), 3.3], [ax, ay + 1.6, 3]], o).membre(bot, [[ax, ay + 3, 2.6], [ax + bx, ay + 3.6 + by, 2.1]], o);
    if (bot !== ACIER) t.plis(1, [ax - 2, ay - 4, ax + 1, ay - 4]).plis(-1, [ax - 2, ay - 3, ax + 2, ay - 3]);
    else t.plis(1, [ax - 1, ay - 5, ax - 1, ay - 1]).plis(-1, [ax - 2, ay, ax + 2, ay]);
  }
  function jambes(t, tis, bot, vue, f) {
    const L = { d: -1 };
    if (vue === "profil") {
      if (!f) { jambe(t, tis, bot, [26.5, 26.5, 48, 27, 56], L, -3.4, 0); jambe(t, tis, bot, [22.5, 21.6, 48, 21.6, 56], {}, -3.8, 0); return; }
      const av = [22, 17, 47, 14, 55.5], ar = [26, 28.5, 48, 34, 53.5];
      if (f > 0) { jambe(t, tis, bot, av, L, -3.6, -0.6); jambe(t, tis, bot, ar, {}, -2, 3); } else { jambe(t, tis, bot, ar, L, -2, 3); jambe(t, tis, bot, av, {}, -3.6, -0.6); }
      return;
    }
    const dos = vue === "dos", bx = dos ? -1 : -3.8, k = dos ? -1 : 1, dA = f * k > 0 ? 0.8 : f ? -3 : 0, dB = f * k < 0 ? 0.8 : f ? -3 : 0;
    const A = () => jambe(t, tis, bot, [20.5, 19.4, 47.5 + dA * 0.5, 18.6 - (dA > 0 ? 1 : 0), 56 + dA], dA < 0 ? L : {}, bx, 0), B = () => jambe(t, tis, bot, [27.5, 28.8, 47.5 + dB * 0.5, 29.6, 56 + dB], L, dos ? 1 : -2.8, 0);
    if (dA < 0) { A(); B(); } else { B(); A(); }
  }
  /* Bras : épaule, coude, main. Style : tube (tissu), plaque (armure), ample (robe). */
  function bras(t, K, V, q, o) {
    const [ex, ey, cx, cy, mx, my] = q, m = V.manche, d = o || {};
    if (V.bras === "ample") { t.membre(m, [[ex, ey, 3.5], [cx, cy, 3.5], [mx + (cx > 24 ? 0.6 : 0.2), my - 0.5, 4]], d); t.plis(-1, [cx - 1, cy, mx, my + 1]); if (V.galon) t.trait(V.galon, 3, [mx - 3, my + 3, mx + 3.6, my + 3]); return; }
    t.membre(m, [[ex, ey, 3.4], [cx, cy, 2.8], [mx, my - 1.5, 2.4]], d);
    if (V.bras === "plaque") { t.ellipse(m, cx, cy, 2.9, 2.6, d); t.plis(-1, [cx - 2, cy + 2, cx + 2, cy + 2]); }
    if (V.gant) t.membre(V.gant, [[(cx + mx) / 2, (cy + my) / 2, 2.6], [mx, my - 1, 2.5]], d);
  }
  const main = (t, K, V, x, y) => t.ellipse(V.poing || K.S, x, y, 2.3, 2.2, { min: V.poing ? 0 : 2 });
  function epauliere(t, mat, x, y, d) { t.ellipse(mat, x, y, 5, 4.5, { d: d || 0 }).plis(-1, [x - 2, y + 2, x + 3, y + 2]).plis(1, [x - 2, y - 3, x, y - 3]); }

  /* ================================================================ tenues
     Chaque tenue dit ce que portent bras et jambes, puis peint le torse. dos : vu de derrière ; s : balancement du bas. */
  const ceinture = (t, dos, x, y, l, c = CUIR, b = OR) => { t.points(c, 2, [x, y, l, 2]).points(c, 0, [x, y + 2, l]); if (!dos) t.points(b, 3, [22, y, 3, 2]).points(b, 1, [23, y + 1, 2]); };
  const FORMES = {
    tunique(K) {
      return { bras: "tube", manche: K.T, gant: CUIR, jambe: K.B, botte: CUIR, torse(t, dos, s) {
        t.polygone(K.T, [[17, 28], [31.5, 28], [32.4, 34], [30.5, 41], [32.6 + s, 47.4], [28 + s, 46.6], [24 + s, 48], [19 + s, 46.8], [15.4 + s, 47.8], [18, 41], [16.4, 34]]);
        t.plis(-1, [21, 43, 19 + s, 48], [26, 43, 27 + s, 48], [29, 36, 28, 39], [19, 36, 20, 39]).plis(1, [19, 43, 17 + s, 48], [24, 44, 24 + s, 49]);
        t.ourlet([K.T], 43, K.T2, 1);
        if (!dos) t.polygone(LIN, [[20, 27.5], [27.5, 27.5], [23.6, 33]], { max: 3 }).points(CUIRF, 1, [23, 30], [24, 31], [23, 32]);
        else t.plis(-1, [24, 30, 24, 38]);
        ceinture(t, dos, 18, 40, 13);
        if (!dos) t.membre(CUIR, [[28.6, 43.5, 2.2], [28.8, 45.2, 2.1]]).points(OR, 3, [28, 43]);
      } };
    },
    veste(K) {
      return { bras: "tube", manche: K.T, gant: CUIR, jambe: K.B, botte: CUIR, torse(t, dos, s) {
        t.polygone(K.T, [[16.5, 28], [32, 28], [32.4, 34], [30.4, 41], [34.5 + s, 51], [29.5 + s, 52], [25 + s, 45], [22.5 + s, 45], [18.5 + s, 52.5], [14 + s, 51], [17.6, 41], [16.2, 34]]);
        t.plis(-1, [29, 43, 31 + s, 50], [18, 43, 17 + s, 50], [29, 34, 28, 39]).plis(1, [17, 31, 18, 38]);
        if (dos) { t.plis(-1, [24, 30, 24, 44]).polygone(K.T, [[18, 26.5], [31, 26.5], [32, 30], [24.5, 31.5], [17, 30]]); }
        else {
          t.polygone(LIN, [[20.5, 27.5], [27.5, 27.5], [26.4, 40], [21.5, 40]], { max: 3 }).plis(-1, [25, 29, 25, 39], [22, 34, 22, 39]);
          t.polygone(K.T2, [[17, 27.5], [20.6, 27.5], [21.6, 36], [18.6, 32]]).polygone(K.T2, [[31, 27.5], [27.2, 27.5], [26.2, 36], [29.6, 32]]).points(CUIRF, 1, [23, 30], [24, 32], [23, 34]);
        }
        ceinture(t, dos, 18, 40, 13);
        if (!dos) t.membre(CUIRF, [[18.6, 43.6, 2], [18.2, 45.4, 2]]).points(OR, 3, [18, 43]);
      } };
    },
    armure(K) {
      const A = K.A;
      return { bras: "plaque", manche: A, poing: CUIRF, jambe: K.B, botte: A, epaule: A, torse(t, dos, s) {
        t.polygone(A, [[16.6, 27], [31.8, 27], [33, 33], [30.6, 41], [18, 41], [15.4, 33]]).plis(-1, [18, 37, 30, 37]);
        t.polygone(A, [[17, 41], [31.4, 41], [34 + s, 47], [29, 48.5], [24, 46], [19, 48.5], [14.6 + s, 47]]).plis(-1, [17, 44, 31, 44]);
        t.polygone(K.T, dos ? [[20, 41], [29, 41], [31 + s, 52], [24.5 + s, 54], [18 + s, 52]] : [[19.4, 28], [28.4, 28], [28.8, 40], [31 + s, 51], [26 + s, 53], [23.5 + s, 51], [21 + s, 53.4], [17 + s, 51], [18.8, 40]], { rond: 0.7, bas: 0.5 });
        t.plis(-1, [22, 43, 21 + s, 51], [27, 43, 28 + s, 51]).plis(1, [20, 43, 19 + s, 50], [25, 44, 25 + s, 51]);
        if (dos) t.plis(-1, [24, 29, 24, 39]).plis(1, [20, 30, 20, 35]); else t.trait(OR, 3, [23.5, 30, 23.5, 37], [21.5, 32.5, 26, 32.5]);
        ceinture(t, dos, 18, 40, 13, CUIR);
        t.polygone(A, [[17, 26], [31, 26], [32, 29], [24, 31], [16, 29]]);
      } };
    },
    robe(K) {
      return { bras: "ample", manche: K.T, galon: OR, longue: 1, torse(t, dos, s) {
        t.polygone(K.T, [[18, 27], [31, 27], [30.5, 37], [38 + s, 55], [36 + s, 59], [29 + s, 58], [24 + s, 60], [18 + s, 58], [12 + s, 59], [12.6 + s, 53], [18, 38]], { rond: 0.8, bas: 0.45 });
        t.plis(-1, [20, 42, 16 + s, 57], [30, 42, 34 + s, 57], [28, 44, 30 + s, 57]).plis(1, [18, 44, 14 + s, 56]);
        if (!dos) { t.polygone(K.T2, [[21.6, 38], [27, 38], [29 + s, 58], [24.4 + s, 60], [19.4 + s, 58]], { rond: 0.5 }).plis(-1, [25, 42, 26 + s, 57]); t.points(OR, 3, [21, 45], [24, 49], [22 + s, 53], [26 + s, 54]); }
        else t.plis(-1, [24, 40, 24 + s, 57]).plis(1, [22, 42, 21 + s, 57]);
        t.ourlet([K.T, K.T2], 52, OR, 2);
        t.points(OR, 3, [18, 37, 13]).points(OR, 1, [18, 38, 13]); if (!dos) t.ellipse(GEMME, 24.3, 38, 2, 2);
        t.polygone(K.T2, [[15.4, 28], [24, 25.5], [33.4, 28], [34.4, 32], [24.5, 35.4], [14.8, 32]]).plis(-1, [24, 28, 24, 34], [29, 28, 31, 32]);
        if (!dos) t.points(OR, 3, [23, 30, 3, 2]).points(OR, 1, [24, 31, 2]);
      } };
    },
    manteau(K) {
      return { bras: "tube", manche: K.T, gant: CUIRF, jambe: K.B, botte: CUIRF, torse(t, dos, s) {
        t.polygone(K.T, [[16.6, 28], [32, 28], [32.4, 36], [31, 41], [36 + s, 54], [30 + s, 56], [25.6 + s, 55], [24, 46], [21.4 + s, 55.4], [15 + s, 56], [12.6 + s, 54], [17.6, 41], [16, 34]]);
        t.plis(-1, [20, 43, 17 + s, 54], [29, 43, 32 + s, 54], [23, 30, 23, 40], [27, 34, 27, 39]).plis(1, [18, 43, 15 + s, 53], [26, 44, 28 + s, 53]);
        if (!dos) t.points(OR, 3, [21, 34], [21, 37], [21, 44]); else t.plis(-1, [24, 34, 24, 54]);
        t.ourlet([K.T], 50, K.T2, 2);
        ceinture(t, dos, 17, 40, 14, CUIRF, ACIER);
        // capuche rabattue sur les épaules
        t.membre(K.T2, dos ? [[17.5, 27.6, 2.6], [24.5, 30, 5], [31.5, 27.6, 2.6]] : [[16.8, 28, 2.8], [24, 30.4, 2.4], [32, 27.8, 3.2]]).plis(-1, [20, 29, 28, 30]);
      } };
    },
    royale(K) {
      return { bras: "tube", manche: K.T, gant: HERMINE, epaule: null, jambe: LIN, botte: CUIRF, torse(t, dos, s) {
        t.polygone(K.T, [[17, 28], [31.5, 28], [32.4, 34], [30.5, 41], [35 + s, 52], [29 + s, 53.5], [24 + s, 52], [19 + s, 53.5], [13.6 + s, 52], [18, 41], [16.4, 34]]);
        t.plis(-1, [20, 43, 18 + s, 51], [28, 43, 30 + s, 51]).plis(1, [18, 43, 16 + s, 50], [24, 43, 24 + s, 51]);
        t.ourlet([K.T], 46, OR, 2);
        if (!dos) { t.points(OR, 3, [23, 32, 2, 18]).points(OR, 1, [25, 32, 1, 18]); t.trait(OR, 2, [19, 34, 22, 35], [26, 35, 29, 34], [19, 37, 22, 38], [26, 38, 29, 37]); } else t.plis(-1, [24, 34, 24, 50]);
        ceinture(t, dos, 18, 40, 13, OR, RUBIS);
        t.membre(HERMINE, [[16.4, 29, 3], [24, 31.4, 3], [32.4, 29, 3]]).points(JAIS, 1, [16, 30, 1, 2], [20, 32, 1, 2], [28, 32, 1, 2], [32, 30, 1, 2], [24, 30, 1, 2]);
      } };
    },
  };
  /* Galon d'un pixel (ou deux) qui suit le bas d'un vêtement : le premier rang à « marge » pixels au-dessus du bord. */
  T.prototype.ourlet = function (mats, y0, galon, marge) {
    const s = new Set(mats), dy = this.oy + Math.round(this.dy);
    for (let x = 0; x < this.w; x++) { let y = this.h - 1; while (y > y0 + dy && !s.has(this.m[y * this.w + x])) y--; if (y > y0 + dy) for (const [k, tn] of [[marge, 3], [marge - 1, 1]]) { const i = (y - k) * this.w + x; if (s.has(this.m[i])) { this.m[i] = galon; this.t[i] = Math.min(tn, this.t[i] + 1); } } }
    return this;
  };
  /* Tenues spéciales : une forme, des couleurs imposées, un motif et parfois un détail en plus. */
  const SPE = {
    rayee: { forme: "tunique", motif: (t, K) => t.motif(K.T, (x, y, n) => y % 6 < 3 ? { m: K.T2, t: n } : undefined) },
    chevalier: { forme: "armure", motif(t, K, dos) { t.motif(K.T, (x, y, n) => ({ m: LIN, t: Math.min(n, 3) })); if (!dos) t.motif(OR, (x, y, n) => y < 39 && x > 18 ? { m: LIN, t: 3 } : undefined).points(K.T, 3, [22, 29, 3, 10], [19, 32, 9, 3]).points(K.T, 1, [24, 29, 1, 10], [19, 34, 9, 1]); } },
    ombre: { forme: "veste", T: "#3a3650", T2: "#8a2f3a", motif(t, K, dos) { t.motif(LIN, (x, y, n) => ({ m: JAIS, t: n })); t.points(K.T2, 2, [18, 40, 13, 2]); t.membre(K.T2, dos ? [[18, 28, 2.4], [24.5, 29.6, 3], [31, 28, 2.4]] : [[17.6, 28, 2.4], [24, 30, 2.6], [31, 28, 2.4]]).membre(K.T2, [[30, 42, 1.8], [32.5, 47, 1.6], [31.5, 52, 0.7]], { bord: 1 }); } },
    druide: { forme: "robe", T: "#3f7a3a", T2: "#8a6a3c", motif(t, K) { t.motif(K.T, (x, y, n) => { const d = semis(x, y, 6, 2); return d === 0 ? { m: FEUILLE, t: 4 } : d === 1 ? { m: FEUILLE, t: n } : undefined; }); [[16, 30], [19, 32.6], [23, 34.4], [27, 34], [31, 32.4], [33.6, 30]].forEach(([x, y], i) => t.ellipse(FEUILLE, x, y, 2.3, 1.7, { d: i % 2 ? 0 : 1 })); } },
    ecailles: { forme: "armure", T: "#245c4a", A: "#4c9a6c", motif: (t, K) => t.motif(K.A, (x, y, n) => y > 26 && y % 3 === 0 && (x + (y / 3 | 0) * 2) % 4 !== 0 ? { t: n - 1 } : y > 26 && y % 3 === 1 && (x + ((y - 1) / 3 | 0) * 2) % 4 === 2 ? { t: n + 1 } : undefined) },
    etoiles: { forme: "robe", T: "#2b3170", T2: "#5a4a9c", motif: (t, K) => t.motif([K.T, K.T2], (x, y) => etoiles(x, y, 8, 1)) },
    givre: { forme: "armure", T: "#3f78c4", A: "#a6dcf0", glace: 1, motif(t, K) { t.motif(K.A, (x, y, n) => h2(x, y, 7, 5, 23) ? { t: 4 } : undefined); [[13, 28, 9, 20], [16, 26, 14.6, 18.6], [35, 28, 40, 20], [32.6, 26, 35, 19]].forEach(([x, y, a, b]) => t.membre(GLACE, [[x, y, 2.2], [a, b, 0.4]], { bord: 1 })); } },
    armure_champion: { forme: "armure", T: "#8f2a30", A: "#dba93c", motif(t, K, dos) { t.motif(CUIR, (x, y, n) => y > 38 && y < 44 ? { m: JAIS, t: n } : undefined); if (!dos) t.ellipse(RUBIS, 23.8, 32.6, 2, 2); t.plis(1, [19, 34, 19, 36], [29, 34, 29, 36]); } },
    robe_archimage: { forme: "robe", T: "#3a2f86", T2: "#8a4fa8", motif(t, K) { t.motif(K.T, (x, y, n) => y > 50 && y < 55 && [[0, 0, 1, 0, 0, 0], [0, 1, 0, 1, 0, 0], [1, 0, 0, 0, 1, 0], [0, 0, 1, 0, 0, 1]][y - 51][(x + 40) % 6] ? { m: LUEUR, t: 3 } : y > 40 && y < 50 && semis(x, y, 7, 3) === 0 ? { m: GEMME, t: 4 } : undefined); t.ourlet([K.T2], 26, OR, 1); } },
    tenue_lame: { forme: "veste", T: "#332f3e", T2: "#5f4486", motif(t, K, dos) { t.motif(LIN, (x, y, n) => ({ m: JAIS, t: n })); t.trait(K.sang, 2, [18, 29, 30, 39], [18, 30, 30, 40]).trait(K.sang, 1, [30, 29, 18, 39]); if (!dos) t.ellipse(ACIER, 24, 34.4, 1.8, 1.8); t.points(K.T2, 2, [18, 40, 13, 2]).points(ACIER, 4, [19, 41], [21, 41], [27, 41], [29, 41]); } },
    robe_sylvestre: { forme: "robe", T: "#2f6b45", T2: "#5e9a3c", motif(t, K) { t.motif(OR, (x, y, n) => y > 50 ? { m: FEUILLE, t: n + 1 } : undefined); t.motif(K.T, (x, y, n) => { const d = semis(x, y, 7, 4), e = semis(x, y, 5, 8); return y < 41 ? undefined : d === 0 ? { m: LUEUR, t: 4 } : d === 1 ? { m: ROSE, t: 3 } : e < 2 ? { m: FEUILLE, t: 4 - e } : undefined; }); [[15.6, 30], [20, 33.4], [28, 33.8], [33, 30.6]].forEach(([x, y]) => t.ellipse(FEUILLE, x, y, 2.6, 1.8)); t.points(ROSE, 3, [20, 31, 2, 2]).points(LUEUR, 4, [20, 31]); } },
  };

  /* ================================================================ capes */
  const CAPES = { rouge: "#b8383a", bleue: "#2f6ea8", verte: "#2f7f4c", noire: "#38333f", doree: "#d9a93a", violette: "#6c3f8e", blanche: "#dfdfe4", orange: "#d07a30", royale: "#a02c34",
    ombre: "#3a2b52", etoilee: "#2a2f68", flammes: "#c4481c", aurore: "#8a5ab0", cape_guerre: "#8a2328", cape_astrale: "#3a2c86", cape_nuit: "#2c2a3c", cape_feuilles: "#33703a" };
  function motifCape(t, c, nom, dos) {
    const bas = (k, f) => { const r = new Map(); for (let x = 0; x < t.w; x++) for (let y = t.h - 1; y >= 0; y--) if (t.m[y * t.w + x] === c) { r.set(x, y); break; } t.motif(c, (x, y, n) => { const X = t.C(x), b = r.get(X); return b != null && b - (y + t.oy + Math.round(t.dy)) < k ? f(x, b - (y + t.oy + Math.round(t.dy)), n) : undefined; }); };
    switch (nom) {
      case "doree": t.ourlet([c], 40, LIN, 2); t.motif(c, (x, y, n) => h2(x, y, 3, 5, 13) ? { t: n + 1 } : undefined); break;
      case "royale": bas(5, (x, d, n) => ({ m: h2(x, d, 3, 5, 11) ? JAIS : HERMINE, t: h2(x, d, 3, 5, 11) ? 1 : n + 1 })); break;
      case "etoilee": t.motif(c, (x, y) => etoiles(x, y, 8, 2)); break;
      case "flammes": bas(13, (x, d, n) => { const v = d + ((x * 5) % 7) - 3; return v < 4 ? { m: LUEUR, t: 2 + n / 3 | 0 } : v < 8 ? { m: FEU, t: n + 1 } : undefined; }); break;
      case "aurore": t.motif(c, (x, y, n) => ({ m: ARC[(((x + y * 0.25) / 4 | 0) % 6 + 6) % 6], t: n })); break;
      case "ombre": bas(6, (x, d) => (x + d) % 3 === 0 || d < 2 && x % 4 < 2 ? null : undefined); break;
      case "cape_guerre": t.ourlet([c], 40, OR, 2); if (dos) t.polygone(OR, [[19.6, 36.6], [24.5, 35], [29.6, 36.6], [29, 43], [24.5, 48.4], [20, 43]], { ombre: false }).polygone(c, [[21.4, 38.2], [24.5, 37], [27.8, 38.2], [27.4, 42.4], [24.5, 45.8], [21.8, 42.4]], { ombre: false }).trait(OR, 4, [24.5, 38.6, 24.5, 44], [22.6, 40.5, 26.6, 40.5]); break;
      case "cape_astrale": t.motif(c, (x, y) => semis(x, y, 6, 3) === 0 ? { m: VIOLINE, t: 4 } : etoiles(x, y, 9, 6)); t.ourlet([c], 40, GEMME, 2); if (dos) t.ellipse(LUEUR, 24.5, 40, 4, 4).ellipse(c, 26.4, 39, 3.4, 3.4, { ombre: false }); break;
      case "cape_nuit": t.motif(c, (x, y, n) => (x + y) % 9 === 0 ? { m: VIOLINE, t: n } : undefined); bas(5, (x, d) => (x * 2 + d) % 5 < 2 ? null : undefined); break;
      case "cape_feuilles": t.motif(c, (x, y, n) => { const k = ((x + (y / 4 | 0) * 3) % 6 + 6) % 6; return y % 4 === 3 ? (k < 3 ? { t: n - 1 } : undefined) : k === 1 && y % 4 === 0 ? { m: FEUILLE, t: n + 1 } : undefined; }); bas(3, x => x % 5 < 2 ? null : undefined); break;
    }
  }
  function capeArriere(t, c, nom, vue, s) {
    if (vue === "profil") t.polygone(c, [[21, 28], [31.4, 27], [37 + s, 42], [43 + 1.6 * s, 54], [39 + s, 57.4], [33 + s, 56], [27 + s, 57.6], [24, 44]], { d: -1, rond: 0.7 }).plis(-1, [31, 34, 38 + s, 54], [28, 36, 32 + s, 54]).plis(1, [34, 38, 41 + s, 53]);
    else t.polygone(c, [[16.5, 28], [33, 28], [38, 40], [41 + s, 55], [36.6 + s, 58.6], [30 + s, 57], [24 + s, 58], [15 + s, 57.4], [10.6 + s, 55], [13, 40]], { d: -1, rond: 0.6 }).plis(-1, [31, 36, 34 + s, 56], [36, 42, 38 + s, 54], [15, 42, 14 + s, 55]);
    motifCape(t, c, nom, false);
  }
  const capeAttache = (t, c) => t.membre(c, [[17.6, 27.6, 1.7], [21, 30, 1.5]]).membre(c, [[31.4, 27.6, 1.9], [26.6, 30, 1.5]]).ellipse(OR, 23.8, 30.8, 2, 1.9);
  function capeDos(t, c, nom, s) {
    t.polygone(c, [[16.4, 27.4], [32.6, 27.4], [35.6, 36], [38.6 + s, 55], [33.6 + s, 58.4], [28 + s, 56.8], [21.6 + s, 58.6], [15 + s, 57], [10.8 + s, 55], [13.6, 36]], { rond: 0.75, bas: 0.4 });
    t.plis(-1, [20, 33, 17 + s, 56], [25, 32, 25 + s, 56], [30, 33, 33 + s, 56]).plis(1, [18, 34, 15 + s, 54], [23, 34, 22 + s, 56], [28, 34, 30 + s, 55]);
    motifCape(t, c, nom, true);
    t.membre(c, [[17, 28, 2.6], [24.5, 29.6, 2.8], [32, 28, 2.6]], { bord: 1 });
  }

  /* ================================================================ visage : yeux en x = 17 et 22 (face), 18 seulement (profil) */
  function tete(t, K, vue) {
    const S = K.S, p = vue === "profil";
    t.membre(S, [[24, 24, 2.7], [24, 28, 2.9]], { max: 2 });
    if (vue === "dos") { t.polygone(S, [[15.4, 11], [33, 11], [33, 20], [30, 24.6], [24.5, 26], [18.6, 24.6], [15.4, 20]], { rond: 0.8, bas: 0.4, max: 3 }); t.ellipse(S, 15.2, 18.6, 1.7, 2.4).ellipse(S, 33.4, 18.6, 1.7, 2.4); return; }
    if (p) t.polygone(S, [[15, 11], [31, 11], [31, 20], [28, 24.2], [21, 26.4], [17, 25.8], [15.6, 23.4], [14.9, 21], [13.4, 20], [14.9, 16.6]], { rond: 0.7, bas: 0.4, min: 2, max: 3 });
    else t.polygone(S, [[15.2, 12], [31, 12], [31, 20], [28, 24.2], [22.5, 26.4], [19.5, 26], [16.2, 22.5], [15.2, 18]], { rond: 0.7, bas: 0.4, min: 2, max: 3 });
    t.plis(-1, [29, 19, 29, 22], [23, 25, 27, 24]);
    const I = K.Y;
    if (p) t.points(OEIL, 0, [17, 17, 4]).points(BLANC, 4, [20, 18, 1, 3]).points(I, 1, [18, 18, 2]).points(I, 3, [18, 19, 2, 2]).points(OEIL, 0, [18, 18]).points(K.H, 1, [17, 15, 4]).points(K.S, 1, [16, 24, 3]).points(K.L, 2, [16, 24, 2]);
    else {
      t.points(OEIL, 0, [17, 17, 2], [22, 17, 4]).points(BLANC, 4, [17, 18, 1, 3], [25, 18, 1, 3], [22, 18, 1, 2]).points(I, 1, [18, 18, 1, 3], [23, 18, 2]).points(I, 3, [18, 20], [23, 19, 2, 2]).points(OEIL, 0, [23, 18]);
      t.points(K.H, 1, [17, 15, 2], [22, 15, 4]).points(S, 1, [19, 21], [20, 24, 3]).points(K.L, 2, [20, 24, 2]);
    }
    t.ellipse(S, 29.6, 19.6, 1.6, 2.4, { min: 2 }).points(S, 1, [29, 19, 1, 2]);
  }
  /* Ce qui se porte sur le visage, sous les cheveux. */
  function surVisage(t, K, a, p) {
    const S = K.S, H = K.H, n = p ? 18 : 22;   // n : bord gauche de l'œil proche
    switch (a) {
      case "taches": t.points(S, 1, [n, 22], [n + 2, 22], [n + 1, 23], [n + 4, 22]); if (!p) t.points(S, 1, [17, 22], [18, 23]); break;
      case "joues": t.points(K.J, 2, [n + 1, 22, 4], [n + 2, 23, 2]); if (!p) t.points(K.J, 2, [17, 22, 2]); break;
      case "cicatrice": t.points(K.J, 1, [n + 4, 14], [n + 4, 15], [n + 3, 16], [n + 3, 21], [n + 2, 22], [n + 2, 23]).points(K.S, 4, [n + 5, 15], [n + 4, 21], [n + 3, 22]); break;
      case "peinture": t.points(PLUME, 2, [n, 22, 6], [n + 1, 24, 4]).points(GEMME, 2, [n - 2, 13, 2, 3]); if (!p) t.points(PLUME, 2, [16, 22, 2], [17, 24, 1]); break;
      case "yeux_etoiles": t.points(LUEUR, 1, [n, 18, 3, 3]).points(LUEUR, 3, [n + 1, 18, 1, 3], [n, 19, 3]).points(BLANC, 4, [n + 1, 19]).points(LUEUR, 4, [n + 5, 21], [n + 4, 22, 3], [n + 5, 23]); if (!p) t.points(LUEUR, 1, [17, 18, 2, 3]).points(LUEUR, 3, [17, 19, 2], [18, 18, 1, 3]).points(BLANC, 4, [18, 19]).points(LUEUR, 4, [16, 22]); break;
      case "masque": t.polygone(VIOLINE, p ? [[13.4, 15.6], [25, 15], [28, 16], [24, 22], [18, 22], [14, 21]] : [[14.4, 16], [20, 17], [27, 15], [30, 16], [27, 21.6], [22, 22], [20, 20.4], [18, 22], [15, 21.4]]).trait(OR, 3, [15, 16, 19, 17], [21, 17, 28, 15]);
        t.points(BLANC, 4, [n, 18, 3, 2]).points(K.Y, 1, [n + 1, 18, 1, 2]); if (!p) t.points(BLANC, 4, [17, 18, 2, 2]).points(K.Y, 1, [18, 18, 1, 2]); break;
      case "masque_nuit": t.polygone(JAIS, p ? [[13, 20.4], [22, 21], [31, 19], [30, 24], [24, 27.6], [17, 27.4], [15, 24]] : [[14.8, 20.6], [21, 21.6], [31, 19.4], [30, 24.4], [23, 28], [18.6, 27.4], [15.6, 23.6]]).plis(-1, [17, 23, 21, 24], [24, 24, 29, 22]).trait(VIOLINE, 3, [15, 20.6, 21, 21.6], [21, 21.6, 31, 19.6]); break;
      case "barbe": t.membre(H, p ? [[28.4, 20, 1.8], [25, 24.6, 3], [19, 26, 3.2], [18, 30, 1.6], [18.4, 32, 0.5]] : [[29.4, 20, 1.7], [27, 24.4, 3], [21.6, 26.4, 3.4], [20.8, 30.4, 2], [21, 33, 0.5]]).membre(H, p ? [[21, 22.6, 1.1], [15, 22.8, 1]] : [[25, 22.6, 1.1], [17.6, 22.8, 1.1]]).plis(-1, [21, 28, 21, 31], [25, 25, 24, 28]).points(K.L, 1, p ? [16, 24, 3] : [20, 24, 3]); break;
      case "moustache": t.membre(H, p ? [[24, 22.4, 0.7], [19, 22.8, 1.4], [14.6, 22, 0.8]] : [[27, 21.8, 0.6], [23, 23, 1.4], [20.2, 22.6, 1.2], [17.6, 23, 1.3], [15, 21.8, 0.6]], { bord: 1 }); break;
      case "cache_oeil": t.trait(JAIS, 1, [15, 15.5, 31, 11.5], [15, 16.5, 31, 12.5]).polygone(JAIS, [[n - 1, 15.6], [n + 5, 15], [n + 5.4, 19], [n + 2.4, 22.4], [n - 0.6, 20]]).points(JAIS, 4, [n + 1, 17, 2]); break;
    }
  }
  /* Ce qui se porte par-dessus les cheveux. */
  function surCheveux(t, K, a, p) {
    const n = p ? 18 : 22, cercle = (m, x, y, w, h) => { t.points(m, 3, [x + 1, y, w - 2], [x, y + 1, 1, h - 2]).points(m, 1, [x + 1, y + h - 1, w - 2], [x + w - 1, y + 1, 1, h - 2]); };
    if (a === "lunettes") { cercle(FERF, n - 1, 16, 6, 6); if (!p) { cercle(FERF, 15, 16, 5, 6); t.points(FERF, 2, [20, 18]); } t.points(FERF, 2, [n + 5, 18, 29 - n - 5]).points(BLANC, 4, [n, 17]); }
    if (a === "monocle") { cercle(OR, n - 1, 16, 7, 7); t.points(OR, 4, [n, 16]).points(BLANC, 4, [n, 17]).trait(OR, 2, [n + 5, 23, n + 6, 26], [n + 6, 26, n + 5, 30]); }
  }

  /* ================================================================ coiffures
     arriere : ce qui passe derrière le corps ; devant : face et profil ; dos : vue de dos. */
  const B1 = { bord: 1 }, B2 = { bord: 2 };
  const meches = (t, h, l, o = B1) => l.forEach(m => t.membre(h, m, o));
  const crane = (t, h) => { t.ellipse(h, 25, 10.6, 10, 6.4).membre(h, [[31.2, 11, 4], [32.2, 16, 2.6]]); };
  const cote = (t, h, y = 21) => meches(t, h, [[[30.4, 11, 3.5], [30.4, 16.5, 2.1], [29.6, y, 0.7]]]);
  const nuque = (t, h, y = 24) => { t.ellipse(h, 24.5, 12.6, 10.6, 9.8); meches(t, h, [[[17, 15, 3.4], [16.2, 20, 2.2], [17, y - 1, 0.7]], [[32, 15, 3.4], [32.8, 20, 2.2], [32, y - 1, 0.7]], [[21, 16, 3.6], [20.4, y - 3, 2.2], [21.4, y + 0.6, 0.6]], [[28, 16, 3.6], [28.6, y - 3, 2.2], [27.6, y + 0.6, 0.6]], [[24.5, 15, 3.8], [24.4, y - 2, 2.4], [24.6, y + 1.6, 0.6]]], B2); t.plis(1, [19, 6, 17, 11], [22, 5, 21, 9]); };
  const frange = {
    peignee: (t, h) => meches(t, h, [[[21, 9.6, 3.8], [16.4, 12.4, 2.2], [14.8, 16, 0.8]], [[25, 9, 3.8], [21, 12.4, 1.9], [18.8, 14.6, 0.6]], [[29, 9.4, 3.7], [26, 12.8, 1.8], [23.4, 14.8, 0.6]]]),
    raie: (t, h) => { meches(t, h, [[[22, 9.6, 4], [16.4, 13, 2.8], [14.4, 18.4, 1.3], [14.8, 22, 0.5]], [[25, 9.4, 4.2], [29.6, 13, 3.4], [31, 19, 1.4], [30.6, 22, 0.5]]]); t.plis(-1, [23, 5, 23, 11]); },
    droite: (t, h) => { meches(t, h, [[[17.4, 9.4, 3.4], [16, 14.6, 1.8]], [[20.6, 9, 3.4], [19.4, 14.8, 1.8]], [[24.4, 9, 3.4], [23.2, 14.8, 1.8]], [[28, 9.4, 3.4], [27, 14.8, 1.8]]]); },
  };
  const COIFFURES = {
    court: { devant(t, h) { crane(t, h); cote(t, h); frange.peignee(t, h); }, dos: (t, h) => nuque(t, h) },
    long: {
      arriere: (t, h, s) => meches(t, h, [[[29, 15, 6], [34.6, 28, 4.8], [36 + s, 39, 2.6], [34.6 + s, 44.6, 0.7]], [[20, 17, 5], [15.6, 28, 3], [15.4 + s, 36, 1.2], [16 + s, 39, 0.5]]]),
      devant(t, h, p, s) { crane(t, h); frange.raie(t, h); meches(t, h, p ? [[[30, 13, 3.4], [30.6, 22, 3], [32, 32, 2], [31 + s, 38, 0.7]]] : [[[16, 15, 2.2], [14.4, 21, 1.7], [15, 28, 1.4], [15.6 + s, 33, 0.5]], [[30.4, 13, 3.4], [31.4, 22, 2.8], [31.6, 31, 1.9], [30.4 + s, 37, 0.6]]]); t.plis(1, [31, 18, 31, 25]); },
      dos(t, h, s) { t.ellipse(h, 24.5, 12.6, 10.6, 9.8); meches(t, h, [[[17.4, 14, 3.8], [14.6, 28, 3.4], [15.4 + s, 41, 0.8]], [[31.6, 14, 3.8], [34.4, 28, 3.4], [33.6 + s, 41, 0.8]], [[21, 14, 4.4], [19.4, 30, 3.8], [20 + s, 44.6, 0.8]], [[28.2, 14, 4.4], [29.6, 30, 3.8], [29 + s, 44.6, 0.8]], [[24.6, 13, 4.6], [24.6, 31, 3.8], [24.6 + s, 47, 0.8]]]); t.plis(1, [19, 6, 17, 11], [22, 5, 21, 10], [18, 24, 18, 32], [27, 24, 27, 34]); },
    },
    meche: { devant(t, h) { crane(t, h); cote(t, h, 22); meches(t, h, [[[19, 10, 3.4], [15.8, 13.4, 1.8], [14.6, 17, 0.6]], [[29, 7.4, 4.2], [23, 10.6, 3.8], [17.8, 15.4, 2.2], [16.8, 20.4, 0.6]], [[30, 9.6, 4], [27.4, 13, 2.2], [26.6, 15.6, 0.6]]]); t.plis(1, [27, 6, 20, 11]); }, dos(t, h) { nuque(t, h); meches(t, h, [[[27, 5, 3.4], [20, 5.6, 3], [15.4, 9.6, 1.6], [13.4, 14, 0.6]]]); } },
    queue: {
      arriere: (t, h, s) => { meches(t, h, [[[33, 8, 3], [39, 10, 3.4], [41 + s, 20, 3.4], [39.6 + s, 29, 2], [41 + 1.6 * s, 34, 0.6]]]); t.plis(1, [39, 11, 40, 22]); },
      devant(t, h) { crane(t, h); frange.peignee(t, h); cote(t, h, 23); t.ellipse(PLUME, 34.4, 8.4, 1.7, 2.6); },
      dos(t, h, s) { nuque(t, h, 22); meches(t, h, [[[25, 7, 3.4], [26.4, 15, 4], [26 + s, 26, 3.6], [24 + s, 35, 1.8], [25.4 + 1.6 * s, 40, 0.6]]]); t.plis(1, [25, 12, 25, 27]).ellipse(PLUME, 25, 8, 3, 1.8); },
    },
    couettes: {
      arriere: (t, h, s) => meches(t, h, [[[34, 12, 3], [39.6, 16, 3.6], [40 + s, 24, 2.8], [38.6 + s, 31, 0.8]]]),
      devant(t, h, p, s) { crane(t, h); frange.droite(t, h); cote(t, h); if (!p) { meches(t, h, [[[14, 13, 2.4], [10.6, 17, 3], [10 + s, 23, 2.4], [11.4 + s, 29, 0.7]]]); t.ellipse(ROSE, 14, 12.6, 1.6, 2); } t.ellipse(ROSE, 34.6, 12.4, 1.7, 2.1); },
      dos(t, h, s) { nuque(t, h, 23); t.plis(-2, [24, 4, 24, 22]); [[14, 10, 9.6], [35, 39, 39.4]].forEach(([x, a, b]) => { meches(t, h, [[[x, 13, 2.6], [a, 18, 3.4], [b + s, 25, 2.6], [b + (x < 24 ? 1.6 : -1.6) + s, 31.6, 0.7]]]); t.ellipse(ROSE, x, 13, 1.7, 2); }); },
    },
    tresse: {
      devant(t, h, p, s) { crane(t, h); frange.raie(t, h); const x = p ? 28 : 31.6; for (let i = 0; i < 6; i++) t.ellipse(h, x + (i % 2 ? 1 : -0.6) + (i > 3 ? s * 0.6 : 0), 21.6 + i * 3.4, 3 - i * 0.16, 2.6, B1); t.ellipse(PLUME, x + s * 0.6, 41, 1.8, 1.4); meches(t, h, [[[x + s * 0.6, 42, 1.7], [x + s, 45, 0.6]]]); },
      dos(t, h, s) { nuque(t, h, 22); for (let i = 0; i < 7; i++) t.ellipse(h, 24.6 + (i % 2 ? 1.1 : -1.1) + (i > 3 ? s * 0.6 : 0), 20 + i * 3.4, 3.4 - i * 0.16, 2.6, B1); t.ellipse(PLUME, 24.6 + s * 0.6, 43, 2, 1.4); meches(t, h, [[[24.6 + s * 0.6, 44, 1.8], [24.6 + s, 47.4, 0.6]]]); },
    },
    boucles: {
      arriere: (t, h) => [[33, 21, 4], [35, 16, 4], [15.4, 21, 3]].forEach(([x, y, r]) => t.ellipse(h, x, y, r, r)),
      devant(t, h, p) { t.ellipse(h, 25, 9.6, 11, 7); [[34.4, 13, 3.6], [33, 19, 3.4], [31.6, 24, 2.8], [30, 6, 3.8], [24, 3.6, 3.8], [18, 6, 3.7], [14.6, 11, 3.2], ...(p ? [] : [[13.8, 16, 2.7], [14.2, 20.6, 2.2]]), [18.4, 11.6, 3], [22.6, 11, 3], [27, 11.4, 3.1], [30.6, 14, 2.8]].forEach(([x, y, r]) => t.ellipse(h, x, y, r, r, B1)); },
      dos(t, h) { t.ellipse(h, 24.5, 13, 11, 11); [[16, 6, 3.8], [22, 3.6, 4], [28, 4, 4], [33, 8, 3.8], [14, 12, 3.6], [35, 14, 3.6], [15, 18, 3.6], [34, 20, 3.4], [18.6, 23, 3.4], [30, 24, 3.4], [24.4, 25, 3.4], [20, 11, 3.6], [27, 11, 3.8], [22, 17.6, 3.6], [29, 17.6, 3.6]].forEach(([x, y, r]) => t.ellipse(h, x, y, r, r, B1)); },
    },
    herisse: {
      devant(t, h) { crane(t, h); meches(t, h, [[[31, 13, 4], [33, 20, 2.6], [31.5, 24, 1]], [[20, 9.5, 3.6], [15.4, 13.2, 1.9], [14, 17, 0.7]], [[24, 8.6, 3.6], [20.6, 12.4, 1.7], [19.6, 15, 0.5]], [[28, 9, 3.6], [25.6, 12.6, 1.6], [25.4, 15, 0.5]], [[30, 11, 3.5], [30, 17, 2], [29.3, 21, 0.7]]]); pointes(t, h); },
      dos(t, h) { nuque(t, h); pointes(t, h); },
    },
    chignon: { devant(t, h) { t.ellipse(h, 31, 2.8, 5, 4.6, B1).plis(-1, [29, 1, 32, 5]).plis(1, [28, 0, 30, 0]); crane(t, h); frange.peignee(t, h); cote(t, h, 24); }, dos(t, h) { nuque(t, h, 22); t.ellipse(h, 24.6, 4.4, 5.4, 4.8, B1).plis(-1, [22, 2, 26, 7], [26, 2, 28, 5]).trait(OR, 3, [17.6, 7, 21, 5], [28.6, 3.4, 31.6, 1.4]); } },
    rase: { devant(t, h) { t.polygone(h, [[15.4, 12.6], [16.6, 8.4], [20, 6], [26, 5.6], [31, 8], [32.4, 13], [31.6, 17], [28.6, 17.4], [28, 12.8]], { max: 2 }); }, dos(t, h) { t.polygone(h, [[15.4, 17], [15.6, 11], [18.6, 7], [24.5, 5.4], [30.4, 7], [33.4, 11], [33.4, 17], [30, 21.6], [24.5, 22.4], [19, 21.6]], { max: 2, rond: 0.8 }); } },
    afro: {
      arriere: (t, h) => t.ellipse(h, 25.6, 11, 14.6, 13.6),
      devant(t, h, p) { const o = p ? 1.6 : 0; t.volume(h, 0, 0, 64, 60, (x, y) => { const X = (t.miroir ? 2 * t.axe - (x - t.ox) : x - t.ox), Y = y - t.oy - t.dy, a = (X - 25.6) / 14.6, b = (Y - 9) / 13; if (a * a + b * b > 1 || ((X - 21 + o) / 8.4) ** 2 + ((Y - 21) / 9) ** 2 < 1) return null; const n = t.miroir ? -a : a; return [n, b, Math.sqrt(1 - a * a - b * b)]; }); crepe(t, h); },
      dos(t, h) { t.ellipse(h, 24.6, 11, 15, 14.4); crepe(t, h); },
    },
    carre: {
      arriere: (t, h) => t.membre(h, [[29, 14, 6], [32, 24, 4]]),
      devant(t, h, p) { crane(t, h); t.membre(h, [[31, 11, 4.2], [32.4, 18, 3.6], [31.6, 25, 3.4]], B1); if (!p) t.membre(h, [[17, 11, 3], [14.8, 17, 2], [15.2, 24.6, 1.9]], B1); frange.droite(t, h); t.plis(1, [31, 14, 31, 23], [20, 7, 29, 6]); },
      dos(t, h) { t.ellipse(h, 24.5, 12.6, 10.8, 9.8).polygone(h, [[13.8, 12], [35.2, 12], [36, 24], [34, 28.4], [24.5, 29.4], [15, 28.4], [13, 24]], { rond: 0.8, bas: 0.2, ombre: false }); t.plis(-1, [18, 14, 17, 27], [24, 12, 24, 28], [30, 14, 31, 27]).plis(1, [20, 8, 19, 26], [27, 12, 27, 26]); },
    },
    crete: { devant(t, h) { COIFFURES.rase.devant(t, h); crete(t, h); }, dos(t, h) { COIFFURES.rase.dos(t, h); meches(t, h, [[[24.6, 21, 1.4], [24.6, 14, 2.8], [24.6, 5, 3], [24.6, -5, 1]]]); t.plis(1, [23, -2, 23, 16]).plis(-1, [26, 0, 26, 18]); } },
    flamme: {
      devant(t, h) { crane(t, h); meches(t, h, [[[31, 12, 4], [34, 18, 2.4], [36.6, 21, 0.6]], [[20, 9.5, 3.6], [15.4, 13, 1.9], [13.4, 16, 0.6]], [[24, 8.6, 3.6], [20.6, 12.4, 1.7], [18.6, 14.6, 0.5]], [[29, 9, 3.6], [26, 12.8, 1.6], [24.8, 15, 0.5]]]); flammes(t, h); },
      dos(t, h) { nuque(t, h); flammes(t, h); },
    },
  };
  COIFFURES.givre = { devant(t, h) { COIFFURES.herisse.devant(t, h); givre(t, h); }, dos(t, h) { COIFFURES.herisse.dos(t, h); givre(t, h); } };
  function pointes(t, h) { meches(t, h, [[[22, 7, 3], [17, 4.2, 1.2], [14.5, 4.6, 0.5]], [[27, 6.5, 3], [25, 2.6, 1.4], [22, 0.6, 0.5]], [[31, 8, 3], [34, 4.4, 1.3], [36.5, 3.6, 0.5]], [[33, 12, 2.8], [37, 11.5, 1.2], [39, 13, 0.5]]]); }
  function crepe(t, h) { t.motif(h, (x, y, n) => h2(x, y, 5, 7, 11) ? { t: n - 1 } : h2(x + 2, y, 5, 7, 13) ? { t: n + 1 } : undefined); }
  function crete(t, h) { meches(t, h, [[[31, 13, 2], [30, 8, 2.8], [34.6, 2, 0.8]], [[28, 9, 3], [28, 3, 2.2], [31, -4, 0.7]], [[24, 9, 3], [23.4, 2, 2.2], [25, -6, 0.7]], [[20.4, 9.6, 2.6], [18.6, 4, 2], [18.4, -3, 0.7]]]); }
  function flammes(t, h) { meches(t, h, [[[17.6, 9, 3], [14.6, 4, 1.8], [15.4, -1, 0.5]], [[32, 9, 3.2], [36.4, 3, 1.8], [35.4, -2, 0.5]], [[21.6, 7, 3.2], [19.6, 0, 2.2], [22, -7, 0.5]], [[28.4, 7, 3.4], [30.6, -1, 2.2], [28.4, -9, 0.5]], [[25, 6, 3], [25, 0, 1.8], [24, -4.6, 0.5]]]); t.motif(h, (x, y, n) => y < 0 ? { m: LUEUR, t: Math.max(2, n) } : y < 6 && n > 2 ? { m: LUEUR, t: 2 } : undefined); }
  function givre(t, h) { t.motif(h, (x, y, n) => (y < 4 || x > 35 || h2(x, y, 7, 5, 29)) ? { t: Math.max(3, n + 1) } : undefined); }
  function teinteCheveux(t, h, nom) {
    if (nom === "arcenciel") t.motif(h, (x, y, n) => ({ m: ARC[Math.max(0, Math.min(5, (y + x * 0.2 - 4) / 6.6 | 0))], t: n }));
    if (nom === "etoilee") t.motif(h, (x, y) => etoiles(x, y, 7, 4));
  }

  /* ================================================================ chapeaux. COUVRE : hauteur au-dessus de laquelle les cheveux sont cachés dessous. */
  const COUVRE = { casque: 13, cornes: 13, aile: 13, heaume_champion: 13, sorcier: 9, chapeau_archimage: 9, beret: 8, bonnet: 10, paille: 8, plume: 9, hautforme: 9, tricorne: 9 };
  function dome(t, m, dos) {
    t.polygone(m, [[13.6, 14], [14, 8], [17.4, 2.6], [24.6, 0], [31.6, 2], [35.6, 7.6], [36, 14.4], [25, 13]], { rond: 0.8, bas: 0.55 }).plis(-1, [25, 1, 25, 11]).plis(1, [23, 1, 23, 10], [18, 5, 16, 10]);
    if (dos) t.polygone(m, [[13.6, 12], [35.8, 12], [36.4, 19], [33, 20.6], [24.5, 21.6], [16, 20.6], [12.6, 19]], { rond: 0.85, bas: 0.7 }).plis(-1, [14, 18, 35, 18]).plis(1, [16, 16, 24, 16]);
    else t.polygone(m, [[29.6, 12], [36, 12], [35.4, 21], [31.6, 24.6], [29.4, 20]]);
  }
  function casque(t, m, dos, bande) {
    dome(t, m, dos); t.membre(bande, [[14, 13.6, 1.5], [24, 12.4, 1.5], [35.6, 13.8, 1.5]]);
    if (!dos) t.polygone(bande, [[18.8, 12], [21.4, 12], [21.2, 20], [19.8, 21], [18.8, 20]], { min: 2 }); t.points(bande, 4, [17, 13], [28, 13], [32, 13]);
  }
  function pointu(t, c, ruban, dos) {
    t.polygone(c, [[8.6, 13.6], [14.6, 10.4], [33, 9.4], [40.6, 12.6], [36.6, 15.4], [25, 13.8], [13.6, 15.4]], { rond: 0.8, bas: 0.6 });
    t.membre(c, [[24.5, 9.6, 8.4], [27, 3.4, 5.2], [32.6, -1, 2.8], [38.4, 1.4, 1]], B1).plis(-1, [27, 3, 24, 7], [31, 0, 33, 3]).plis(1, [21, 1, 19, 6]);
    t.points(ruban, 3, [16, 9, 6, 2]).points(ruban, 2, [22, 9, 11, 2]).points(ruban, 1, [16, 11, 17]); if (!dos) t.points(OR, 3, [19, 8, 4, 4]).points(ruban, 0, [20, 9, 2, 2]);
  }
  const OUV = { face: [21, 18.4, 7.6, 8.6], profil: [18.8, 18.4, 7.4, 8.6] };
  function capuche(t, c, vue, liser) {
    const lx = x => t.miroir ? 2 * t.axe - (x - t.ox) : x - t.ox, [ox, oy, rx, ry] = OUV[vue] || [0, -99, 1, 1];
    const trou = (X, Y) => ((X - ox) / rx) ** 2 + ((Y - oy) / ry) ** 2;
    t.volume(c, 0, 0, 64, 60, (x, y) => { const X = lx(x) - t.dx, Y = y - t.oy - t.dy, a = (X - 25.4) / 12.2, b = (Y - 13) / (Y < 13 ? 12.4 : 16), d = a * a + b * b; if (d > 1 || trou(X, Y) < 1) return null; return [t.miroir ? -a : a, b, Math.sqrt(1 - d)]; });
    if (vue === "dos") { t.polygone(c, [[16, 23], [33, 23], [37, 31], [31, 33.6], [24.5, 32.6], [18, 33.6], [12, 31]], { bas: 0.5 }).membre(c, [[25, 5, 5], [26.6, 13, 4.4], [25.6, 21, 2.6], [27, 27, 0.7]], B2).plis(-1, [17, 20, 15, 30], [32, 20, 34, 30]); if (liser) t.ourlet([c], 26, liser, 1); return; }
    t.membre(c, [[27, 3, 3.4], [32, 2.4, 2], [35, 5, 0.7]], B1).plis(-1, [30, 8, 32, 22], [27, 5, 31, 9]).plis(1, [21, 2, 17, 6]);
    t.motif(c, (x, y, n) => { const d = trou(x + 0.5, y + 0.5); return d < 1.34 ? (liser ? { m: liser, t: Math.max(1, n) } : { t: n + 1 }) : undefined; });
  }
  const plume = (t, m, pts) => { t.membre(m, pts, B1); };
  const CHAPEAUX = {
    bandeau(t, K, vue) { t.membre(K.T, [[14.6, 12.6, 1.5], [22, 11.4, 1.6], [34.4, 12.6, 1.5]]); if (vue === "dos") { t.ellipse(K.T, 24.5, 12.4, 2.2, 1.8); meches(t, K.T, [[[24, 13, 1.7], [21, 19, 1.5], [21.6, 25, 0.6]], [[25, 13, 1.7], [28, 18, 1.5], [28.6, 23, 0.6]]]); } else meches(t, K.T, [[[34.6, 12.6, 1.8], [39, 15.6, 1.6], [43, 15, 0.6]], [[34.6, 13, 1.7], [38, 19, 1.5], [38.6, 24, 0.6]]]); },
    capuche: (t, K, vue) => capuche(t, K.T, vue, K.T2), capuche_maitre: (t, K, vue) => { capuche(t, JAIS, vue, VIOLINE); if (vue !== "dos") t.ellipse(ACIER, vue === "profil" ? 19.4 : 21.4, 8.8, 1.6, 1.6); },
    casque: (t, K, vue) => casque(t, ACIER, vue === "dos", FERF),
    cornes(t, K, vue) { const l = [[[34, 8, 2.8], [40.6, 5.6, 2.2], [42.6, -1, 1.5], [41.4, -6, 0.5]]], g = [[[15, 8, 2.8], [8.8, 5.6, 2.2], [6.6, -1, 1.5], [8, -6, 0.5]]]; meches(t, IVOIRE, l); casque(t, FERF, vue === "dos", OR); meches(t, IVOIRE, g); t.plis(-1, [8, 4, 10, 6], [7, 0, 9, 1], [40, 4, 42, 6], [41, 0, 43, 1]); },
    aile(t, K, vue) { const aile = (x, s) => [[[x, 9, 2.4], [x + s * 5, 7, 1.8], [x + s * 10, 5, 0.6]], [[x, 7, 2.4], [x + s * 5, 3.4, 1.8], [x + s * 10, 0, 0.6]], [[x, 5.4, 2.2], [x + s * 4, -0.6, 1.7], [x + s * 7.4, -6, 0.5]]]; meches(t, HERMINE, aile(35, 1)); casque(t, ACIER, vue === "dos", OR); meches(t, HERMINE, aile(14, -1)); },
    heaume_champion(t, K, vue) { casque(t, OR, vue === "dos", K.sang); meches(t, K.sang, vue === "dos" ? [[[24.5, 3, 2.2], [24.5, -4, 2.8], [24.6, 6, 2.8], [24.4, 18, 1.6], [25, 23, 0.6]]] : [[[20, 2, 1.8], [23, -5, 2.6], [31, -5.6, 3], [37, 0, 3], [39.4, 8, 2], [38.6, 14, 0.6]]]); t.plis(1, [23, -6, 30, -7]); if (vue !== "dos") t.ellipse(RUBIS, vue === "profil" ? 19 : 21, 8.6, 1.8, 1.8); },
    sorcier: (t, K, vue) => pointu(t, K.T, K.T2, vue === "dos"),
    chapeau_archimage(t, K, vue) { const c = K.archi; pointu(t, c, VIOLINE, vue === "dos"); t.motif(c, (x, y) => etoiles(x, y, 7, 1)); t.trait(OR, 3, [9, 14, 14, 15], [14, 15, 25, 13.6], [25, 13.6, 36, 15]).ellipse(LUEUR, 39, 3.4, 2, 2); if (vue !== "dos") t.ellipse(GEMME, 21, 10, 2, 2); },
    beret(t, K, vue) { t.membre(K.T, [[15.6, 8.6, 2.6], [22, 5.6, 5], [32, 6.4, 5], [37.4, 9.6, 2.2]], B1).plis(1, [18, 4, 26, 2]).plis(-1, [18, 10, 34, 11]).membre(K.T, [[26, 1.6, 0.9], [27, -1, 0.8]]); if (vue !== "dos") t.ellipse(OR, 17.6, 8.6, 1.5, 1.5); },
    bonnet(t, K) { t.ellipse(HERMINE, 26, -2.6, 3.6, 3.4).polygone(K.T, [[14.6, 11], [16, 5], [20, 1.4], [26, 0], [31, 2], [34, 6], [35, 11]]).plis(-1, [19, 3, 18, 9], [23, 1, 23, 9], [28, 1, 28, 9], [32, 4, 32, 9]).membre(HERMINE, [[15, 11.6, 2.3], [24, 10.4, 2.3], [34.6, 11.6, 2.3]]).plis(-1, [18, 10, 18, 13], [22, 9, 22, 12], [26, 9, 26, 12], [30, 9, 30, 12]); },
    paille(t, K) { const P = M("#d9b45e"); t.polygone(P, [[5.4, 13], [12, 9.6], [25, 8.2], [37, 9.4], [44, 12.6], [37, 15.6], [25, 14], [12, 15.8]], { bas: 0.7 }).polygone(P, [[15.4, 11], [16.4, 4], [21, 1], [28.6, 1], [33, 4], [34, 11], [25, 10]]).motif(P, (x, y, n) => (x + y) % 4 === 0 || (x - y) % 5 === 0 ? { t: n - 1 } : undefined).points(PLUME, 2, [16, 8, 18, 2]).points(PLUME, 1, [16, 10, 18]); },
    plume(t, K) { const c = M("#7a6a3c"); t.polygone(c, [[7.4, 14.4], [13, 10.4], [32, 9.4], [41, 12], [37, 15.6], [25, 14], [13, 15.8]], { bas: 0.7 }).polygone(c, [[15.4, 11], [16.6, 3.6], [21, 0.6], [28.6, 1.4], [32.6, 4.6], [34, 11], [25, 10]]).plis(-1, [23, 1, 25, 5]).points(K.T, 2, [16, 8, 18, 2]).points(K.T, 0, [16, 10, 18]); plume(t, PLUME, [[30, 9.6, 1.7], [35.6, 3, 2.4], [39.6, -5, 1.6], [39, -9, 0.5]]); t.plis(1, [31, 8, 38, -5]); },
    hautforme(t, K) { t.polygone(JAIS, [[9, 12.4], [15, 9.4], [33, 9.2], [39.6, 12], [35, 14.6], [25, 13.4], [14, 14.8]], { bas: 0.7 }).polygone(JAIS, [[16, 11], [14.8, -6], [24, -8.4], [34.4, -6], [33, 11], [25, 10]], { rond: 0.9 }).plis(1, [17, -4, 18, 7], [18, -5, 19, 7]).points(K.T, 3, [16, 6, 6, 3]).points(K.T, 2, [22, 6, 11, 3]).points(K.T, 0, [16, 9, 17]); },
    tricorne(t, K, vue) { t.polygone(JAIS, [[16, 10], [18, 2], [31, 2], [33.6, 10]]).polygone(JAIS, [[6, 12.6], [9, 4.4], [17, 6.4], [24.6, 5.4], [33, 5.8], [41.6, 4], [42.6, 12], [33, 13.4], [24, 14.6], [15, 13.8]], { bas: 0.6 }).trait(OR, 3, [9, 4.6, 17, 6.6], [17, 6.6, 24.6, 5.6], [24.6, 5.6, 33, 6]).trait(OR, 2, [33, 6, 41, 4.4]); if (vue !== "dos") { const x = vue === "profil" ? 17 : 20; t.points(HERMINE, 4, [x, 8, 4, 3], [x + 1, 11, 2]).points(JAIS, 0, [x, 9], [x + 3, 9]); } },
    diademe(t, K, vue) { t.trait(ACIER, 4, [15, 12, 20, 11], [20, 11, 34, 12]).trait(ACIER, 1, [15, 13, 20, 12], [20, 12, 34, 13]); if (vue !== "dos") { const x = vue === "profil" ? 19 : 21; t.polygone(ACIER, [[x - 4, 11.6], [x, 5.6], [x + 4, 11.6]], { min: 2 }).ellipse(ROSE, x, 9.6, 1.9, 2.1).points(GEMME, 4, [x - 6, 11], [x + 6, 11]); } },
    demon(t, K) { const c = M("#a8322e"), n = (x, y) => y < -1 ? { m: JAIS, t: 2 } : undefined; meches(t, c, [[[17, 7, 2.6], [13, 2.4, 2.1], [13.4, -4, 1.2], [16, -7.4, 0.5]], [[32, 7, 2.6], [36.4, 2.4, 2.1], [36, -4, 1.2], [33.4, -7.4, 0.5]]]); t.plis(-1, [13, 4, 16, 5], [12, 1, 14, 2], [34, 5, 37, 4], [35, 2, 38, 1]).motif(c, n); },
    couronne(t, K, vue) { t.polygone(OR, [[14.6, 11.6], [13.6, 2], [18, 6.4], [20.4, 0], [24.4, 6], [29, 0], [31, 6.4], [35.6, 2], [34.6, 11.6], [24.4, 10.4]], { rond: 0.9 }).points(OR, 4, [13, 1], [20, -1], [29, -1], [35, 1]).points(OR, 1, [15, 11, 19]); (vue === "dos" ? [] : [[17.4, RUBIS], [22, GEMME], [28, RUBIS]]).forEach(([x, m]) => t.ellipse(m, x, 8.6, 1.5, 1.5)); },
    couronne_givre(t, K, vue) { meches(t, GLACE, [[[15, 10, 1.9], [13, 1, 0.5]], [[34, 10, 1.9], [36.6, 1, 0.5]], [[18.4, 9.4, 2], [17.6, -3, 0.5]], [[30.4, 9.4, 2], [31.6, -3, 0.5]], [[24.4, 9.4, 2.5], [24.4, -8, 0.5]]]); t.membre(GLACE, [[14.8, 11, 1.5], [24, 10.2, 1.7], [34.4, 11, 1.5]]); if (vue !== "dos") t.ellipse(M("#3f78c4", { metal: 1 }), vue === "profil" ? 19 : 22, 9.8, 1.8, 2); },
    couronne_bois(t, K, vue) { const l = [[[17, 9, 1.6], [13.6, 1, 1.3], [14.6, -6, 0.6]], [[14, 2.6, 1.2], [9.6, -1.6, 0.6]], [[32, 9, 1.6], [35.6, 1, 1.3], [34.6, -6, 0.6]], [[35.2, 2.6, 1.2], [39.6, -1.6, 0.6]]]; meches(t, BOIS, l); t.membre(BOIS, [[14.8, 11, 1.4], [24, 9.8, 1.5], [34.4, 11, 1.4]]); [[16, 10], [19.6, 8.6], [28.6, 8.8], [32, 10.4], [9.8, -1.6], [39.6, -1.4], [14.6, -5.4], [34.6, -5.4]].forEach(([x, y], i) => t.ellipse(FEUILLE, x, y, 2, 1.4, { d: i % 2 })); const x = vue === "profil" ? 21 : 24; t.points(ROSE, 3, [x - 1, 8, 4, 2], [x, 7, 2, 4]).points(LUEUR, 4, [x, 8, 2, 2]); },
    aureole(t) { t.volume(LUEUR, 0, 0, 64, 40, (x, y) => { const X = x - t.X(24.6), Y = y - t.Y(-1.4), a = (X / 10.4) ** 2 + (Y / 3.4) ** 2, b = (X / 7.6) ** 2 + (Y / 1.6) ** 2; return a <= 1 && b > 1 ? [X / 14, Y / 5, 0.8] : null; }, { ombre: false, min: 2 }); },
  };

  /* ================================================================ armes : la main est en (11,5 ; 39,5) */
  /* Lame à deux pans, du talon (x0, y0) à la pointe (x1, y1), large de 2 × w. */
  function lame(t, m, x0, y0, x1, y1, w, clair = 3, sombre = 1) {
    const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L, k = Math.min(w * 2.4, L * 0.3), ex = x1 - ux * k, ey = y1 - uy * k, nx = -uy, ny = ux, s = nx < 0 ? 1 : -1, g = t.miroir ? -1 : 1;
    const pan = (q, tn, e) => t.polygone(m, [[x0, y0], [x0 + q * nx * w, y0 + q * ny * w], [ex + q * nx * w, ey + q * ny * w], [x1, y1]], { ton: tn, ombre: e });
    pan(-s * g, sombre, true); pan(s * g, clair, false);
    t.trait(m, 4, [x0 + s * g * nx * (w - 0.5), y0 + s * g * ny * (w - 0.5), ex + s * g * nx * (w - 0.5), ey + s * g * ny * (w - 0.5)]);
  }
  const hampe = (t, m, r = 1.2, y0 = 60, y1 = 14) => t.membre(m, [[12.6, y0, r], [10.2, y1, r]]).plis(-1, [12, 50, 13, 50], [11, 30, 12, 30]);
  const garde = (t, m, l = 5) => t.membre(m, [[11 - l, 37.6, 1.1], [10.8, 36.4, 1.4], [10.8 + l, 35, 1.1]]);
  const poignee = (t, m, p) => t.membre(m, [[11, 37, 1.3], [12.4, 42.6, 1.3]]).ellipse(p, 12.8, 44, 1.8, 1.8);
  const ARMES = {
    epee(t) { lame(t, ACIER, 10.4, 36, 3.6, 11, 2.3); poignee(t, CUIRF, OR); garde(t, OR); },
    dague(t) { lame(t, ACIER, 10.6, 36.4, 6.4, 22, 2); poignee(t, CUIRF, OR); garde(t, OR, 3.4); },
    rapiere(t) { lame(t, ACIER, 10.4, 36, 2.6, 7, 1.2, 4, 2); poignee(t, CUIRF, OR); t.ellipse(OR, 10.6, 36.6, 3.6, 2.4).membre(OR, [[14, 37, 0.8], [15.4, 41, 0.8], [13.4, 44, 0.8]]); },
    lame_champion(t, K) { lame(t, ACIER, 10.4, 36, 1.4, 1, 3.2); t.trait(OR, 3, [9.6, 32, 4.4, 12]); poignee(t, K.sang, OR); garde(t, OR, 6.4); t.ellipse(OR, 5, 38.4, 1.7, 1.7).ellipse(OR, 17, 34.4, 1.7, 1.7).ellipse(RUBIS, 10.8, 36.4, 1.9, 1.9); },
    epee_glace(t) { lame(t, GLACE, 10.4, 36, 2, 5, 3, 3, 1); meches(t, GLACE, [[[8, 28, 1.6], [12.6, 23.6, 0.4]], [[6, 20, 1.6], [0.6, 18, 0.4]]]); poignee(t, JAIS, GLACE); garde(t, GLACE, 4.6); t.points(BLANC, 4, [-1, 12], [12, 16], [-3, 25]); },
    epee_feu(t) { meches(t, FEU, [[[10, 36, 3.2], [5, 24, 3.8], [2, 10, 2.2], [3.4, 3, 0.5]], [[8, 30, 2.6], [11, 23, 1.6], [10.6, 17, 0.4]], [[6, 28, 2.4], [0, 22, 1.6], [-1.6, 16, 0.4]], [[5, 18, 2.2], [8.6, 12, 1.2], [8, 7, 0.4]]]); lame(t, LUEUR, 10.2, 35.6, 4, 12, 1.5, 4, 3); poignee(t, CUIRF, OR); garde(t, OR, 4.6); t.points(FEU, 4, [12, 10], [-3, 9], [6, -1]); },
    dagues_jumelles(t) { lame(t, FERF, 9.6, 41, 0.6, 55, 1.9, 3, 1); t.membre(VIOLINE, [[7.6, 38.8, 1], [11.4, 42, 1]]); lame(t, FERF, 10.6, 36.4, 5.6, 19, 2.1, 4, 2); t.trait(VIOLINE, 4, [9.4, 33, 6.4, 23]); poignee(t, VIOLINE, FERF); garde(t, JAIS, 3.8); },
    baton(t, K) { hampe(t, BOIS, 1.4, 60, 16); t.membre(BOIS, [[10.4, 18, 1.7], [6, 12, 1.5], [7.4, 6, 1.2], [11, 5, 0.7]]).membre(BOIS, [[10.6, 18, 1.5], [14.6, 13, 1.2], [14.4, 9, 0.6]], { d: -1 }).ellipse(K.gemme, 10.4, 11, 3, 3.2).points(BLANC, 4, [9, 9]); },
    baguette(t, K) { t.membre(CUIRF, [[12.2, 43, 1.4], [10, 34, 1.2], [7, 23, 0.8]]).membre(OR, [[11, 37.4, 1.5], [10.6, 36, 1.5]]); etoile(t, LUEUR, 6.4, 19.6, 4.4); t.points(LUEUR, 4, [0, 14], [12, 13], [13, 22], [-1, 25], [6, 10]); },
    baton_etoile(t) { hampe(t, VIOLINE, 1.3, 60, 16); t.membre(OR, [[10.6, 20, 1.8], [10.4, 17, 1.8]]); etoile(t, LUEUR, 10, 9, 8); t.points(BLANC, 4, [9, 8, 2, 2]).points(LUEUR, 4, [0, 16], [1, 2], [19, 3], [18, 17]); },
    baton_archimage(t, K) { hampe(t, K.archi, 1.4, 60, 18); t.points(OR, 3, [10, 30, 4], [10, 48, 5]).points(OR, 1, [10, 31, 4], [10, 49, 5]).membre(OR, [[10.6, 20, 1.8], [5, 15, 1.4], [4.4, 7, 1.1], [7, 2.4, 0.5]]).membre(OR, [[10.6, 20, 1.6], [16, 15, 1.4], [16.4, 7, 1.1], [14, 2.4, 0.5]]).ellipse(VIOLINE, 10.4, 10, 4.2, 4.4, { d: 1 }).points(BLANC, 4, [8, 7, 2, 2]).points(GEMME, 4, [-1, 4], [20, 1], [10, -2]); },
    baton_seve(t) { t.membre(BOIS, [[13, 60, 1.3], [11, 50, 1.4], [13, 40, 1.3], [10.4, 29, 1.4], [11.6, 18, 1.5]]).membre(BOIS, [[11.6, 19, 1.5], [6, 13, 1.3], [7, 6, 0.8]]).membre(BOIS, [[11.6, 19, 1.4], [15.6, 12, 1.2], [13.6, 5, 0.7]], { d: -1 }).ellipse(M("#5fd6a0", { vif: 1, metal: 1 }), 11, 11, 3.2, 3.6).points(BLANC, 4, [9, 9]); [[8.6, 26], [13.8, 33], [5.6, 5.4], [14, 4], [9.6, 46]].forEach(([x, y], i) => t.ellipse(FEUILLE, x, y, 2.2, 1.5, { d: i % 2 })); },
    lance(t) { hampe(t, BOIS, 1.1, 60, 8); lame(t, ACIER, 10, 7, 9.4, -8, 2.6); t.membre(PLUME, [[10, 8, 1.8], [10.2, 10, 1.6]]); meches(t, PLUME, [[[10.6, 9.6, 1.5], [14, 14, 1.2], [13.4, 18, 0.5]]]); },
    trident(t) { hampe(t, OR, 1.2, 60, 8); t.membre(OR, [[3, 4, 1.2], [6, 9.4, 1.4], [10.2, 10.4, 1.5], [14.6, 9, 1.4], [16.6, 3.4, 1.2]]).membre(OR, [[10.2, 10, 1.3], [9.8, 0, 1.2]]); lame(t, OR, 3, 4.6, 2.4, -4, 1.6, 4, 2); lame(t, OR, 9.8, 1, 9.6, -9, 1.8, 4, 2); lame(t, OR, 16.6, 4, 16.6, -4.6, 1.6, 4, 2); t.ellipse(GEMME, 10.2, 12, 1.6, 1.6); },
    hache(t) { hampe(t, BOIS, 1.4, 58, 12); t.polygone(ACIER, [[11, 15.4], [6, 13], [1.4, 9.6], [-0.6, 17], [0.4, 25], [4, 28.4], [7, 23.6], [11.4, 21.6]], { rond: 0.5, bas: 0.5 }).plis(1, [0, 11, -1, 17], [-1, 17, 1, 25]).polygone(ACIER, [[12, 16], [16.6, 14.6], [15.6, 18.6], [16.8, 23], [12, 21]], { d: -1 }).points(OR, 3, [9, 14, 4, 1], [10, 23, 4, 1]); },
    marteau(t) { hampe(t, BOIS, 1.4, 58, 16); t.polygone(FERF, [[0.4, 9.6], [19, 7], [20.4, 17.6], [1.8, 20.2]], { rond: 0.3, bas: 0.9 }).polygone(ACIER, [[-1, 9], [3, 8.4], [4.6, 20.4], [0.4, 21]], { bas: 0.7 }).polygone(ACIER, [[17, 6.6], [21, 6], [22.4, 18], [18.6, 18.4]], { bas: 0.7 }).points(OR, 3, [9, 11, 3, 5]).points(OR, 1, [11, 12, 1, 4]); },
    faux_lune(t) { hampe(t, VIOLINE, 1.2, 60, 8); t.membre(ACIER, [[12, 8, 2.4], [5, 5.6, 2.9], [-2, 9, 2.4], [-6, 16, 0.6]], { min: 1 }).trait(BLANC, 4, [10, 9.6, 5, 8], [5, 8, 0, 10.4], [0, 10.4, -4, 15]).ellipse(LUEUR, 11, 8, 2.4, 2.4).points(LUEUR, 4, [0, 1], [16, 3], [-5, 5]); },
    arc(t) { t.trait(LIN, 3, [12.6, 13, 13.6, 39], [13.6, 39, 15.4, 60]); t.membre(BOIS, [[13, 12.6, 0.8], [7.4, 18, 1.3], [7.6, 28, 1.6], [10.6, 38, 1.6], [9.8, 48, 1.6], [11, 56, 1.3], [16, 60.4, 0.8]]).membre(CUIR, [[10, 35.4, 1.9], [10.8, 41, 1.9]]).points(OR, 3, [7, 24, 3], [9, 49, 3]); },
    grimoire(t) { const g = M("#7a2f3a"); t.dx -= 1; t.dy -= 3; t.polygone(CUIRF, [[-1, 30], [14, 27.4], [17, 42], [2.4, 45]], { d: -1 }).polygone(LIN, [[0, 30.6], [14.6, 28], [16.6, 40.6], [3, 43.4]], { max: 3 }).polygone(g, [[-2.4, 29], [12, 26.4], [14.4, 39], [0.6, 42]], { rond: 0.5 }).points(OR, 3, [-2, 29, 2, 2], [10, 27, 2, 2], [12, 38, 2], [0, 40, 2]).ellipse(OR, 6, 34, 3.8, 3.2).ellipse(BLANC, 6, 34, 2.6, 2).points(OEIL, 0, [5, 33, 2, 2]); t.dx += 1; t.dy += 3; t.points(LUEUR, 4, [-3, 18], [4, 14], [11, 19], [8, 9], [0, 10]); },
    plume_geante: t => plumeEcrire(t, HERMINE, ACIER), plume_or(t) { plumeEcrire(t, LUEUR, OR); t.points(LUEUR, 4, [-3, 8], [16, 14], [13, 4], [-2, 26]); },
  };
  function plumeEcrire(t, m, tige) {
    // barbes à gauche et à droite de la tige, avec deux échancrures
    t.polygone(m, [[10.8, 35], [6.6, 31.6], [3.4, 27.6], [4.4, 26.4], [1, 22.6], [-0.6, 17.6], [1.2, 17], [-1.6, 11], [-1, 4], [2.6, -3.6], [7.4, -8.6], [9.6, -3], [10, 3.6], [8.4, 5], [11, 9.4], [11.4, 16], [9.6, 17.4], [12.4, 22], [12.8, 28]], { rond: 0.7, bas: 0.2 });
    for (let i = 0; i < 9; i++) { const y = 29 - i * 4, x = 9.4 - i * 0.9 + (i > 6 ? (i - 6) * 1 : 0); t.plis(-1, [x, y, x - 4, y - 3]).plis(-1, [x + 1, y, x + 3, y - 3]); }
    t.membre(tige, [[12.8, 45, 1], [10.6, 34, 0.9], [6, 17, 0.7], [4.4, 5, 0.6], [6.4, -5, 0.5]], { ombre: false, min: 2 }); lame(t, JAIS, 12.8, 45, 14.2, 51.6, 1.4, 3, 1);
  }
  function etoile(t, m, x, y, r) { const p = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r * 0.45 : r; p.push([x + Math.cos(a) * k, y + Math.sin(a) * k]); } t.polygone(m, p, { min: 2, rond: 0.7, bas: 0.7 }); }

  /* ================================================================ écharpe, collier, bouclier… */
  function auCou(t, a, vue, s) {
    if (a === "echarpe") {
      const e = M("#c8483c"); if (vue !== "face") meches(t, e, [[[30, 28, 2.6], [36, 32, 2.6], [41, 33 + s, 2], [45, 37 + s, 0.8]], [[29, 29, 2.2], [34, 36, 2.2], [38, 41 + s, 1.6], [39, 45 + s, 0.7]]]);
      t.polygone(e, [[16, 24.5], [21, 26.5], [29, 25], [33, 23.5], [34, 29], [29, 32.5], [21, 32.5], [15.5, 29.5]]).plis(-1, [18, 28, 24, 30], [24, 30, 32, 27]).plis(1, [18, 26, 23, 28]);
      if (vue === "face") { t.membre(e, [[28, 31, 2.6], [29 + s * 0.4, 38, 2.6], [28.6 + s, 44, 2.4]], B1); t.points(LIN, 3, [27, 45], [29, 45], [31, 44]); }
    }
    if (a === "collier") { t.membre(OR, [[19, 28, 1.1], [22, 31, 1.2], [25, 31.4, 1.2], [29.6, 28, 1.1]]); if (vue !== "dos") t.ellipse(OR, 23.4, 33.6, 2.8, 2.8).ellipse(RUBIS, 23.4, 33.6, 1.6, 1.6); }
    if (a === "guirlande_lierre") [[16.6, 28.6], [19, 31], [22, 32.8], [25.4, 33], [28.6, 31.6], [31.6, 29]].forEach(([x, y], i) => { t.ellipse(FEUILLE, x, y, 2.3, 1.8, { d: i % 2 }); if (i % 2) t.points(i === 3 ? ROSE : LUEUR, 4, [x, y - 1, 2, 2]); });
  }
  function bouclier(t, a, x, y, dos) {
    const ecu = a === "ecu_champion", B = ecu ? OR : ACIER, C = ecu ? M("#8f2a30") : BOIS, f = (k, o) => [[-8, -8], [0, -10], [8, -8], [7.4, 2], [4.6, 7.6], [0, 11], [-4.6, 7.6], [-7.4, 2]].map(([a, b]) => [x + a * k, y + b * k + (o || 0)]);
    if (ecu) { t.polygone(B, f(1)).polygone(dos ? CUIRF : C, f(0.76), { ombre: false }); if (!dos) { etoile(t, OR, x, y - 0.6, 5); t.ellipse(RUBIS, x, y - 0.4, 1.5, 1.5); } }
    else { t.ellipse(B, x, y, 8, 8.6).ellipse(dos ? CUIRF : C, x, y, 6.2, 6.8, { ombre: false }).plis(-1, [x - 3, y - 6, x - 3, y + 6], [x + 2, y - 6, x + 2, y + 6]); if (!dos) t.ellipse(B, x, y, 2.6, 2.6); }
    if (dos) t.membre(CUIR, [[x - 5, y, 1], [x + 5, y, 1]]);
  }
  function orbe(t, s) { const y = 2 + s; t.ellipse(VIOLINE, 44, y + 8, 4.2, 4.2, { d: 1 }).points(BLANC, 4, [42, Math.round(y) + 5, 2, 2]).trait(GEMME, 4, [38, y + 11, 42, y + 13.6], [42, y + 13.6, 48, y + 10]).trait(GEMME, 2, [48, y + 10, 50, y + 6]).points(LUEUR, 4, [39, 3], [50, 16], [48, 1]); }

  /* ================================================================ familiers : à droite du héros (x de 38 à 55), pattes au sol en y = 61 */
  const F = (C, Cl, E, o = {}) => ({ C: M(C, o.m), Cl: M(Cl), E: M(E, { vif: 1 }), ...o });
  const quatre = (t, m, l, h, r = 1.4) => l.forEach(([x, y], i) => t.membre(m, [[x, y, r + 0.9], [x + 0.4, y + (h - y) * 0.6, r], [x - 0.4, h, r]], { d: i > 1 ? -1 : 0 }));
  const oeil = (t, K, x, y) => t.points(K.E, 4, [x, y, 1, 2]).points(OEIL, 0, [x, y + 2]);
  function loup(t, n, K, s) {
    const { C, Cl } = K;
    if (!n) { t.membre(C, [[51, 56, 1.6], [54, 52 + s, 1.2]]); quatre(t, C, [[43.6, 56], [49.6, 56]], 60.4, 1.3); t.ellipse(C, 47, 55, 5, 3.6).ellipse(Cl, 44, 56, 2.4, 2.4); meches(t, C, [[[45.6, 46, 1.7], [47, 42.6, 0.5]], [[41, 46, 1.6], [40.4, 42.6, 0.5]]]); t.ellipse(C, 43, 49, 4.4, 4).ellipse(Cl, 40.4, 51, 2.4, 1.8).points(OEIL, 0, [38, 50, 2], [42, 48, 1, 2]).points(BLANC, 4, [42, 48]); return; }
    const g = n > 1 ? 1 : 0;
    meches(t, C, [[[52, 50, 2.6], [55.6, 47 + s, 2.6], [56, 41 + s, 0.7]]]); quatre(t, C, [[42, 52], [51, 52], [45, 52], [53.4, 52]].reverse(), 60, 1.4); t.membre(C, [[42.6, 49, 4.6 + g * 0.6], [51.6, 50, 4.2 + g * 0.4]]).membre(Cl, [[42, 52, 2.4], [48, 53.4, 1.5]], { d: -1 });
    meches(t, C, [[[45, 41, 3.6], [47.6, 47, 3], [46.6, 51, 0.8]], [[44, 40, 2], [46.6, 34, 0.5]], [[40.4, 40, 1.8], [40, 34, 0.5]]]); t.ellipse(C, 42, 42.4, 4.8, 4.4).membre(Cl, [[39.6, 44.6, 2.1], [36, 45.4, 1.4]]).points(OEIL, 0, [34, 44, 2]).plis(-1, [36, 46, 40, 46]); oeil(t, K, 40, 41);
    if (n >= 2) { t.membre(ACIER, [[43.6, 47, 2.4], [46, 45, 2]]).membre(ACIER, [[45, 45.8, 1.6], [52.6, 46.6, 1.6]]).points(OR, 3, [42, 47, 2], [48, 45, 2]); t.polygone(ACIER, [[39.4, 38.6], [44.6, 38], [44, 40.6], [40, 41]], { min: 2 }); }
    if (n >= 3) { meches(t, GEMME, [[[46, 41, 1.6], [50, 36 + s, 0.5]], [[48, 45, 1.6], [52, 40 + s, 0.5]], [[54, 45 + s, 1.6], [55, 38 + s, 0.5]]]); t.points(GEMME, 4, [36, 36], [51, 34], [55, 34]); }
  }
  function chouette(t, n, K, s) {
    const { C, Cl } = K, G = n === 0 ? 0.72 : n === 1 ? 0.88 : 1, x = 47.6, b = 61 - (n === 3 ? 5 - 2 * s : 0), Y = v => b - v * G, X = v => x + v * G;
    if (n === 3) { meches(t, C, [[[X(4), Y(15), 3], [X(8), Y(17), 2.4], [X(9), Y(9), 0.7]], [[X(4), Y(12), 2.8], [X(7.6), Y(10), 2], [X(8), Y(3), 0.6]], [[X(-4), Y(15), 3], [X(-10), Y(17), 2.4], [X(-11.4), Y(9), 0.7]], [[X(-4), Y(12), 2.8], [X(-9), Y(10), 2], [X(-9.6), Y(3), 0.6]]]); }
    t.points(FEU, 3, [X(-3.4), b, 3], [X(1), b, 3]);
    t.ellipse(C, x, Y(9), 6.6 * G, 9 * G).ellipse(Cl, X(-1.4), Y(7), 4.4 * G, 6 * G); t.motif(Cl, (a, y, v) => (y + a * 0) % 3 === 0 && a % 2 === 0 ? { m: C, t: v } : undefined);
    t.membre(C, [[X(4.6), Y(13), 2.8 * G], [X(6), Y(6), 2.4 * G], [X(5), Y(1.6), 0.7]], B1).membre(C, [[X(-6), Y(12), 2 * G], [X(-6.6), Y(6), 1.6 * G], [X(-5), Y(2), 0.6]], B1);
    t.ellipse(C, X(-0.6), Y(18), 6.6 * G, 5.8 * G); if (n !== 0) meches(t, C, [[[X(-5), Y(22), 1.6], [X(-7.6), Y(27), 0.5]], [[X(4), Y(22), 1.6], [X(6), Y(27.4), 0.5]]]);
    t.ellipse(K.V, X(-3.6), Y(17.6), 3.2 * G, 3.4 * G, { min: 2 }).ellipse(K.V, X(2), Y(17.6), 3.2 * G, 3.4 * G, { min: 2 });
    const o = [X(-4), X(1.6)].map(Math.round), y = Math.round(Y(18.6)); o.forEach(a => t.points(K.E, 3, [a - 1, y, 3, 2], [a, y - 1, 1, 4]).points(OEIL, 0, [a, y, 1, 2])); t.points(FEU, 3, [X(-1.4), Y(16), 2, 2]).points(FEU, 1, [X(-1.4), Y(14)]);
    if (K.R) t.points(K.R, 4, [X(-2), Y(9), 1, 3], [X(-3), Y(8), 3], [X(1), Y(5)], [X(-4), Y(4)]);
    if (n === 3) { t.trait(LUEUR, 4, [X(-5), Y(28.6), X(4), Y(28.6)]).trait(LUEUR, 2, [X(-5), Y(27), X(4), Y(27)]).points(LUEUR, 4, [38, 36], [54, 40], [40, 58], [55, 56]); }
  }
  function felin(t, n, K, s) {
    const { C, Cl } = K;
    if (n < 2) {
      const g = n ? 1 : 0.78, X = v => 47.4 + v * g, Y = v => 61 - v * g; t.membre(C, [[X(4), Y(2), 1.5], [X(8), Y(4), 1.4], [X(8), Y(9 + s), 1.3], [X(6), Y(11 + s), 0.8]]).ellipse(C, X(1), Y(5.4), 5 * g, 6 * g).membre(C, [[X(-2.6), Y(8), 1.7], [X(-3), Y(1), 1.5]]).membre(C, [[X(0.6), Y(7), 1.6], [X(0), Y(1), 1.4]]);
      meches(t, C, [[[X(-5), Y(18), 1.9], [X(-6), Y(23.6), 0.5]], [[X(1.4), Y(18), 1.9], [X(3), Y(23.6), 0.5]]]); t.ellipse(C, X(-1.6), Y(15), 5.6 * g, 4.8 * g).ellipse(Cl, X(-3), Y(12.4), 2 * g, 1.5 * g); [X(-5), X(0)].forEach(a => t.points(K.E, 4, [a, Y(16.4), 2, 2]).points(OEIL, 0, [a + 0.6, Y(16.4), 1, 2])); t.points(ROSE, 3, [X(-3.4), Y(13.4)]);
      if (n) { t.motif(C, (x, y, v) => h2(x, y, 5, 3, 17) ? { m: Cl, t: 3 } : undefined).points(Cl, 4, [38, 44], [54, 42], [40, 38]); } return;
    }
    t.membre(C, [[52.6, 50, 1.8], [55.4, 46, 1.5], [54.6, 40 + s, 1.4], [52, 37 + s, 1]]); quatre(t, C, [[53, 52], [44, 52], [50.4, 52], [41, 52]], 60, 1.5); t.membre(C, [[42, 50, 4.2], [51.4, 50, 4]]).plis(1, [42, 47, 50, 47]);
    meches(t, C, [[[43.4, 41, 1.9], [45, 36.6, 0.6]], [[39, 41, 1.8], [38, 36.6, 0.6]]]); t.ellipse(C, 41, 44, 4.7, 4.2).ellipse(Cl, 38, 46, 2.4, 1.8, { d: -1 }).points(OEIL, 0, [36, 45, 2]); t.points(K.E, 4, [38, 43, 2], [42, 43, 2]).points(OEIL, 0, [39, 43], [42, 43]);
    if (n > 2) { t.motif(C, (x, y, v) => { const d = semis(x, y, 5, 3); return d === 0 ? { m: Cl, t: 4 } : d === 1 && y > 45 ? { m: Cl, t: 2 } : undefined; }); meches(t, GEMME, [[[46, 46, 1.5], [49, 41 + s, 0.5]], [[52, 37 + s, 1.6], [49, 32 + s, 0.5]], [[44, 58, 1.4], [47, 55, 0.5]]]); t.points(GEMME, 4, [36, 36], [48, 34], [55, 34]); }
    else t.motif(C, (x, y, v) => y > 45 && h2(x, y, 5, 7, 13) ? { t: v + 1 } : undefined);
  }
  function cerf(t, n, K, s) {
    const { C, Cl } = K;
    if (!n) { quatre(t, C, [[50.4, 54], [44, 54]], 60.6, 1); t.membre(C, [[44.6, 53, 3], [50, 53, 3.2]]).membre(C, [[44, 51, 2], [42.6, 47, 1.9]]).membre(Cl, [[53, 52, 1.2], [54, 50 + s * 0.6, 0.8]]); meches(t, C, [[[44, 43, 1.4], [47.4, 41, 0.5]], [[41, 43, 1.3], [38.4, 41, 0.5]]]); t.ellipse(C, 42, 45, 3.4, 3.2).membre(Cl, [[40.4, 46.6, 1.5], [38.6, 47, 1.2]]).points(OEIL, 0, [37, 46], [41, 44, 1, 2]).points(BLANC, 4, [41, 44], [46, 51], [49, 51], [48, 53], [51, 53]); return; }
    const g = n > 1 ? 1 : 0, y = 38 - g;
    t.membre(Cl, [[54, 47, 1.5], [55.4, 45 + s * 0.6, 0.8]]); quatre(t, C, [[52.4, 51], [45, 51], [50, 51], [43, 51]], 60, 1.2); t.membre(C, [[43.6, 48.6, 4 + g * 0.4], [51.4, 48.6, 3.9 + g * 0.3]]).membre(Cl, [[44, 51.6, 1.6], [50, 51.6, 1.3]], { d: -1 });
    const A = K.A, bois = (x, k) => { const H = [0, 7, 10, 12][n]; const l = [[[x, y - 2, 1.1], [x + k * 2.4, y - 2 - H * 0.5, 1], [x + k * (n > 1 ? 3 : 1.6), y - 2 - H, 0.6]], [[x + k * 1.6, y - 2 - H * 0.35, 0.9], [x + k * -1.4, y - 2 - H * 0.8, 0.5]]]; if (n > 1) l.push([[x + k * 2.6, y - 2 - H * 0.55, 0.9], [x + k * 6, y - 2 - H * 0.8, 0.5]]); l.forEach(m => t.membre(A, m)); };
    bois(43.4, 1); t.membre(C, [[44, 47, 3.2], [42.6, 40, 2.5]]); bois(40.6, -0.8); meches(t, C, [[[43.6, y, 1.4], [48, y - 1.4, 0.5]]]); t.ellipse(C, 41.4, y + 0.6, 3.4, 3).membre(Cl, [[39.8, y + 2, 1.7], [36.8, y + 3, 1.3]]).points(OEIL, 0, [35, y + 2, 2], [40, y - 1, 1, 2]).points(n === 3 ? K.E : BLANC, 4, [40, y - 1]);
    if (n >= 2) meches(t, Cl, [[[42.6, 42.6, 2], [41.4, 48, 0.8]]]);
    if (n === 3) { [[46.6, y - 14], [37, y - 13], [49, y - 11]].forEach(([a, b]) => t.ellipse(FEUILLE, a, b, 1.7, 1.2)); t.points(LUEUR, 4, [35, 30], [54, 38], [50, 32], [37, 54], [55, 56]).motif(C, (a, b, v) => h2(a, b, 5, 7, 19) ? { m: A, t: 3 } : undefined); }
  }
  const FAMILIERS = {
    louveteau: [loup, 0, F("#8d929e", "#dcdde0", "#3a1f2e")], loup: [loup, 1, F("#7b8290", "#d6d6d8", "#ffe066")], loup_acier: [loup, 2, F("#97a0b0", "#e6e8ec", "#4fe0f0")], fenrir: [loup, 3, F("#3d4a66", "#8090a8", "#4fe0f0")],
    chouette: [chouette, 0, F("#b0937c", "#e8dccb", "#3a1f2e", { V: M("#f4ece0") })], chouette_arcane: [chouette, 1, F("#6a5bc0", "#b0a4ea", "#ffe066", { V: M("#d6d0f4"), R: LUEUR })], grand_duc: [chouette, 2, F("#80604e", "#c4a888", "#ff9f1a", { V: M("#dccbb8"), R: OR })], chouette_celeste: [chouette, 3, F("#2f3a86", "#5a78d0", "#ffffff", { V: M("#8fc0f0"), R: LUEUR })],
    chaton_ombre: [felin, 0, F("#5a5870", "#a8a6bc", "#b8a8ff")], chat_ombre: [felin, 1, F("#38344a", "#8a5ab8", "#b8a8ff")], panthere: [felin, 2, F("#343040", "#5a566a", "#ffe066")], panthere_spectrale: [felin, 3, F("#6a4a98", "#b0a4ea", "#4fe0f0")],
    faon: [cerf, 0, F("#bd8450", "#ecd4b0", "#3a1f2e")], cerf: [cerf, 1, F("#8f6040", "#d0a070", "#3a1f2e", { A: IVOIRE })], grand_cerf: [cerf, 2, F("#7a4c30", "#b88454", "#3a1f2e", { A: IVOIRE })], cerf_ancestral: [cerf, 3, F("#d6dce6", "#f6f2ea", "#1fc49a", { A: M("#5fd6a0", { vif: 1 }) })],
  };

  /* ================================================================ auras : lueur au ras de la silhouette, particules plus loin */
  const AURAS = {
    etincelles: { c: ["#fff7c2", "#ffe066"], n: 5, forme: 1 }, braises: { c: ["#ff793f", "#ffb142", "#e74c3c"], n: 4 }, flocons: { c: ["#ffffff", "#bfefff"], n: 5, forme: 1 }, ombres: { c: ["#6c3483", "#8e44ad", "#3d1f52"], n: 5, voile: 3 },
    divine: { c: ["#fff7c2", "#ffe066", "#ffffff"], n: 6, voile: 1, forme: 1 }, prisme: { c: ["#e85a64", "#f0964a", "#f0d050", "#60c878", "#50a0e0", "#a070d0"], n: 6, voile: 1 }, rage: { c: ["#ff5a3c", "#ff8a3f", "#c0392b"], n: 5, voile: 1 }, arcane: { c: ["#b8b0ff", "#7a6af0", "#80c4ff"], n: 6, voile: 1 },
    fumee: { c: ["#5a5a6c", "#74808a", "#3a3a48"], n: 4, voile: 2 }, lucioles: { c: ["#d4ff6b", "#fff7c2", "#7bed9f"], n: 4, forme: 1 },
  };
  function aura(c, w, h, nom, pas) {
    const A = AURAS[nom]; if (!A) return;
    const d = new Uint8Array(w * h), lot = [[], [], [], [], [], []]; c.forEach((k, i) => { if (k) { d[i] = 1; lot[0].push(i); } });
    for (let r = 1; r < 6; r++) for (const i of lot[r - 1]) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i % w + dx, y = (i / w | 0) + dy, j = y * w + x; if (x >= 0 && y >= 0 && x < w && y < h && !d[j]) { d[j] = r + 1; lot[r].push(j); } }
    const col = k => A.c[((k % A.c.length) + A.c.length) % A.c.length];
    if (A.voile) for (const i of lot[1]) { const x = i % w, y = i / w | 0; if ((x + y + pas) % A.voile === 0 || A.voile === 1) c[i] = col(nom === "prisme" ? Math.floor((y + pas) / 6) : (x * 3 + y * 5 + pas * 7) >> 2); }
    [2, 4].forEach((r, q) => lot[r].forEach(i => {
      const x = i % w, y = i / w | 0, k = (x * 31 + y * 17 + pas * 13 + q * 7) % (A.n * 11); if (k >= (q ? 3 : 5) || y > h - 6) return;
      c[i] = col(x + y); if (A.forme && k < 2) for (const j of [i - 1, i + 1, i - w, i + w]) { if (x > 0 && x < w - 1 && y > 0 && !c[j]) c[j] = col(x + y + 1); } else if (!A.forme && y > 0 && !c[i - w]) c[i - w] = col(x + y + 1);
    }));
  }

  /* ================================================================ assemblage */
  const CHEV = { givre: "#a8def2", arcenciel: "#d9505a", etoilee: "#343a80", flamme: "#e8581c" };
  function couleurs(av, pal) {
    const spe = SPE[av.tenue] || {}, s = pal.teint[av.teint] || "#f5c9a0", T0 = spe.T || pal.tenue[av.couleur_tenue] || "#2980b9", B0 = pal.bas[av.bas] || "#4a3b2c";
    const peau = { vif: 1, ombre: "#702434" }; if (av.teint > 5) peau.ombre = "#2a2458";
    return { S: M(s, peau), L: M("#c9675c"), J: M(av.teint > 5 ? "#c06a90" : "#e07a6a", { vif: 1 }), H: M(CHEV[av.coiffure] || pal.cheveux[av.cheveux] || "#5b3a1e", av.coiffure === "flamme" ? { vif: 1, ombre: "#8a1410" } : av.coiffure === "givre" ? { ombre: "#2a4a9a", metal: 1 } : undefined), Y: M(pal.yeux[av.yeux] || "#3b2a1a", { vif: 1 }),
      T: M(T0), T2: M(spe.T2 || (spe.T ? fonce(T0, 0.35) : B0)), B: M(B0), A: M(spe.A || "#8f9bb0", spe.glace ? { metal: 1, ombre: "#2a4a9a" } : { metal: 1 }), sang: M("#a02c34"), archi: M("#3a2f86"), gemme: M(T0, { vif: 1, metal: 1 }) };
  }
  /* opts.perso (habitants.js) : forme, coiffure, chapeau, couvre, arme — des dessins à la place de ceux du catalogue —
     et plus(t, K), peint juste avant l'arme. */
  function dessiner(av, pal, opts) {
    const perso = (opts && opts.perso) || {};
    const vue = (opts && opts.vue) || "face", pas = (opts && opts.pas) || 0, dos = vue === "dos", p = vue === "profil", face = !dos;
    const t = new T(64, 80, { ox: 8, oy: 15, axe: 24 }), K = couleurs(av, pal), P = posture(pas), s = P.flotte, haut = P.haut;
    t.miroir = !(vue === "face");
    const spe = SPE[av.tenue], V = (perso.forme || FORMES[(spe && spe.forme) || av.tenue] || FORMES.tunique)(K), a = av.accessoire, sousCapuche = av.chapeau === "capuche" || av.chapeau === "capuche_maitre";
    const nomC = av.coiffure === "arcenciel" || av.coiffure === "etoilee" ? "long" : av.coiffure, C = sousCapuche ? COIFFURES.court : perso.coiffure || COIFFURES[nomC] || COIFFURES.court;
    const cape = av.cape && av.cape !== "aucune" ? M(CAPES[av.cape] || "#b8383a") : null, ecu = a === "bouclier" || a === "ecu_champion";
    // bras : A tient l'arme, B se balance (ou porte le bouclier)
    const bA = p ? [20, 30, 14.6, 35.6, 11.5, 39.5] : [16.4, 30, 12, 36, 11.5, 39.5], bal = p ? P.f * 4.4 : P.f, bB = p ? [27, 30.4, 28 - bal * 0.5, 37, 26 - bal, 43 - Math.abs(bal) * 0.3] : [32.6, 30.4, 37, 36.6, 35.6, 43 + bal];
    const xE = p ? 25 : 37.4, yE = p ? 40 : 40.4, dA = p ? 0 : -P.f;
    const arme = () => { t.dy = haut + dA; (perso.arme || ARMES[av.arme] || ARMES.epee)(t, K); }, mainA = () => main(t, K, V, 11.7, 39.7);
    const brasA = () => { t.dy = haut + dA; bras(t, K, V, bA, p || dos ? { d: -1 } : {}); t.dy = haut; if (V.epaule) epauliere(t, V.epaule, bA[0] - 1.4, 29.6); };
    const brasB = () => { t.dy = haut; bras(t, K, V, bB, p ? {} : { d: -1 }); if (V.epaule) epauliere(t, V.epaule, bB[0] + (p ? 0 : 1.6), 30, p ? 0 : -1); main(t, K, V, bB[4], bB[5] + 0.6); };
    const buste = () => { t.dy = haut; if (p) t.sx = 0.82; V.torse(t, dos, s * 0.8); if (spe) spe.motif(t, K, dos); t.sx = 1; };
    const bas = () => { t.dy = 0; if (V.longue) { const f = P.f; if (p) { t.membre(CUIRF, [[26 + f * 4, 57, 2.6], [23 + f * 4, 60, 2]], { d: -1 }).membre(CUIRF, [[21 - f * 4, 57, 2.6], [18 - f * 4, 60, 2]]); } else t.membre(CUIRF, [[20, 57 + (f > 0 ? 0.6 : 0), 2.6], [dos ? 19.6 : 17, 60 + (f < 0 ? -1.4 : 0), 2]]).membre(CUIRF, [[29, 57, 2.6], [dos ? 29.4 : 28, 60 + (f > 0 ? -1.4 : 0), 2]]); } else jambes(t, V.jambe, V.botte, vue, P.f); };
    const familier = () => { const f = FAMILIERS[av.familier]; if (!f) return; t.dy = 0; t.sx = f[1] ? 0.84 : 0.95; t.dx = f[1] ? 1.2 : 0.4; f[0](t, f[1], f[2], pas === 1 || pas === 3 ? 1 : pas === 4 ? -0.6 : 0); t.dx = 0; t.sx = 1; };
    const coiffe = () => {
      const h = K.H, y = perso.couvre != null ? perso.couvre : COUVRE[av.chapeau]; if (dos) C.dos(t, h, s); else C.devant(t, h, p, s);
      if (sousCapuche) return; if (y != null) t.motif([h, LUEUR], (x, yy) => yy < y - 4 ? null : undefined); teinteCheveux(t, h, av.coiffure);
    };
    const chapeau = () => { const f = perso.chapeau || CHAPEAUX[av.chapeau]; if (f) f(t, K, vue); if (perso.plus) perso.plus(t, K); };

    t.dy = haut;
    if (face) {
      if (cape) capeArriere(t, cape, av.cape, vue, s);
      t.dy = haut; if (C.arriere && !sousCapuche) { C.arriere(t, K.H, s, p); teinteCheveux(t, K.H, av.coiffure); }
      if (p) { brasA(); arme(); t.dy = haut; mainA(); }
      bas(); if (!p) brasB(); buste(); if (V.epaule && !p) { t.dy = haut; epauliere(t, V.epaule, 34, 30, -1); }
      if (cape) { t.dy = haut; if (p) t.sx = 0.85; capeAttache(t, cape); t.sx = 1; }
      t.dy = haut; if (a === "collier" || a === "guirlande_lierre") auCou(t, a, vue, s);
      tete(t, K, vue); surVisage(t, K, a, p); coiffe(); surCheveux(t, K, a, p); chapeau();
      if (a === "echarpe") auCou(t, a, vue, s);
      if (p) { brasB(); if (ecu) { t.dy = haut; bouclier(t, a, xE - bal * 0.6, yE); } }
      else { arme(); brasA(); t.dy = haut + dA; mainA(); t.dy = haut; if (ecu) bouclier(t, a, xE, yE); }
    } else {
      arme(); brasA(); t.dy = haut + dA; mainA(); t.dy = haut; if (ecu) bouclier(t, a, xE, yE, true); brasB(); bas(); buste();
      if (V.epaule) { epauliere(t, V.epaule, 15, 29.6, -1); epauliere(t, V.epaule, 34, 30); }
      if (cape) capeDos(t, cape, av.cape, s);
      t.dy = haut; if (a === "collier" || a === "guirlande_lierre" || a === "echarpe") auCou(t, a, vue, s);
      tete(t, K, vue); coiffe(); chapeau();
      if (a === "barbe") t.membre(K.H, [[17.6, 24.4, 1.4], [16, 27, 1]], { dessous: 1 }).membre(K.H, [[31.4, 24.4, 1.4], [33, 27, 1]], { dessous: 1 });
    }
    t.dy = haut; if (a === "orbe_arcane") orbe(t, pas === 1 || pas === 3 ? -1 : 0);
    familier();
    const c = t.couleurs(); aura(c, t.w, t.h, av.aura, pas);
    return new Image64(t.w, t.h, c);
  }
  /* Un dessin prêt : même usage que l'ancienne Grille (w, h, c, peindre). */
  function Image64(w, h, c) { this.w = w; this.h = h; this.c = c; }
  Image64.prototype.peindre = function (cv, e, cadre) { peindrePixels(cv, this.c, this.w, this.h, e, cadre); };

  return { dessiner, Image: Image64, outils: { meches, lame, etoile, semis }, SPE, FORMES, COIFFURES, CHAPEAUX, ARMES, CAPES, FAMILIERS, AURAS };
})();
