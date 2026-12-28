/* Donjons et Conjugaisons — les objets posés dans le monde (panneau, puits, miroir, stèle…), les coffres et la potion.
 * Même moteur que les héros (pixels.js) et même toile : 64 × 80, axe x = 24, sol y = 61. Les coffres et la potion, vus
 * seulement à la boutique, ont une toile à leur taille.
 *   Objets.dessiner("puits").peindre(cv, 2) ;  Objets.dessiner("feu", 1) (2e image) ;  Objets.coffre(gros, ouvert) ;  Objets.potion()
 */
"use strict";

const Objets = (() => {
  const M = Pixels.matiere;
  const BOIS = M("#8a5c38"), BOISC = M("#b0845a"), BOISF = M("#5c3d2a"), PIERRE = M("#8d8b98"), PIERREC = M("#b4b2ba"), PIERREF = M("#5f5d6e"), FER = M("#7d879c", { metal: 1 }), FERF = M("#4d5466", { metal: 1 }), OR = M("#dcaa3a", { metal: 1 }), BRONZE = M("#c08a34", { metal: 1 }),
    EAU = M("#4f9fd0", { vif: 1, metal: 1, ombre: "#1c2f7a" }), ECUME = M("#cdeef8", { vif: 1 }), NUIT = M("#1c1a30"), ROUGE = M("#b4403a"), LIN = M("#ece4d4"), PAILLE = M("#d9b45e"), PAPIER = M("#e4d3a6"), ENCRE = M("#4a2e22"), MOUSSE = M("#6a9440"),
    FEU = M("#ff8a24", { vif: 1, ombre: "#a01c10", eclat: "#fff0a0" }), LUEUR = M("#ffe27a", { vif: 1, metal: 1, ombre: "#b86a1a" }), RUNE = M("#6fc8ff", { vif: 1, ombre: "#2a4ab0" }), BLANC = M("#f8f4ea"), BRAISE = M("#d8401c", { vif: 1 }),
    POMME = M("#cf3a36", { vif: 1 }), ORANGE = M("#e8892c", { vif: 1 }), CHOU = M("#86b448"), VERRE = M("#b8dce8", { metal: 1, vif: 1 }), POTION = M("#d8324a", { vif: 1, metal: 1, ombre: "#5a1040" }), LIEGE = M("#b98a5c");
  const B1 = { bord: 1 }, PLAT = { rond: 0.45, bas: 0.6 };
  const rect = (x, y, l, h) => [[x, y], [x + l, y], [x + l, y + h], [x, y + h]];
  /* Planche ou poutre : rectangle peu bombé. Veines : petits traits sombres le long du bois. */
  const planche = (t, m, x, y, l, h, o) => t.polygone(m, rect(x, y, l, h), Object.assign({}, PLAT, o));
  const veines = (t, ...l) => t.plis(-1, ...l);
  const pierres = (t, m, y0, h) => t.motif(m, (x, y, n) => { const r = Math.floor((y - y0) / h), d = ((y - y0) % h + h) % h, X = (x + 80 + (r & 1) * 5) % 10; return d === h - 1 || X === 0 ? { t: n - 1 } : d === 0 && X > 1 && X < 6 ? { t: n + 1 } : undefined; });

  const OBJETS = {
    panneau(t) {
      planche(t, BOISF, 21.6, 38, 5, 23); veines(t, [24, 48, 24, 58]); t.ellipse(MOUSSE, 20, 60, 3, 1.6).ellipse(MOUSSE, 28, 60.4, 3.6, 1.6, { d: 1 });
      t.polygone(BOISC, [[4, 18], [43, 16.6], [46.6, 24], [44, 31], [4.6, 32]], PLAT).polygone(BOISC, [[6, 33], [44.6, 32.4], [44, 44], [5, 45.4]], PLAT);
      veines(t, [7, 21, 20, 21], [30, 20, 41, 20], [8, 43, 22, 43], [32, 42, 42, 41]).plis(1, [6, 18, 41, 17]);
      t.points(ENCRE, 1, [10, 24, 5, 2], [17, 24, 9, 2], [28, 24, 6, 2], [10, 28, 12, 2], [24, 28, 7, 2], [10, 36, 8, 2], [20, 36, 5, 2], [27, 36, 11, 2], [10, 40, 11, 2], [23, 40, 6, 2]);
      t.points(FER, 3, [6, 20, 2, 2], [41, 20, 2, 2], [7, 35, 2, 2], [40, 35, 2, 2]).points(FER, 1, [7, 21], [42, 21], [8, 36], [41, 36]);
    },
    puits(t) {
      planche(t, BOIS, 6, 10, 4, 34); planche(t, BOIS, 38, 10, 4, 34); t.membre(BOISF, [[7, 20, 1.6], [41, 20, 1.6]]).membre(LIN, [[24, 20, 0.8], [24, 32, 0.8]]).membre(PAILLE, [[20, 20, 2.1], [28, 20, 2.1]]).membre(FER, [[41, 20, 1], [45, 20, 1], [45, 25, 1]]);
      t.ellipse(PIERREC, 24, 42, 20.6, 6).ellipse(NUIT, 24, 42.4, 16, 3.8, { ombre: false }).trait(EAU, 3, [14, 44, 22, 45.4], [27, 45.4, 33, 44]);
      t.polygone(BOIS, [[19.4, 31], [28.6, 31], [27.4, 41], [20.6, 41]], { rond: 0.9 }).points(FER, 3, [20, 33, 9]).points(FER, 2, [21, 38, 7]);
      t.polygone(PIERRE, [[3.6, 43], [12, 47], [24, 48.4], [36, 47], [44.4, 43], [43.6, 57], [36, 60.6], [24, 61], [12, 60.6], [4.4, 57]], { rond: 0.95, bas: 0.2, ombre: false }); pierres(t, PIERRE, 44, 5);
      t.ellipse(MOUSSE, 9, 57, 3.4, 2.4).ellipse(MOUSSE, 39, 58, 3, 2);
      t.polygone(ROUGE, [[24, -4], [46, 9], [43, 14], [24, 5], [5, 14], [2, 9]], { rond: 0.6, bas: 0.5 }).polygone(ROUGE, [[24, -4], [46, 9], [44.6, 12], [3.4, 12], [2, 9]], { rond: 0.7, bas: 0.5 }); t.motif(ROUGE, (x, y, n) => (y + 40) % 4 === 3 ? { t: n - 1 } : (x + 60 + ((y + 40 >> 2) & 1) * 3) % 6 === 0 ? { t: n - 1 } : undefined); planche(t, BOIS, 3, 11, 42, 3);
    },
    fontaine(t, k = 0) {
      t.ellipse(PIERREC, 24, 47, 23, 7).ellipse(EAU, 24, 47.2, 19.4, 4.8, { ombre: false, min: 1 }).trait(ECUME, 4, [10, 47, 15, 49], [31, 50, 38, 48], [12, 45, 16, 44]);
      planche(t, PIERREC, 20.6, 30, 7, 18, { rond: 0.9 }); t.ellipse(PIERREC, 24, 47.4, 5.4, 2);
      t.polygone(PIERRE, [[1.4, 48], [11, 52.6], [24, 54], [37, 52.6], [46.6, 48], [44, 58], [36, 60.8], [24, 61], [12, 60.8], [4, 58]], { rond: 0.95, bas: 0.3, ombre: false }).plis(1, [4, 52, 14, 55], [14, 55, 26, 56]); pierres(t, PIERRE, 47, 7);
      t.ellipse(PIERREC, 24, 28.6, 12.4, 4.4).ellipse(EAU, 24, 28, 9.4, 2.6, { ombre: false, min: 1 }); planche(t, PIERREC, 22, 18, 4.4, 10, { rond: 0.9 }); t.ellipse(PIERREC, 24, 17, 3.6, 3.2).ellipse(PIERREC, 24, 12.6, 2.2, 2.2);
      const jet = l => t.membre(ECUME, l, { min: 3, ombre: false }); jet([[23, 10, 0.7], [18, 6, 0.8], [13.6, 11, 0.7], [12.4, 26, 0.6]]); jet([[25, 10, 0.7], [30, 6, 0.8], [34.4, 11, 0.7], [35.6, 26, 0.6]]);
      for (let i = 0; i < 3; i++) { const y = 31 + (i * 5 + k * 1.7), d = (y - 31) * 0.13; t.trait(ECUME, 4, [13 - d, y, 12.7 - d, y + 2.4], [35 + d, y, 35.3 + d, y + 2.4]); }
      t.trait(ECUME, 4, [23, 7 - k, 23, 3 - k], [25, 8 - k, 25, 4 - k]).points(ECUME, 4, [9 - (k & 1), 44, 4 + (k & 1), 2], [35, 44, 4 + (k & 1), 2]);
    },
    cloche(t) {
      planche(t, BOIS, 5, 8, 5, 53); planche(t, BOIS, 38, 8, 5, 53); veines(t, [7, 16, 7, 34], [41, 20, 41, 44]); t.membre(BOIS, [[9.6, 22, 1.7], [16, 12, 1.7]]).membre(BOIS, [[38.4, 22, 1.7], [32, 12, 1.7]]);
      planche(t, BOISF, 1.6, 6, 45, 6); t.points(FER, 3, [6, 8, 2, 2], [40, 8, 2, 2]); t.membre(FERF, [[24, 11, 2], [24, 15, 2]]);
      t.membre(LIN, [[24.4, 42, 0.8], [25, 52, 0.8]]).ellipse(ROUGE, 25, 53, 1.6, 2.4); t.ellipse(FERF, 24, 40, 2.6, 3);
      t.polygone(BRONZE, [[21, 14], [27, 14], [31.4, 18], [33, 28], [37.6, 36], [37.6, 39], [24, 40.4], [10.4, 39], [10.4, 36], [15, 28], [16.6, 18]], { rond: 0.95, bas: 0.25 }).plis(1, [18, 18, 17, 28], [17, 28, 14, 35]).plis(-1, [12, 36, 36, 36], [17, 21, 31, 21], [16, 27, 32, 27]);
      t.ellipse(MOUSSE, 7, 60.4, 4, 1.5).ellipse(MOUSSE, 41, 60.4, 4, 1.5, { d: 1 });
    },
    boite(t) {
      planche(t, BOIS, 21.4, 36, 5, 25); veines(t, [24, 42, 24, 58]); t.ellipse(MOUSSE, 20, 60.4, 3.6, 1.5).ellipse(MOUSSE, 28, 60, 3, 1.8, { d: 1 }).points(LUEUR, 4, [18, 58, 2, 2]).points(BLANC, 4, [29, 58, 2, 2]);
      t.polygone(ROUGE, [[7, 24], [8.6, 17.4], [14, 14], [34, 14], [39.6, 17.4], [41, 24], [41, 38], [7, 38]], { rond: 0.6, bas: 0.7 }).plis(1, [13, 15, 35, 15]).plis(-1, [8, 25, 40, 25], [8, 36, 40, 36]);
      t.points(NUIT, 1, [12, 20, 15, 2]).polygone(PAPIER, [[14, 15], [25, 13.6], [26, 21], [14, 21]], { min: 2, max: 3 }).points(POMME, 2, [22, 16, 2, 2]).points(OR, 3, [22, 28, 4, 5]).points(OR, 1, [25, 28, 1, 5]).points(NUIT, 0, [23, 30, 2, 2]);
      t.membre(FERF, [[43, 31, 1], [43, 14, 1]]).polygone(OR, [[42.6, 10], [51, 12], [50, 17], [42.6, 18]], { min: 1 });
    },
    statue(t) {
      planche(t, PIERRE, 5, 53, 38, 8, { bas: 0.8 }); planche(t, PIERREC, 8, 48, 32, 5, { bas: 0.8 }); t.points(PIERREF, 1, [16, 56, 16, 2]);
      const S = PIERREC, D = { d: -1 };
      t.polygone(S, [[15, 24], [33, 24], [37, 40], [38, 49], [11, 49], [12, 38]], D);
      t.membre(S, [[20, 36, 3.6], [19, 47, 3.2]]).membre(S, [[28, 36, 3.6], [29, 47, 3.2]], D).polygone(S, [[17, 20], [31, 20], [31.6, 28], [30, 34], [32, 40], [16, 40], [18, 34], [16.4, 28]]).plis(-1, [18, 33, 30, 33], [24, 21, 24, 31], [21, 35, 20, 39], [27, 35, 28, 39]);
      t.membre(S, [[31.6, 22, 3.2], [36, 28, 2.6], [31, 33, 2.4]], D); t.ellipse(S, 24, 12, 6.4, 6.8).plis(-1, [20, 12, 22, 12], [25, 12, 27, 12], [22, 16, 25, 16]).plis(-1, [23, 12, 23, 14]).membre(S, [[17.4, 8.6, 1.6], [24, 6, 2], [30.6, 8.6, 1.6]]).membre(S, [[24, 5, 1.7], [28, 0, 1.4], [31, 4, 0.6]]);
      t.membre(S, [[16.4, 22, 3.2], [11, 20, 2.6], [9.4, 12, 2.4]]).polygone(S, [[7.4, 8], [7.6, -7], [9.4, -12], [11.2, -7], [11.4, 8]], { min: 1 }).membre(S, [[4.6, 9, 1.2], [14, 9, 1.2]]).membre(S, [[9.4, 9, 1.1], [9.4, 15, 1.1]]);
      t.ellipse(MOUSSE, 10, 52.6, 3.6, 1.8).ellipse(MOUSSE, 36, 48.6, 3, 1.6).ellipse(MOUSSE, 33, 22, 2.4, 1.2);
    },
    tonneau(t) {
      t.polygone(BOIS, [[10, 27], [38, 27], [41.4, 35], [42.4, 43], [41.4, 52], [38, 60], [24, 61], [10, 60], [6.6, 52], [5.6, 43], [6.6, 35]], { rond: 0.95, bas: 0.25 }); veines(t, [14, 30, 11, 43], [11, 43, 14, 59], [20, 30, 18.6, 58], [29, 30, 30, 58], [35, 30, 37.6, 43], [37.6, 43, 35, 58]);
      [[31, 8.6, 39.4, 3], [51.6, 6.8, 41.2, 3.4]].forEach(([y, a, b, h]) => t.polygone(FER, [[a, y], [24, y + 2.4], [b, y], [b + 0.4, y + h], [24, y + h + 2.4], [a - 0.4, y + h]], { rond: 0.95, bas: 0.5 })); t.points(FER, 4, [13, 34], [34, 34], [12, 54], [35, 54]);
      t.ellipse(BOISC, 24, 27, 14.4, 4.6).ellipse(BOIS, 24, 27.2, 12, 3.2, { ombre: false }).plis(-1, [18, 25, 18, 29], [24, 24, 24, 30], [30, 25, 30, 29]); t.ellipse(BOISF, 24, 44, 2.6, 2.6).ellipse(NUIT, 24, 44, 1.4, 1.4, { ombre: false });
    },
    coffre(t) { caisse(t, BOIS, FER, OR, 24, 61, 19, false); },
    epouvantail(t) {
      planche(t, BOISF, 22, 30, 4, 31); t.membre(BOISF, [[4, 24.6, 1.4], [44, 23, 1.4]]); [[-1, 1], [48, -1]].forEach(([x, k]) => { for (let i = -2; i < 3; i++) t.membre(PAILLE, [[x + k * 6, 24, 1], [x - k, 24 + i * 2.6, 0.5]]); });
      const T = M("#a8483a"); t.membre(T, [[18, 23, 4.4], [8, 24.6, 3.6]]).membre(T, [[30, 23, 4.4], [40, 23.6, 3.6]], { d: -1 }).polygone(T, [[15, 19.6], [33, 19.6], [32, 32], [35.6, 45], [30, 43.6], [27, 47], [22, 44], [18, 47], [13, 44], [16, 32]]).plis(-1, [20, 32, 18, 44], [28, 32, 30, 43], [24, 22, 24, 30]);
      for (const x of [15, 21, 26, 32]) t.membre(PAILLE, [[x, 43, 1.2], [x - 1, 49, 0.5]]); t.membre(PAILLE, [[16, 33, 1.1], [24, 34, 1.1], [32, 33, 1.1]]).points(M("#5a78a8"), 2, [27, 25, 5, 5]).points(LIN, 4, [26, 24], [32, 24], [26, 30], [32, 30]);
      t.ellipse(PAILLE, 24, 10, 8.4, 8.6).motif(PAILLE, (x, y, n) => y < 19 && (x * 3 + y * 2) % 9 === 0 ? { t: n - 1 } : undefined).points(NUIT, 0, [19, 9, 3, 3], [26, 9, 3, 3]).points(ORANGE, 2, [23, 12, 2, 2]).trait(NUIT, 0, [19, 14.6, 22, 16], [22, 16, 27, 16], [27, 16, 29, 14.6]).points(NUIT, 0, [21, 15, 1, 3], [25, 15, 1, 3]).membre(ROUGE, [[18, 19, 1.6], [24, 20.4, 1.8], [30.6, 19, 1.6]]);
      t.polygone(BOISF, [[9, 5.6], [15, 2], [33, 1.6], [40, 5], [33, 7.4], [15, 7.6]], { bas: 0.7 }).membre(BOISF, [[24, 2, 6.6], [26, -5, 4], [31, -9, 1.6], [34, -8, 0.6]], B1).points(ROUGE, 2, [17, 1, 15, 2]).points(ROUGE, 1, [25, 1, 7, 2]);
    },
    feu(t, k = 0) {
      [[5, 55.6], [12, 57.6], [36, 57.6], [43, 55.6], [24, 58.4], [18, 58.2], [30, 58.4]].forEach(([x, y], i) => t.ellipse(i % 2 ? PIERRE : PIERREC, x, y, 4.4, 3.4));
      t.membre(BOISF, [[9, 57, 2.6], [32, 48, 2.4]]).membre(BOIS, [[39, 57, 2.7], [15, 48, 2.4]]).ellipse(BOISC, 40.4, 57.4, 2.2, 2.6).ellipse(BRAISE, 24, 53, 8, 3, { min: 2 });
      const v = [0, 2.2, -1.8][k], w = [0, -1.4, 1.6][k];
      const f = (m, l) => l.forEach(q => t.membre(m, q, { min: 2, ombre: false }));
      f(BRAISE, [[[24, 47, 9.6], [22, 36, 7], [25 + v * 0.5, 26, 3.4], [23 + v, 18 - w, 0.6]], [[17, 47, 5.4], [13.6, 38, 3], [15 + w, 30 + v, 0.6]], [[31, 47, 5.6], [35, 37, 3], [33.4 + w, 28 - v, 0.6]]]);
      f(FEU, [[[24, 48, 7.4], [23, 39, 5], [25.4 + v * 0.5, 30, 2], [24.4 + v, 25 + w, 0.5]], [[18, 48, 3.6], [16, 40, 1.6], [16.6, 36, 0.5]], [[30, 48, 3.8], [32.6, 40, 1.6], [32, 35, 0.5]]]);
      f(LUEUR, [[[24, 49, 4.8], [23.4, 42, 2.8], [24.8 + v * 0.6, 36 + w, 0.6]]]); t.ellipse(BLANC, 24, 50, 2.4, 2.4, { ton: 4, ombre: false }).points(FEU, 4, [15 + v, 24 - 2 * k], [31 - v, 20 - 2 * k], [28 + w, 13 - 2 * k], [20 - w, 10 - 2 * k]);
    },
    etal(t) {
      planche(t, BOIS, 3, 8, 3.6, 53); planche(t, BOIS, 41.4, 8, 3.6, 53); planche(t, NUIT, 6.6, 17, 34.8, 20, { ton: 1 });
      planche(t, BOISC, 0, 41, 48, 5); planche(t, BOIS, 2, 46, 44, 13); veines(t, [3, 50, 45, 50], [3, 55, 45, 55], [16, 46, 16, 58], [32, 46, 32, 58]);
      [[1, POMME], [17, ORANGE], [33, CHOU]].forEach(([x, m]) => { const g = m === CHOU ? [[4, 34], [10, 34]] : [[3, 35], [7, 35], [11, 35], [5, 32], [9, 32]]; g.forEach(([a, y]) => t.ellipse(m, x + a, y, m === CHOU ? 3.8 : 2.5, m === CHOU ? 3.6 : 2.5)); if (m === CHOU) t.plis(-1, [x + 3, 32, x + 5, 36], [x + 9, 32, x + 11, 36]); else g.forEach(([a, y]) => t.points(BLANC, 4, [x + a - 1, y - 1])); planche(t, BOISC, x - 0.4, 36.6, 14.8, 5.4); veines(t, [x, 39, x + 14, 39]); });
      const R = M("#c04a40"); for (let i = 0; i < 6; i++) { const x = -1.6 + i * 8.6; t.polygone(i % 2 ? LIN : R, [[4 + i * 6.8, -3], [10.8 + i * 6.8, -3], [x + 8.6, 11], [x + 8.6, 14], [x + 4.3, 17.4], [x, 14], [x, 11]], { rond: 0.35, bas: 0.5 }); } t.plis(-1, [-1, 11, 49, 11]); planche(t, BOISF, 3, -5, 42, 3);
    },
    pierre(t) {
      t.polygone(PIERREF, [[9, 60], [7.6, 40], [9.6, 18], [15, 4], [23, -3], [32, 1], [38, 14], [40.4, 38], [39.4, 60], [24, 61]], { rond: 0.9, bas: 0.4 }).plis(-1, [31, 3, 34, 20], [34, 20, 32, 34], [12, 44, 16, 50], [16, 50, 14, 58], [36, 44, 33, 54]).plis(1, [15, 6, 12, 20], [22, -1, 17, 4]);
      const g = l => { t.trait(RUNE, 2, ...l.map(([a, b, c, d]) => [a + 1, b, c + 1, d])); t.trait(RUNE, 4, ...l); };
      g([[23, 6, 23, 14], [23, 6, 27, 9], [23, 10, 27, 13]]); g([[17, 20, 17, 28], [17, 20, 21, 24], [21, 24, 17, 28]]); g([[28, 19, 28, 27], [25, 21, 28, 19], [28, 27, 31, 25]]); g([[22, 33, 22, 42], [18, 36, 26, 36], [18, 39, 26, 39]]); g([[16, 47, 20, 53], [20, 47, 16, 53]]); g([[28, 46, 28, 54], [28, 46, 32, 50], [32, 50, 28, 51]]);
      t.ellipse(MOUSSE, 12, 59, 5, 2.6).ellipse(MOUSSE, 36, 59.4, 4.6, 2.2).ellipse(MOUSSE, 34, 14, 2, 3).points(RUNE, 4, [3, 26], [45, 12], [1, 44], [46, 34]);
    },
    /* Le mobilier de la place : miroir du vestiaire, stèle du Grimoire, table des cartes. */
    miroir(t) {
      t.membre(BOISF, [[14, 52, 2], [8, 60, 2.2]]).membre(BOISF, [[34, 52, 2], [40, 60, 2.2]]).membre(BOISF, [[13, 55, 1.4], [35, 55, 1.4]]);
      t.ellipse(OR, 24, 24, 16.4, 30).ellipse(BOISF, 24, 24, 13.6, 27, { ombre: false }); const G = M("#8fb4d8", { metal: 1, ombre: "#3a3a90" }); t.ellipse(G, 24, 24, 12.4, 25.6, { ombre: false, min: 1, max: 3 });
      for (let i = 0; i < 4; i++) t.trait(G, 4, [14 + i, 26 - i, 24 + i, 6 + i * 0.4]); t.trait(G, 4, [22, 40, 32, 22], [24, 41, 33, 25]);
      t.ellipse(OR, 24, -6, 4.6, 3.6).ellipse(M("#a070e0", { vif: 1, metal: 1 }), 24, -6, 2.4, 2.4).membre(OR, [[18, -3, 1.6], [13, -5, 1.4], [11, -2, 0.7]]).membre(OR, [[30, -3, 1.6], [35, -5, 1.4], [37, -2, 0.7]]).ellipse(OR, 7.6, 24, 1.8, 3).ellipse(OR, 40.4, 24, 1.8, 3).points(BLANC, 4, [4, 8], [44, 14], [3, 40], [43, 46]);
    },
    stele(t) {
      planche(t, PIERREF, 3, 54, 42, 7, { bas: 0.8 }); planche(t, PIERRE, 7, 49, 34, 6, { bas: 0.8 });
      t.polygone(PIERREF, [[10, 50], [10, 14], [13, 5], [19, -1], [24, -2.4], [29, -1], [35, 5], [38, 14], [38, 50]], { rond: 0.75, bas: 0.4 }).polygone(PIERRE, [[13, 48], [13, 15], [16, 7.6], [20.4, 3], [24, 2], [27.6, 3], [32, 7.6], [35, 15], [35, 48]], { rond: 0.4, bas: 0.5, max: 3 });
      t.polygone(OR, [[17, 9], [24, 11.4], [31, 9], [31, 18], [24, 20.6], [17, 18]], { min: 2 }).plis(-2, [24, 11, 24, 20]).plis(-1, [19, 12, 22, 13], [19, 15, 22, 16], [26, 13, 29, 12], [26, 16, 29, 15]);
      [[25, 16, 3], [29, 17, 0], [33, 14, 2], [37, 17, 0], [41, 10, 2]].forEach(([y, l, d]) => t.points(OR, 3, [16 + d / 2, y, l, 1]).points(OR, 0, [16 + d / 2, y + 1, l, 1])); t.ellipse(MOUSSE, 9, 54, 4, 2).ellipse(MOUSSE, 38, 53.6, 3.4, 1.8);
    },
    table(t) {
      [[5, 57], [38.6, 57]].forEach(([x, y]) => planche(t, BOISF, x, 38, 4.6, y - 38 + 4, { rond: 0.8 })); planche(t, BOISF, 8, 48, 32, 3);
      t.polygone(BOIS, [[6, 26], [42, 26], [48, 38], [0, 38]], { rond: 0.3, bas: 0.5 }); planche(t, BOIS, 0, 38, 48, 4.6); veines(t, [2, 41, 46, 41]);
      t.polygone(PAPIER, [[9, 25], [38, 24], [42, 35.6], [6, 36.6]], { rond: 0.4, bas: 0.3, min: 2 }).membre(PAPIER, [[9, 24.6, 1.7], [38, 23.6, 1.7]], B1);
      t.ellipse(CHOU, 15, 31, 4, 2, { ombre: false }).ellipse(MOUSSE, 27, 28.6, 4, 1.6, { ombre: false }).ellipse(EAU, 33, 33, 4, 1.4, { ombre: false }).trait(POMME, 2, [14, 32, 20, 30], [22, 30, 27, 32], [29, 32, 34, 29]).points(POMME, 3, [35, 27, 2, 2], [38, 27, 2, 2], [36, 28, 3, 2]);
      t.membre(OR, [[43, 36, 2.4], [43, 34, 1.2]]).membre(BLANC, [[43, 33, 1.4], [43, 27, 1.4]]).ellipse(FEU, 43, 22.6, 1.6, 3, { min: 3 }).points(LUEUR, 4, [42, 23, 1, 2]); t.ellipse(NUIT, 4, 34, 2.6, 2.6).membre(BLANC, [[4, 33, 0.9], [7, 26, 1.5], [10, 20, 0.6]]);
    },
  };

  /* Un coffre de face : c, son milieu ; b, le sol ; r, sa demi-largeur. */
  function caisse(t, bois, fer, serrure, c, b, r, ouvert) {
    const k = r / 19, X = v => c + v * k, Y = v => b - v * k, q = l => l.map(([x, y]) => [X(x), Y(y)]), bande = (x, y0, y1) => { t.polygone(fer, q([[x - 2.2, y0], [x + 2.2, y0], [x + 2.2, y1], [x - 2.2, y1]]), { rond: 0.8, bas: 0.3 }); for (const y of [y0 - 3, (y0 + y1) / 2, y1 + 4]) t.points(fer, 4, [X(x) - 1, Y(y)]); };
    if (ouvert) {
      t.polygone(bois, q([[-19, 22], [-18, 34], [-13, 40], [13, 40], [18, 34], [19, 22]]), { rond: 0.5, bas: 0.5, d: -1 }); bande(-11, 38, 23); bande(11, 38, 23);
      t.polygone(NUIT, q([[-17, 18], [17, 18], [16, 27], [-16, 27]]), { ton: 1 });
      const pieces = [[-12, 21], [-6, 23], [0, 24], [6, 23], [12, 21], [-9, 19], [-3, 20], [3, 20.6], [9, 19]]; pieces.forEach(([x, y]) => t.ellipse(LUEUR, X(x), Y(y), 4 * k, 3 * k, { min: 2 })); t.ellipse(POTION, X(-7), Y(26), 2.4 * k, 2.4 * k).ellipse(RUNE, X(8), Y(26), 2.4 * k, 2.6 * k).points(BLANC, 4, [X(0), Y(26)], [X(-12), Y(23)], [X(-8), Y(27)]);
    } else t.polygone(bois, q([[-19, 17], [-19, 24], [-17, 30], [-12, 33], [12, 33], [17, 30], [19, 24], [19, 17]]), { rond: 0.5, bas: 0.8 });
    t.polygone(bois, q([[-19, 19], [19, 19], [18, 0], [-18, 0]]), { rond: 0.55, bas: 0.4 });
    veines(t, [X(-17), Y(12), X(17), Y(12)], [X(-17), Y(6), X(17), Y(6)], ...(ouvert ? [] : [[X(-17), Y(26), X(17), Y(26)]]));
    if (!ouvert) { bande(-11, 32.6, 19); bande(11, 32.6, 19); }
    bande(-11, 18, 0); bande(11, 18, 0);
    t.polygone(fer, q([[-19.6, 19.4], [19.6, 19.4], [19.6, 16], [-19.6, 16]]), { rond: 0.6, bas: 0.8 }).polygone(fer, q([[-19, 3], [19, 3], [18.6, 0], [-18.6, 0]]), { rond: 0.6, bas: 0.8 });
    t.polygone(serrure, q([[-5, 21], [5, 21], [5, 12], [0, 9], [-5, 12]]), { rond: 0.7, bas: 0.6 }).ellipse(NUIT, X(0), Y(16.6), 1.5 * k, 1.5 * k, { ombre: false }).polygone(NUIT, q([[-0.8, 16], [0.8, 16], [1.2, 12.4], [-1.2, 12.4]]), { ton: 0, ombre: false });
  }
  /* Objets animés : le nombre de dessins qui se suivent. */
  const ANIMES = { feu: 3, fontaine: 3 };
  const image = t => new Heros.Image(t.w, t.h, t.couleurs());
  function dessiner(type, k = 0) { const t = new Pixels.Toile(64, 80, { ox: 8, oy: 15, axe: 24 }); (OBJETS[type] || OBJETS.panneau)(t, k); return image(t); }
  /* Coffres de la boutique : le petit, en bois et fer (60 × 48) ; le gros, violet et or (75 × 60), avec une gemme. */
  function coffre(gros, ouvert) {
    const t = gros ? new Pixels.Toile(75, 60) : new Pixels.Toile(60, 48), k = gros ? 1.25 : 1, s = ouvert ? 21 : 23;
    if (gros) { caisse(t, M("#5b3a8c"), OR, OR, 37.5, 57, s * k, ouvert); [-1, 1].forEach(q => t.ellipse(RUNE, 37.5 + q * 0.31 * s * k, 57 - s * k * 0.36, 2.2, 2.6)); }
    else caisse(t, BOIS, FER, OR, 30, 46, s, ouvert);
    return image(t);
  }
  function potion() {
    const t = new Pixels.Toile(40, 48);
    t.polygone(VERRE, [[16, 10], [24, 10], [24, 20], [16, 20]], { rond: 0.9 }).ellipse(VERRE, 20, 31, 14, 13.4).ellipse(POTION, 20, 32, 11.8, 11, { ombre: false });
    t.motif(POTION, (x, y, n) => y < 11 ? { m: VERRE, t: Math.min(4, n + 1) } : undefined).ellipse(POTION, 20, 26.4, 10, 2.4, { min: 3, ombre: false });
    t.membre(VERRE, [[15, 11, 1.8], [25, 11, 1.8]]).polygone(LIEGE, [[16.4, 3], [23.6, 3], [23, 10], [17, 10]], { rond: 0.8 }).membre(PAILLE, [[15.6, 18, 1.2], [24.4, 18, 1.2]]);
    t.points(BLANC, 4, [11, 28, 2, 6], [13, 25, 2, 2], [12, 36, 2]).points(POTION, 4, [24, 34, 2, 2], [20, 38], [27, 30], [17, 31]).points(PAPIER, 3, [18, 33, 7, 7]).points(POMME, 2, [19, 34, 2, 3], [22, 34, 2, 3], [20, 35, 3, 3], [21, 38]);
    return image(t);
  }
  return { dessiner, coffre, potion, OBJETS, ANIMES };
})();
