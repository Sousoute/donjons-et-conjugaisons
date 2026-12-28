/* Donjons et Conjugaisons — les huit monstres, dessinés avec le moteur de pixels.js.
 * Toile de 96 × 96, sol en y = 93 ; ils regardent vers la droite (l'arène les retourne face au héros).
 * La couleur vient du lieu (réglable dans l'espace enseignant) : tout le corps en découle.
 *   Monstres.dessiner("loup", "#636e72").peindre(cv, 2) ;  Monstres.dessiner("loup", "#2a2633", true) : simple ombre
 */
"use strict";

const Monstres = (() => {
  const M = Pixels.matiere, { meches, semis } = Heros.outils, B1 = { bord: 1 }, B2 = { bord: 2 };
  const IVOIRE = M("#efe3c8"), BLANC = M("#f8f4ea"), NUIT = M("#1c1428"), GUEULE = M("#7a1c34"), LANGUE = M("#e0607a", { vif: 1 }), JAUNE = M("#ffd83a", { vif: 1, metal: 1, ombre: "#b84a10" }), ROUGE = M("#f0402c", { vif: 1, metal: 1, ombre: "#6a0c20" }), CYAN = M("#4fe6f4", { vif: 1, metal: 1, ombre: "#1c4ab0" }),
    FEU = M("#ff8a24", { vif: 1, ombre: "#a01c10", eclat: "#fff0a0" }), LUEUR = M("#ffe27a", { vif: 1, metal: 1, ombre: "#b86a1a" }), MOUSSE = M("#6a9440"), OR = M("#dcaa3a", { metal: 1 }), PAGE = M("#efe4c6"), ENCRE = M("#4a3040"), RUBAN = M("#c8323c", { vif: 1 });
  const mele = (hex, vers, k) => { const a = parseInt(hex.slice(1), 16), b = parseInt(vers.slice(1), 16), f = d => { const x = (a >> d) & 255, y = (b >> d) & 255; return Math.round(x + (y - x) * k).toString(16).padStart(2, "0"); }; return "#" + f(16) + f(8) + f(0); };
  /* Dent ou griffe : une pointe, de (x, y) vers (a, b). */
  const pointe = (t, m, x, y, r, a, b, o) => t.membre(m, [[x, y, r], [a, b, 0.4]], o);
  /* La même chose des deux côtés de l'axe : q vaut 1 à droite, -1 à gauche. */
  const deux = f => { f(-1); f(1); };

  const MONSTRES = {
    slime(t, K) {
      const { C, Cl, D } = K, bas = 92;
      const goutte = (cx, cy, rx, h) => t.volume(C, 0, 0, 96, 96, (x, y) => {   // un dôme mou, étalé au sol
        if (y > bas) return null; const v = (cy - y) / h, k = v > 0 ? Math.sqrt(Math.max(0, 1 - v * v)) : 1 + Math.sin(Math.min(1, -v * h / (bas - cy)) * Math.PI) * 0.06, u = (x - cx) / (rx * (k || 1e-3)); if (v > 1 || u * u > 1) return null;
        const b = Math.max(-0.9, Math.min(0.75, v > 0 ? -v : (y - cy) / (bas - cy) * 0.7)); return [u * 0.95, b, Math.sqrt(Math.max(0, 1 - u * u * 0.9 - b * b * 0.7))];
      });
      goutte(48, 74, 40, 52); [[10, 86, 5], [87, 86, 5], [20, 89, 5], [77, 89, 5]].forEach(([x, y, r]) => t.ellipse(C, x, y, r, 6.4, { ombre: false }));
      // des lettres avalées flottent dans la gelée (elles se lisent aussi retournées)
      const lettre = (l, x, y) => l.split("/").forEach((r, j) => [...r].forEach((c, i) => c === "#" && t.points(D, 1, [x + i * 2, y + j * 2, 2, 2])));
      lettre(".#./#.#/###/#.#", 20, 74); lettre("###/.#./.#./.#.", 70, 72); lettre("#...#/##.##/#.#.#/#...#", 43, 80);
      t.points(Cl, 4, [36, 28, 9, 2], [30, 31, 8, 3], [25, 36, 5, 5], [22, 43, 4, 6], [22, 52, 2, 3]).points(BLANC, 4, [33, 32, 4, 2], [26, 38, 2, 3]);
      [[66, 40, 3], [73, 52, 2.2], [60, 33, 1.6], [16, 64, 2.4], [80, 66, 2.6]].forEach(([x, y, r]) => { t.ellipse(Cl, x, y, r, r, { ombre: false, min: 3 }).ellipse(C, x + 0.6, y + 0.6, r - 1, r - 1, { ombre: false, min: 2, max: 2 }); });
      deux(q => { const x = 49 + q * 13; t.ellipse(BLANC, x, 54, 7.4, 8.4, { min: 3 }).ellipse(NUIT, x + 1.6, 55.4, 4, 5.2, { ombre: false }).points(BLANC, 4, [x, 51, 3, 3], [x + 3, 58, 1, 2]); });
      t.membre(D, [[31, 45, 1.4], [42, 47.6, 1.4]], { ombre: false, max: 1 }).membre(D, [[56, 47.6, 1.4], [68, 45, 1.4]], { ombre: false, max: 1 });
      t.polygone(NUIT, [[36, 65], [62, 65], [58, 74], [49, 77], [40, 74]], { ombre: false }).ellipse(LANGUE, 49, 74, 6, 2.8, { ombre: false }); pointe(t, BLANC, 40, 66, 1.8, 41, 70.6, { min: 3 }); pointe(t, BLANC, 58, 66, 1.8, 57, 70.6, { min: 3 });
    },
    chauvesouris(t, K) {
      const { C, Cl, D, P } = K, X = (q, x) => 48 + q * x;
      deux(q => {
        const p = l => l.map(([x, y]) => [X(q, x), y]);
        t.polygone(P, p([[8, 46], [16, 30], [27, 14], [38, 16], [46, 28], [46.5, 46], [41, 41], [36, 44], [33.6, 58], [28, 51], [22, 54], [18, 66], [12, 60]]), { rond: 0.7, bas: 0.5, d: q < 0 ? 0 : -1 });
        t.plis(-1, [X(q, 27), 16, X(q, 34), 55], [X(q, 27), 16, X(q, 18), 63], [X(q, 27), 16, X(q, 46), 42]).plis(1, [X(q, 25), 18, X(q, 31), 52], [X(q, 29), 17, X(q, 44), 40]);
        t.membre(D, [[X(q, 10), 44, 3.4], [X(q, 18), 28, 2.4], [X(q, 27), 13, 1.8]]).membre(D, [[X(q, 27), 13, 1.8], [X(q, 38), 15, 1.4], [X(q, 46), 27, 1.1], [X(q, 46.6), 46, 0.5]]).membre(D, [[X(q, 27), 14, 1.4], [X(q, 33), 36, 1.1], [X(q, 33.6), 58, 0.4]]).membre(D, [[X(q, 27), 14, 1.4], [X(q, 20), 42, 1.1], [X(q, 18), 66, 0.4]]);
        pointe(t, IVOIRE, X(q, 27), 13, 1.6, X(q, 24), 5);
        t.membre(D, [[X(q, 6), 72, 2.6], [X(q, 7), 80, 1.8]]); [-3, 0, 3].forEach(k => pointe(t, IVOIRE, X(q, 7) + k * 0.6, 80, 1.1, X(q, 7) + k, 85));
        meches(t, C, [[[X(q, 7), 34, 6], [X(q, 13), 18, 3.6], [X(q, 14), 6, 0.6]]]); meches(t, LANGUE, [[[X(q, 8), 30, 3], [X(q, 12), 19, 1.8], [X(q, 13), 11, 0.4]]], { max: 2, ombre: false });
      });
      t.ellipse(C, 48, 60, 14.6, 16); [[40, 58], [48, 60], [56, 58], [44, 66], [52, 66], [48, 72]].forEach(([x, y]) => t.membre(Cl, [[x, y, 4], [x, y + 7, 0.6]], B2));
      t.ellipse(C, 48, 41, 16, 13.4); meches(t, C, [[[48, 30, 4], [46, 24, 0.6]], [[43, 31, 3.6], [39, 26, 0.5]], [[53, 31, 3.6], [56, 25, 0.5]], [[34, 44, 4], [29, 50, 0.6]], [[62, 44, 4], [67, 50, 0.6]]]);
      deux(q => { t.polygone(JAUNE, [[X(q, 2.6), 41], [X(q, 13), 35], [X(q, 12.4), 43], [X(q, 7), 45.6]], { min: 2 }).ellipse(NUIT, X(q, 7) + 1, 41, 1.5, 3, { ombre: false }).points(BLANC, 4, [X(q, 7) - 1, 38, 2, 2]).membre(D, [[X(q, 2), 39, 1.4], [X(q, 14), 32.6, 1.4]], { max: 1 }); });
      t.polygone(D, [[45, 44], [51, 44], [50, 48], [46, 48]]).points(NUIT, 0, [46, 46], [49, 46]).polygone(GUEULE, [[39, 49.6], [57, 49.6], [54, 55.6], [48, 57], [42, 55.6]], { ombre: false, max: 2 }); pointe(t, BLANC, 42.6, 50, 1.8, 43, 57, { min: 3 }); pointe(t, BLANC, 53.4, 50, 1.8, 53, 57, { min: 3 });
    },
    golem(t, K) {
      const { C, Cl, D } = K, roc = (m, cx, cy, rx, ry, g = 0, o) => t.polygone(m, [[-0.62, -0.94], [0.3, -1], [0.86, -0.66], [1, 0.16], [0.74, 0.86], [-0.2, 1], [-0.84, 0.76], [-1, -0.2]].map(([a, b], i) => [cx + a * rx * (1 - ((i * 7 + g * 3) % 5) * 0.03), cy + b * ry * (1 - ((i * 5 + g * 2) % 4) * 0.035)]), Object.assign({ rond: 0.75, bas: 0.7 }, o));
      const arete = (x, y, l) => t.plis(1, [x, y, x + l, y - 1]);
      roc(D, 34, 82, 12, 11.4, 1); roc(D, 63, 82, 12, 11.4, 2, { d: -1 }); roc(C, 32, 88, 13, 5.4, 3); roc(C, 65, 88, 13, 5.4, 1, { d: -1 });
      roc(D, 81, 50, 9.6, 12, 2, { d: -1 }); roc(C, 82, 71, 12.6, 14, 4, { d: -1 });
      t.polygone(C, [[20, 30], [34, 22], [62, 22], [77, 30], [78, 46], [68, 62], [64, 75], [34, 75], [28, 62], [18, 46]], { rond: 0.85, bas: 0.6 });
      roc(D, 48, 72, 17, 7, 2); roc(C, 34, 41, 15, 13, 1); roc(C, 63, 42, 14.6, 13, 3, { d: -1 }); roc(C, 49, 59, 14, 9, 4);
      roc(C, 79, 32, 14, 12.6, 3, { d: -1 }); roc(D, 14, 50, 9.6, 12, 1); roc(C, 17, 31, 15, 13, 2); roc(C, 14, 71, 13, 14.4, 5);
      [[8, 78], [13, 80], [18, 79]].forEach(([x, y]) => t.plis(-2, [x, y, x, y + 5])); [[78, 79], [83, 80], [88, 78]].forEach(([x, y]) => t.plis(-1, [x, y, x, y + 5]));
      roc(C, 50, 17, 15, 13.4, 2); t.polygone(D, [[36, 13], [63, 11.4], [65, 17], [37, 18.4]], { bas: 0.7 }).polygone(NUIT, [[39, 18.4], [63, 17], [62, 23.4], [41, 24.4]], { ombre: false, max: 1 }).polygone(D, [[41, 26], [62, 25], [59, 31], [44, 31.6]], { bas: 0.7 }).plis(-2, [48, 26, 48, 31], [54, 26, 54, 31]);
      deux(q => t.ellipse(CYAN, 52 + q * 6, 20.6, 3, 2, { ombre: false, min: 3 }).points(BLANC, 4, [51 + q * 6, 20, 2]));
      // rune sur la poitrine, fissures, mousse
      const rune = [[49, 38, 49, 54], [49, 38, 56, 43], [56, 43, 49, 47], [49, 45, 42, 49], [42, 49, 42, 42]]; t.trait(CYAN, 1, ...rune.flatMap(([a, b, c, d]) => [[a - 1, b, c - 1, d], [a + 1, b, c + 1, d], [a, b + 1, c, d + 1]])).trait(CYAN, 4, ...rune);
      t.plis(-2, [26, 34, 30, 38], [30, 38, 28, 44], [28, 44, 32, 48], [68, 34, 72, 40], [72, 40, 69, 46], [12, 24, 15, 31], [15, 31, 12, 36], [84, 26, 81, 33], [10, 64, 14, 70], [84, 64, 80, 70], [58, 6, 56, 11]);
      arete(9, 21, 9); arete(28, 31, 9); arete(57, 31, 8); arete(42, 6, 8); arete(8, 60, 8); arete(74, 22, 8); arete(26, 84, 8);
      [[16, 19, 6.4, 2.6], [22, 21, 4, 2], [81, 21.4, 5.6, 2.4], [44, 5.4, 5, 2.2], [66, 72, 4, 2.2], [27, 92, 5, 1.8], [70, 92, 4.6, 1.8]].forEach(([x, y, a, b], i) => t.ellipse(MOUSSE, x, y, a, b, { d: i % 2 ? 0 : 1 })); t.membre(MOUSSE, [[13, 20, 1.6], [11, 27, 0.6]]).membre(MOUSSE, [[84, 22, 1.6], [87, 29, 0.6]]).points(LUEUR, 4, [20, 17, 2, 2]).points(BLANC, 4, [80, 19, 2, 2], [45, 3, 2, 2]);
    },
    spectre(t, K) {
      const { C, Cl, D } = K;
      // le bas du suaire : des lambeaux qui s'effilochent
      meches(t, D, [[[30, 56, 9], [20, 74, 5], [12, 80, 0.8]], [[44, 60, 9], [40, 80, 5], [46, 93, 0.6]], [[64, 58, 8], [72, 74, 5], [70, 86, 0.7]]], { d: -1 });
      t.polygone(C, [[33, 26], [63, 26], [71, 42], [74, 58], [70, 72], [58, 66], [50, 74], [42, 66], [28, 74], [23, 58], [26, 42]], { rond: 0.9, bas: 0.35 });
      meches(t, C, [[[31, 58, 8], [27, 74, 5.4], [31, 88, 0.6]], [[48, 58, 9], [51, 76, 5.6], [59, 91, 0.7]], [[65, 56, 8], [68, 70, 4.6], [80, 80, 0.6]], [[40, 60, 6], [37, 72, 3.4], [36, 82, 0.5]]]);
      t.plis(-1, [38, 46, 32, 72], [47, 50, 50, 78], [58, 46, 64, 70], [66, 50, 70, 66]).plis(1, [34, 44, 28, 66], [43, 48, 44, 70], [55, 50, 58, 74]);
      // manches et mains d'os
      const main = (x, y, q) => [[-4, 7], [-1, 9.4], [2.4, 8.6], [5.4, 5]].forEach(([a, b]) => t.membre(IVOIRE, [[x + q * a * 0.4, y, 1.6], [x + q * a, y + b * 0.55, 1.2], [x + q * (a + 1), y + b, 0.5]], B2));
      main(12, 60, -1); t.membre(C, [[31, 40, 7], [21, 46, 6.6], [12, 55, 6.6]]).plis(-1, [28, 44, 14, 58]); meches(t, C, [[[17, 55, 4.6], [21, 66, 0.6]], [[10, 57, 4], [6, 66, 0.6]]]); t.ellipse(NUIT, 11, 59, 4, 2.4, { ombre: false });
      main(86, 50, 1); t.membre(C, [[64, 40, 7], [74, 42, 6.4], [84, 46, 6.4]], { d: -1 }); meches(t, C, [[[80, 48, 4.6], [77, 60, 0.6]], [[86, 48, 4], [90, 57, 0.6]]], { d: -1 }); t.ellipse(NUIT, 86, 50, 3.6, 2.4, { ombre: false });
      // capuchon
      t.membre(D, [[31, 38, 5], [48, 43, 6], [66, 38, 5]]); t.ellipse(C, 48, 25, 19, 19.6).membre(C, [[42, 11, 8], [32, 7, 4.2], [24, 11, 0.8]], B1).plis(1, [36, 12, 30, 26], [42, 8, 37, 14]).plis(-1, [60, 14, 65, 30]);
      t.ellipse(D, 52, 28, 14, 15, { ombre: false }).ellipse(NUIT, 53, 29, 12, 13.4, { ombre: false, max: 1 });
      const L = K.oeil; [[47, 27], [60, 27]].forEach(([x, y], i) => t.ellipse(L, x, y, i ? 2.8 : 3.4, 4, { ombre: false, min: 2 }).points(BLANC, 4, [x - 1, y - 2, 2, 3])); t.points(L, 1, [44, 32, 2, 4], [61, 32, 1, 3]);
      t.polygone(L, [[49, 35], [58, 35], [56, 40], [51, 40]], { ombre: false, max: 2 }).points(NUIT, 1, [51, 35, 1, 3], [54, 35, 1, 3], [56, 35, 1, 2]);
      t.points(Cl, 4, [8, 26, 2, 2], [14, 16], [84, 20, 2, 2], [90, 34], [82, 88], [14, 88, 2, 2], [90, 70]);
    },
    araignee(t, K) {
      const { C, Cl, D } = K, patte = (l, o) => { t.membre(D, l, o); const [a, b] = l[1]; t.ellipse(C, a, b, l[1][2] + 0.8, l[1][2] + 0.6, o); };
      const O = { d: -1 };
      patte([[62, 56, 3.4], [68, 26, 2.6], [80, 40, 2], [84, 80, 0.7]], O); patte([[66, 56, 3.4], [80, 32, 2.6], [90, 50, 2], [94, 80, 0.7]], O); patte([[54, 54, 3.2], [58, 20, 2.4], [70, 28, 1.6], [73, 52, 0.7]], O);
      t.ellipse(C, 32, 46, 27, 24); t.motif(C, (x, y, n) => { const d = semis(x, y, 7, 3); return d === 0 ? { t: n + 1 } : d === 1 ? { t: n - 1 } : undefined; });
      // dessin sur l'abdomen : des chevrons clairs, comme une plume
      t.polygone(Cl, [[30, 25], [35, 32], [32, 40], [27, 33]], { ombre: false }).polygone(Cl, [[18, 38], [29, 43], [42, 36], [40, 43], [30, 50], [20, 45]], { ombre: false }).polygone(Cl, [[18, 50], [30, 55], [44, 48], [42, 54], [31, 61], [21, 57]], { ombre: false }).plis(-1, [31, 27, 31, 64]);
      meches(t, C, [[[10, 34, 3], [4, 30, 0.5]], [[14, 27, 3], [9, 21, 0.5]], [[22, 23, 3], [19, 16, 0.5]], [[7, 48, 3], [1, 48, 0.5]], [[32, 23, 3], [32, 15, 0.5]]], B2);
      t.membre(D, [[8, 56, 3], [4, 60, 1.4]]).ellipse(C, 62, 58, 14, 12).plis(1, [55, 50, 62, 48]).ellipse(C, 73, 62, 11, 10.4); meches(t, C, [[[66, 48, 2.6], [66, 41, 0.5]], [[72, 53, 2.6], [74, 46, 0.5]], [[59, 48, 2.6], [57, 42, 0.5]]], B2);
      patte([[52, 62, 3.8], [36, 52, 3], [20, 66, 2.2], [11, 92, 0.8]]); patte([[56, 66, 3.8], [46, 58, 3], [37, 74, 2.2], [34, 92.4, 0.8]]); patte([[62, 67, 3.6], [60, 58, 2.8], [57, 78, 2.1], [57, 92.4, 0.8]]); patte([[68, 67, 3.4], [80, 56, 2.8], [86, 74, 2.1], [89, 92.4, 0.8]]);
      [[69, 60, 3.4], [79, 59, 3.2], [73.6, 54, 2.2], [80, 53.6, 1.8], [65, 55, 1.6]].forEach(([x, y, r]) => t.ellipse(ROUGE, x, y, r, r, { min: 2 }).points(BLANC, 4, [x - 1, y - 1, r > 3 ? 2 : 1, r > 3 ? 2 : 1]));
      t.membre(D, [[70, 68, 3.4], [69, 74, 2.8]]).membre(D, [[79, 67, 3.2], [81, 73, 2.6]]); pointe(t, IVOIRE, 69, 75, 2, 73, 83); pointe(t, IVOIRE, 81, 74, 2, 78, 82); t.points(K.venin, 4, [72, 85, 2, 2], [77, 85]).trait(BLANC, 3, [4, 60, 1, 78]);
    },
    loup(t, K) {
      const { C, Cl, D } = K, O = { d: -1 };
      const griffes = (x, y, o) => [0, 3, 5.6].forEach(k => pointe(t, IVOIRE, x + k, y, 1, x + k + 1.6, y + 1.6, o));
      const tremble = l => meches(t, C, l, B1);
      t.membre(C, [[36, 62, 7], [40, 73, 4.6], [35, 82, 3.4], [37, 90, 3], [41, 91, 2.6]], O); t.membre(C, [[64, 60, 7], [69, 74, 4.4], [67, 88, 3.4], [71, 91, 2.8]], O); griffes(41, 91.4, O); griffes(71, 91.4, O);
      tremble([[[24, 54, 6], [14, 58, 7], [6, 68, 6], [2, 80, 0.8]], [[14, 60, 6], [10, 72, 4.4], [11, 82, 0.6]], [[12, 57, 6], [4, 64, 4], [0, 73, 0.6]]]); t.plis(1, [17, 55, 7, 66]).plis(-1, [14, 62, 9, 74]);
      t.membre(C, [[25, 58, 12.6], [42, 56, 11.4], [57, 53, 15]]); meches(t, Cl, [[[34, 64, 3.6], [30, 70, 0.6]], [[40, 64, 3.6], [36, 70, 0.6]], [[46, 64, 3.6], [43, 71, 0.6]], [[52, 64, 3.6], [49, 72, 0.6]]], { max: 3 }); t.plis(-1, [32, 56, 30, 64], [42, 52, 40, 62], [46, 54, 45, 62]);
      t.membre(C, [[23, 61, 10.4], [20, 74, 6], [27, 82, 3.8], [25, 89, 3.4], [30, 91.4, 3]]).plis(-1, [31, 56, 30, 68]).membre(C, [[55, 62, 8.4], [56, 76, 5], [54, 88, 4], [59, 91.4, 3.2]]); griffes(29, 92); griffes(58, 92);
      // crinière hérissée, du dos à la nuque
      tremble([[[27, 50, 5], [17, 44, 0.6]], [[35, 49, 5], [25, 42, 0.6]], [[43, 47, 6], [31, 39, 0.6]], [[50, 43, 7], [37, 33, 0.7]], [[57, 38, 7], [43, 26, 0.7]], [[62, 33, 6], [50, 20, 0.6]]]);
      t.membre(C, [[56, 48, 14], [68, 40, 11]]); tremble([[[52, 46, 6], [44, 40, 0.6]], [[54, 52, 6], [44, 52, 0.6]], [[57, 58, 6], [48, 63, 0.6]]]); meches(t, Cl, [[[62, 54, 6], [58, 68, 0.7]], [[67, 53, 5.6], [66, 68, 0.7]], [[71, 50, 5], [74, 63, 0.6]]], B2);
      // tête : oreilles couchées, gueule ouverte
      tremble([[[67, 30, 5], [62, 18, 3], [58, 7, 0.6]]]); t.ellipse(C, 71, 37, 11.4, 10.6); tremble([[[75, 29, 4.4], [75, 17, 2.8], [73, 6, 0.6]]]); meches(t, D, [[[75, 27, 2.2], [75, 18, 1.4], [74, 11, 0.4]]], { max: 1, ombre: false });
      t.polygone(GUEULE, [[72, 43], [90, 42], [87, 54], [76, 54]], { ombre: false, max: 1 }).membre(LANGUE, [[76, 50, 2.6], [84, 51, 2], [88, 54, 1]], { ombre: false });
      t.membre(C, [[71, 46, 6], [78, 54, 3.6], [87, 56.4, 2.4]]); [[80, 52.6, 82, 47], [84.6, 53.6, 86, 48.6], [88, 54.6, 89.6, 49]].forEach(([x, y, a, b]) => pointe(t, BLANC, x, y, 1.4, a, b, { min: 3 }));
      t.membre(C, [[76, 37, 7], [84, 38.6, 5], [91, 40, 3.4]]).plis(1, [78, 31, 88, 35]).plis(-1, [80, 40, 90, 43]); [[80, 43, 80.6, 49], [84.6, 43.4, 85, 47], [89.6, 43, 90, 50]].forEach(([x, y, a, b]) => pointe(t, BLANC, x, y, 1.6, a, b, { min: 3 }));
      t.ellipse(NUIT, 93, 37.4, 2.4, 2.2).points(BLANC, 4, [92, 36]); meches(t, C, [[[66, 42, 5], [60, 48, 0.6]], [[68, 45, 5], [65, 54, 0.6]]], B1);
      t.polygone(NUIT, [[73, 31], [83, 34.6], [81, 38.6], [74, 37]], { ombre: false, max: 1 }).polygone(JAUNE, [[74.6, 32.4], [82, 35], [80, 37.6], [75.4, 36.4]], { min: 3, ombre: false }).points(NUIT, 0, [78, 34, 1, 3]).membre(C, [[71, 28.6, 2], [83, 33, 1.6]], { d: -1 });
    },
    dragon(t, K) {
      const { C, Cl, D, P, V } = K, O = { d: -1 };
      /* Aile : les doigts partent du poignet ; la membrane est échancrée entre eux. */
      const aile = (ep, po, doigts, o) => {
        const bord = []; doigts.forEach((p, i) => { bord.push(p); const n = doigts[i + 1]; if (n) bord.push([(p[0] + n[0]) / 2 * 0.72 + po[0] * 0.28, (p[1] + n[1]) / 2 * 0.72 + po[1] * 0.28]); });
        t.polygone(P, [ep, po, ...bord], Object.assign({ rond: 0.7, bas: 0.5 }, o)); doigts.forEach(p => { t.plis(1, [po[0] + 1, po[1] + 2, p[0] + 2, p[1]]); t.membre(D, [[po[0], po[1], 1.7], [p[0], p[1], 0.6]], o); });
        t.membre(D, [[ep[0], ep[1], 4], [(ep[0] + po[0]) / 2 - 2, (ep[1] + po[1]) / 2 + 3, 2.8], [po[0], po[1], 2.2]], o); pointe(t, IVOIRE, po[0], po[1], 1.8, po[0] + 2, po[1] - 7, o);
      };
      aile([54, 50], [41, 7], [[53, 11], [57, 25], [55, 40]], O);
      // queue enroulée, piquante
      t.membre(C, [[32, 76, 10], [18, 83, 7.6], [8, 78, 5], [5, 68, 3.4], [9, 61, 2.2]]);
      t.polygone(V, [[8, 64], [2, 60], [11, 46], [18, 59], [12, 61]]).plis(-1, [11, 50, 10, 61]); [[24, 74, 21, 67], [15, 77, 10, 71]].forEach(([x, y, a, b]) => pointe(t, V, x, y, 2.6, a, b));
      t.membre(C, [[60, 64, 8], [70, 76, 5.4], [71, 87, 4.8], [77, 90.6, 3.6]], O); [[76, 91], [80, 90.6], [83, 90]].forEach(([x, y]) => pointe(t, IVOIRE, x, y, 1.6, x + 4, y + 2, O));
      t.ellipse(C, 44, 66, 21, 19); t.membre(C, [[50, 60, 16], [57, 46, 11], [58, 32, 8.6], [64, 22, 8]]);
      // ventre à plaques
      t.polygone(V, [[61, 28], [67, 32], [67, 46], [69, 60], [64, 76], [52, 86], [44, 84], [54, 72], [58, 58], [58, 44]], { rond: 0.6, bas: 0.4, ombre: false }); for (let i = 0; i < 9; i++) { const y = 33 + i * 6; t.plis(-2, [i < 5 ? 57 : 58 - (i - 4) * 3, y - 1, i < 5 ? 70 : 70 - (i - 4) * 3, y + 1]); }
      t.motif(C, (x, y, n) => (y % 4 === 0 && (x + (y >> 2) * 3) % 6 < 3) ? { t: n - 1 } : (y % 4 === 1 && (x + (y - 1 >> 2) * 3) % 6 === 1) ? { t: n + 1 } : undefined);
      [[50, 20, 41, 15], [48, 31, 38, 26], [46, 42, 37, 39]].forEach(([x, y, a, b]) => pointe(t, V, x + 4, y + 2, 3.4, a + 4, b));
      aile([44, 52], [27, 12], [[3, 11], [1, 32], [6, 50], [20, 62]]);
      // pattes : la cuisse, puis l'avant
      t.ellipse(C, 33, 76, 13, 12).membre(C, [[30, 84, 6], [38, 89, 5], [46, 90.6, 3.8]]).plis(1, [25, 69, 34, 65]); [[44, 91.4], [48, 91], [51, 90]].forEach(([x, y]) => pointe(t, IVOIRE, x, y, 1.8, x + 4.6, y + 1.8));
      t.membre(C, [[52, 62, 8.4], [58, 76, 5.8], [56, 87, 5], [62, 90.6, 4]]).plis(1, [48, 58, 53, 70]); [[60, 91.4], [64, 91], [67, 90]].forEach(([x, y]) => pointe(t, IVOIRE, x, y, 1.8, x + 4.6, y + 1.8));
      // tête : cornes, mâchoires, feu au fond de la gorge
      t.membre(IVOIRE, [[66, 13, 3.4], [62, 7, 2.6], [61, 2, 0.6]], O); t.ellipse(C, 68, 19, 11, 10);
      t.polygone(GUEULE, [[69, 24], [91, 24], [87, 37], [73, 36]], { ombre: false, max: 1 }).ellipse(FEU, 79, 30, 6, 3.6, { ombre: false, min: 2 }).ellipse(LUEUR, 80, 30, 3, 1.8, { ombre: false, min: 3 });
      t.membre(C, [[68, 28, 6.6], [76, 36, 4], [87, 37.6, 2.8]]); [[77, 34, 78, 29], [82, 35, 83, 30], [87.6, 35.6, 89, 30]].forEach(([x, y, a, b]) => pointe(t, BLANC, x, y, 1.6, a, b, { min: 3 }));
      t.membre(C, [[72, 17, 7.6], [82, 18.6, 5.8], [90, 20.6, 4]]).membre(C, [[88, 16.6, 2.4], [92, 17, 1.8]]).plis(1, [74, 11, 86, 14]).points(NUIT, 0, [91, 18, 2, 2]); [[76, 24, 77, 30], [81, 24.6, 81.6, 29], [86, 24.6, 87, 31], [91, 23.6, 91.6, 28]].forEach(([x, y, a, b]) => pointe(t, BLANC, x, y, 1.7, a, b, { min: 3 }));
      t.membre(IVOIRE, [[65, 13, 3.8], [56, 9.6, 3], [48, 11, 1.8], [44, 15, 0.6]], B1).plis(-1, [61, 8, 60, 13], [57, 7, 56, 12], [53, 8, 52, 12]); pointe(t, V, 62, 24, 3.4, 53, 25); pointe(t, V, 65, 29, 3, 58, 33); pointe(t, V, 78, 12, 2, 80, 6);
      t.polygone(NUIT, [[70, 12.6], [80, 15], [78, 20], [71, 18]], { ombre: false, max: 1 }).polygone(K.oeilDragon, [[71.4, 14], [79, 16], [77, 19], [72, 17.6]], { min: 3, ombre: false }).points(NUIT, 0, [75, 15, 1, 4]).membre(C, [[68, 10.6, 2], [81, 14, 1.6]], O);
      t.points(FEU, 4, [92, 33, 2, 2], [94, 29], [90, 40]).points(LUEUR, 4, [94, 36], [88, 43]);
    },
    livre(t, K) {
      const { C, D } = K, X = (q, x) => 48 + q * x;
      // feuilles arrachées qui volent autour
      [[[3, 14], [12, 8], [16, 17], [7, 22]], [[80, 5], [90, 9], [87, 18], [77, 14]], [[86, 80], [94, 77], [95, 86], [88, 89]]].forEach(l => t.polygone(PAGE, l, { rond: 0.5 }).plis(-1, [l[0][0] + 3, l[0][1] + 3, l[1][0] - 1, l[1][1] + 3]));
      deux(q => {
        const p = l => l.map(([x, y]) => [X(q, x), y]), O = q > 0 ? { d: -1 } : {};
        t.polygone(C, p([[0, 24], [20, 17], [44, 20], [46, 80], [22, 82], [0, 90]]), Object.assign({ rond: 0.5, bas: 0.5 }, O));
        [[43, 22], [44, 77]].forEach(([x, y]) => t.polygone(OR, p([[x - 7, y - 3], [x + 2, y - 3], [x + 2.6, y + 5], [x - 1, y + 5]]), { min: 2 }));
        for (let i = 0; i < 3; i++) t.polygone(PAGE, p([[0, 22 - i], [18, 14 - i], [40 - i * 1.4, 18 - i], [41 - i * 1.4, 75 - i], [20, 77 - i], [0, 85 - i]]), Object.assign({ rond: 0.55, bas: 0.25, min: 1, ombre: i === 0 }, i < 2 ? { ton: i ? 2 : 1 } : O));
        for (let i = 0; i < 4; i++) t.trait(ENCRE, 3, [X(q, 8), 23 + i * 3 - 2, X(q, 34 - (i % 2) * 6), 20 + i * 3]);
        // yeux furieux, plantés dans la page
        t.ellipse(BLANC, X(q, 19), 42, 10, 9, { min: 3 }).ellipse(K.iris, X(q, 19) + 2, 43, 5.6, 6, { ombre: false, min: 1 }).ellipse(NUIT, X(q, 19) + 2.4, 43, 2.4, 4, { ombre: false }).points(BLANC, 4, [X(q, 19), 39, 2, 3]);
        t.polygone(C, p([[4, 40], [8, 32], [30, 27], [33, 32], [19, 35]]), { bas: 0.7 }).plis(1, [X(q, 10), 33, X(q, 28), 29]);
      });
      t.polygone(D, [[45, 22], [51, 22], [51, 90], [45, 90]], { ombre: false });
      // la gueule : le bas du livre se déchire en dents
      t.polygone(NUIT, [[13, 57], [30, 61], [48, 63], [66, 61], [83, 57], [79, 72], [64, 79], [48, 81], [32, 79], [17, 72]], { max: 1 }).polygone(GUEULE, [[24, 70], [48, 73], [72, 70], [64, 78], [48, 80], [32, 78]], { ombre: false, max: 2 });
      for (let i = 0; i < 7; i++) { const x = 18 + i * 10, y = 58.6 + 3.6 * Math.sin((i + 0.5) / 7 * Math.PI); t.polygone(PAGE, [[x - 4.4, y - 1], [x + 4.4, y - 1], [x + 0.4, y + 8.6]], { min: 2, ombre: false }); if (i && i < 6) t.polygone(PAGE, [[x - 9, 74 + (i > 1 && i < 6 ? 4 : 1)], [x - 1, 74 + (i > 1 && i < 6 ? 4 : 1)], [x - 5, 68]], { min: 2, ombre: false }); }
      t.membre(RUBAN, [[50, 74, 4.4], [54, 84, 4.4], [51, 91, 3.4]], { bord: 1 }).points(NUIT, 1, [50, 92, 3, 2]).plis(-1, [51, 74, 54, 86]);
      t.points(K.magie, 4, [6, 34, 2, 2], [90, 32, 2, 2], [22, 6], [66, 5, 2, 2], [4, 62], [93, 60]);
    },
  };

  function palette(hex) {
    const c = /^#[0-9a-f]{6}$/i.test(hex || "") ? hex : "#6ab04c", n = parseInt(c.slice(1), 16), clarte = ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11);
    return { C: M(c), Cl: M(mele(c, "#fff6dc", clarte < 90 ? 0.34 : 0.5)), D: M(mele(c, "#2a1038", 0.34)), P: M(mele(c, "#5a1840", 0.42)), V: M(mele(c, "#f4dcae", 0.72)),
      // yeux : une couleur qui tranche toujours avec le corps
      oeil: clarte > 200 ? CYAN : M("#d8fff4", { vif: 1, metal: 1, ombre: "#2a7ac0" }), oeilDragon: JAUNE, iris: M(mele(c, "#ff3a2a", 0.55), { vif: 1 }), magie: M(mele(c, "#ffffff", 0.45), { vif: 1 }), venin: M("#a8f04a", { vif: 1 }) };
  }
  /* ombre : le monstre entier dans les tons d'une seule couleur (lieu inconnu, dragon vaincu). */
  function dessiner(type, couleur, ombre) {
    const t = new Pixels.Toile(96, 96); (Object.prototype.hasOwnProperty.call(MONSTRES, type) ? MONSTRES[type] : MONSTRES.slime)(t, palette(couleur));
    let c = t.couleurs();
    if (ombre) { const vu = {}; c = c.map(k => k && (vu[k] || (vu[k] = (() => { const n = parseInt(k.slice(1), 16), l = ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; return l < 0.35 ? mele(couleur, "#0c0812", 0.6 - l * 1.7) : mele(couleur, "#ffffff", (l - 0.35) * 0.3); })()))); }
    return new Heros.Image(96, 96, c);
  }
  return { dessiner, MONSTRES };
})();
