/* Donjons et Conjugaisons — les habitants du village et le Magicien Berbra.
 *
 * Un habitant est un héros habillé autrement : même corps, même visage (heros.js), avec ses vêtements, son couvre-chef et
 * son outil dessinés ici. Les animaux ont leur propre dessin. Même toile que les héros : 64 × 80, axe x = 24, sol y = 61.
 *   Habitants.dessiner("forgeron", 0)   // 0 : au repos ; 4 : inspiration
 */
"use strict";

const Habitants = (() => {
  const M = Pixels.matiere, { meches, lame, etoile } = Heros.outils;
  const CUIR = M("#7a4a2c"), CUIRF = M("#4f3226"), OR = M("#dcaa3a", { metal: 1 }), ACIER = M("#8f9bb0", { metal: 1 }), FERF = M("#5a6274", { metal: 1 }), LIN = M("#e6ddcc"), BLANC = M("#f4ece0"),
    BOIS = M("#7d5233"), JAIS = M("#2b2733"), OEIL = M("#3a1f2e"), FEUILLE = M("#5e9a3c"), ROUGE = M("#c8503f"), ROSE = M("#e0567a", { vif: 1 }), PAIN = M("#cf9148"), MIE = M("#eccb8c"), LUEUR = M("#ffe27a", { vif: 1, metal: 1, ombre: "#b86a1a" }),
    EAU = M("#7fc4e0", { vif: 1, metal: 1 }), GEMME = M("#35d0cf", { vif: 1, metal: 1, ombre: "#1c4a9a" }), TERRE = M("#a8623c");
  const B1 = { bord: 1 };

  /* ================================================================ vêtements */
  const FORMES = {
    /* Robe de travail et grand tablier noué à la taille. */
    tablier(K) {
      return { bras: "tube", manche: K.T, longue: 1, torse(t, dos, s) {
        t.polygone(K.T, [[17.4, 27.4], [31.4, 27.4], [31, 37], [36.6 + s, 54], [35 + s, 58], [24 + s, 59.4], [13.6 + s, 58], [12.6 + s, 53], [17.8, 38]], { rond: 0.82, bas: 0.45 });
        t.plis(-1, [18, 42, 15 + s, 56], [31, 42, 34 + s, 56]).plis(1, [17, 42, 14 + s, 54]);
        t.polygone(K.T2, [[20.4, 30], [28.2, 30], [28.8, 38], [32.4 + s, 53], [30 + s, 55.4], [24 + s, 56], [18 + s, 55.4], [16.4 + s, 53], [19.8, 38]], { rond: 0.6, bas: 0.35 });
        t.plis(-1, [21, 42, 19.6 + s, 54], [27, 42, 29 + s, 54]).plis(1, [22, 32, 22, 36]);
        t.membre(K.T2, [[17.8, 38.6, 1.1], [24, 39.4, 1.1], [31, 38.6, 1.1]], B1).trait(K.T2, 2, [20.6, 30, 18.6, 27.6], [28, 30, 30, 27.6]);
        t.membre(LIN, [[19, 27.8, 1.5], [23.4, 29.6, 1.4], [29, 27.6, 1.5]]);
      } };
    },
    /* Bras nus et tablier de cuir, pour la forge. */
    forge(K) {
      return { bras: "tube", manche: K.S, gant: CUIRF, jambe: K.B, botte: CUIRF, torse(t, dos, s) {
        t.polygone(K.T, [[16.4, 27.6], [32.4, 27.6], [33, 34], [31, 41], [32.6 + s, 46.6], [16 + s, 46.6], [17.8, 41], [15.8, 34]]);
        t.polygone(K.T2, [[19.6, 29], [28.8, 29], [30.4, 37], [32.4 + s, 51], [28 + s, 53], [20 + s, 53], [16.4 + s, 51], [18.4, 37]], { rond: 0.7, bas: 0.4 });
        t.plis(-1, [21, 43, 20 + s, 52], [28, 43, 29 + s, 52]).plis(1, [21, 31, 20, 36], [23, 42, 22 + s, 51]);
        t.membre(CUIR, [[17.6, 39.4, 1.2], [24, 40.2, 1.2], [31.6, 39.4, 1.2]]).points(OR, 3, [23, 39, 3, 2]).trait(CUIR, 2, [19.8, 29, 18, 27], [28.8, 29, 30.6, 27]);
        t.points(ACIER, 4, [20, 30], [28, 30]).points(CUIR, 1, [25, 45, 5]).points(CUIR, 3, [25, 46, 5, 4]).points(CUIR, 1, [25, 50, 5]);
      } };
    },
    /* Chemise, bretelles et ceinture : l'habit simple du village. */
    paysan(K) {
      return { bras: "tube", manche: LIN, jambe: K.B, botte: CUIR, torse(t, dos, s) {
        t.polygone(LIN, [[17, 28], [31.5, 28], [32.2, 34], [30.4, 41], [18, 41], [16.4, 34]]);
        t.polygone(K.T, [[16.8, 28], [21, 27.6], [22, 34], [22.4, 41], [21 + s, 47], [15.6 + s, 46.4], [17.6, 40], [16.2, 34]]).polygone(K.T, [[31.8, 28], [27.4, 27.6], [26.4, 34], [26.4, 41], [28 + s, 47], [33 + s, 46.4], [30.8, 40], [32.4, 34]]);
        t.plis(-1, [18, 42, 17 + s, 46], [30, 42, 31 + s, 46], [24, 31, 24, 38]).plis(1, [18, 30, 18, 36]);
        t.points(CUIR, 2, [18, 40, 13, 2]).points(CUIR, 0, [18, 42, 13]).points(OR, 3, [23, 40, 3, 2]).points(CUIRF, 1, [23, 30], [24, 32]);
      } };
    },
    /* Pourpoint à basques et manches bouffantes du barde. */
    pourpoint(K) {
      const base = Heros.FORMES.tunique(K);
      return Object.assign({}, base, { gant: LIN, torse(t, dos, s) {
        base.torse(t, dos, s); t.motif(K.T, (x, y, n) => y < 41 && (x + 40) % 5 === 1 ? { m: K.T2, t: n } : undefined);
        t.ourlet([K.T], 43, OR, 1); t.membre(LIN, [[17.6, 27.8, 1.8], [21, 29.6, 1.6], [24.6, 30, 1.6], [28, 29.2, 1.6], [31.4, 27.6, 1.8]]).plis(-1, [19, 28, 19, 30], [23, 29, 23, 31], [27, 28, 27, 30]);
      } });
    },
  };
  /* Châle croisé sur la poitrine. */
  const chale = m => t => { t.polygone(m, [[15, 27], [21, 25.6], [24, 28], [29, 25.4], [33.6, 27], [35.4, 33], [31, 37], [25, 42], [18.6, 37], [13.4, 33]], { rond: 0.85, bas: 0.5 }).plis(-1, [17, 29, 24, 39], [31, 29, 25, 37], [21, 28, 25, 34]).plis(1, [16, 29, 21, 37]); t.motif(m, (x, y, n) => (x + y) % 6 === 0 && (x - y + 60) % 4 === 0 ? { t: n + 1 } : undefined); t.ellipse(OR, 23.6, 34, 1.6, 1.6); };

  /* ================================================================ coiffures et couvre-chefs */
  const CHAUVE = { devant(t, h) { t.membre(h, [[30.6, 15.6, 1.4], [30.4, 19, 1.2]], B1); }, dos() {} };
  const COIFFES = {
    crane(t, K) { t.polygone(K.S, [[15.2, 14], [15.4, 9.6], [18, 6], [22.6, 4.4], [27, 5], [30.4, 8], [31.4, 14]], { rond: 0.85, bas: 0.5, min: 1, ombre: false }).points(K.S, 4, [19, 7, 3], [18, 8, 2]); },
    /* Bonnet blanc froncé de la boulangère. */
    charlotte(t) { t.ellipse(BLANC, 25, 5.4, 11.4, 7.6).plis(-1, [18, 1, 17, 8], [23, -1, 22, 8], [28, -1, 29, 8], [33, 2, 34, 8]); t.membre(LIN, [[14.6, 10.4, 1.7], [24, 9.2, 1.9], [35.4, 10.8, 1.8]]).plis(-1, [18, 9, 18, 12], [22, 8, 22, 11], [26, 8, 26, 11], [30, 9, 30, 12]).points(ROUGE, 2, [15, 8, 20]).points(ROUGE, 1, [27, 8, 8]); },
    fichu(t, K) { t.polygone(K.T, [[14.2, 11.4], [16, 5], [21, 1.6], [28, 1.6], [34, 5.6], [36.4, 13], [34.6, 18], [31.4, 15], [25, 9.6], [18, 10]], { rond: 0.8, bas: 0.6 }).plis(-1, [31, 7, 33, 14], [20, 4, 17, 9]).membre(K.T, [[34.6, 16, 2], [38, 20, 1.6], [38.4, 24, 0.6]], B1); t.motif(K.T, (x, y, n) => y < 18 && (x * 3 + y * 5 + 200) % 17 === 0 ? { m: BLANC, t: Math.min(4, n + 1) } : undefined); },
    barde(t, K) { const c = M("#6f4390"); Heros.CHAPEAUX.plume(t, { T: OR }); t.motif(M("#7a6a3c"), (x, y, n) => ({ m: c, t: n })); },
    /* Le chapeau de Berbra : plus haut que celui des mages, cassé, semé d'étoiles d'or. */
    berbra(t, K) {
      const c = K.T; t.polygone(c, [[5, 13.6], [12, 10], [33, 8.6], [43.6, 12.4], [38, 16], [25, 13.8], [11.6, 16]], { rond: 0.8, bas: 0.6 });
      t.membre(c, [[24.5, 9.4, 8.8], [26, 2, 6], [30, -5, 3.8], [37, -7, 2.4], [42, -3, 1]], B1).plis(-1, [26, 2, 22, 7], [29, -3, 32, 1], [34, -8, 36, -5]).plis(1, [20, 0, 17, 6], [26, -5, 23, -1]);
      t.points(OR, 3, [16, 9, 7, 2]).points(OR, 2, [23, 9, 11, 2]).points(OR, 1, [16, 11, 18]).trait(OR, 3, [6, 14, 12, 15.4], [12, 15.4, 25, 13.4], [25, 13.4, 38, 15.4]).trait(OR, 2, [38, 15.4, 43, 12.8]);
      etoile(t, LUEUR, 21, 4, 3.4); t.points(LUEUR, 4, [29, 3], [31, -2], [26, -3], [34, 7]).ellipse(LUEUR, 42.4, -1.4, 1.9, 1.9).ellipse(GEMME, 21.6, 10, 2, 2);
    },
  };

  /* ================================================================ barbes (peintes avant l'outil) */
  const barbeLongue = (t, K) => { const h = K.H; t.membre(h, [[29.6, 20, 1.8], [27.4, 25, 3.2], [23.4, 29, 4.6], [22.6, 36, 3.6], [22, 42, 1.8], [22.6, 45, 0.5]]).membre(h, [[17, 23, 1.6], [18.6, 28, 2.6], [20, 34, 1.4]], B1).membre(h, [[26, 22.4, 1.3], [21, 23, 1.7], [16.4, 23.4, 1.2], [15, 26, 0.5]], B1).plis(-1, [21, 28, 21, 40], [25, 27, 24, 38], [18, 26, 19, 31]).plis(1, [23, 28, 22, 40]).points(K.L, 1, [20, 24, 3]); };

  /* ================================================================ outils : la main est en (11,5 ; 39,5) */
  const OUTILS = {
    rien() {},
    fourche(t) { t.membre(BOIS, [[12.6, 60, 1.2], [10.2, 16, 1.2]]).plis(-1, [12, 50, 13, 50], [11, 30, 12, 30]); t.membre(FERF, [[5, 2, 0.6], [5, 10, 1], [7, 14, 1.2], [10, 15, 1.3], [13.6, 13.6, 1.2], [15, 9.6, 1], [14.6, 1.6, 0.6]]).membre(FERF, [[10, 15, 1.1], [9.8, 1, 0.6]]); },
    cruche(t) { t.membre(TERRE, [[6, 39, 1], [4, 44, 1], [6, 48, 1]]).ellipse(TERRE, 11, 47, 6, 6.4).polygone(TERRE, [[8, 36.6], [14.4, 36.6], [13.6, 42], [8.6, 42]]).points(TERRE, 4, [8, 36, 6]).points(EAU, 3, [9, 37, 4]).plis(1, [7, 45, 7, 48]).motif(TERRE, (x, y, n) => y === 47 && x > 5 ? { m: LIN, t: Math.min(3, n) } : undefined); },
    masse(t) { t.membre(BOIS, [[13.4, 47, 1.3], [9.4, 24, 1.3]]); t.polygone(FERF, [[1.6, 19.4], [15.4, 16.6], [17, 24.6], [3.2, 27.6]], { rond: 0.3, bas: 0.9 }).polygone(ACIER, [[0.4, 19], [4, 18.2], [5.8, 27.8], [2, 28.6]], { bas: 0.7 }).points(OR, 3, [8, 19, 2, 6]); },
    pains(t) { t.membre(PAIN, [[7, 48, 2.2], [9.6, 38, 2.5], [6, 23, 2.4], [5.4, 20, 1.4]]).membre(PAIN, [[12, 48, 2.2], [13, 38, 2.4], [12.4, 24, 2.4], [12.4, 21, 1.4]]); [[6, 25], [7, 30], [12, 26], [12, 31]].forEach(([x, y]) => t.trait(MIE, 4, [x - 1, y, x + 2, y - 2])); t.polygone(LIN, [[4, 36], [15.6, 34.6], [16.6, 46], [6, 48]], { rond: 0.7 }).plis(-1, [8, 37, 9, 46], [13, 36, 13, 45]); },
    hallebarde(t) { t.membre(BOIS, [[12.6, 60, 1.2], [10.2, 6, 1.2]]).plis(-1, [12, 50, 13, 50], [11, 30, 12, 30]); lame(t, ACIER, 10, 5, 9.4, -9, 2); t.polygone(ACIER, [[9.6, 8], [3, 4], [1, 10], [3.4, 16], [10, 13]], { rond: 0.5, bas: 0.5 }).plis(1, [1, 7, 2, 14]).membre(ACIER, [[11, 10, 1.6], [17, 9, 0.6]]).points(ROUGE, 2, [9, 15, 3, 3]); meches(t, ROUGE, [[[10.6, 17, 1.5], [14, 21, 1.1], [13.6, 25, 0.5]]]); },
    epee_bois(t) { t.membre(BOIS, [[11, 38, 1.3], [6.4, 20, 1.5], [6, 18.6, 0.6]]).membre(BOIS, [[7, 38, 1], [14.6, 35.6, 1]]).plis(1, [9, 32, 7, 22]); },
    canne(t) { t.membre(BOIS, [[12.4, 60, 1.1], [11.4, 38, 1.3], [10, 34.6, 1.4], [6.4, 34.6, 1.3], [5.6, 37, 0.9]]).plis(1, [11, 42, 12, 54]); },
    luth(t) {
      t.membre(BOIS, [[17, 40, 1.7], [31.6, 26.6, 1.5]]).trait(LIN, 4, [18, 39, 31, 27]).membre(CUIRF, [[31.6, 26.6, 1.7], [36, 25.6, 1.3]]).points(OR, 4, [33, 23], [35, 23], [34, 28], [36, 27]);
      t.ellipse(CUIR, 13.4, 43, 7.4, 6.4).ellipse(PAIN, 12.8, 42.6, 6.2, 5.2, { ombre: false, min: 2 }).ellipse(JAIS, 14.6, 41, 1.9, 1.9, { ombre: false }).trait(LIN, 4, [9, 46.6, 18, 38.6]).membre(CUIRF, [[7, 44.6, 0.8], [10.4, 47.6, 0.8]]);
    },
    livre(t) { const g = M("#8a3034"); t.polygone(g, [[0, 33], [9.6, 36], [20, 32.4], [20.6, 45], [10.4, 48.6], [0.6, 45.6]], { rond: 0.3 }).polygone(BLANC, [[1.4, 31.4], [5, 30.8], [9.8, 33.6], [10, 46], [5, 43.4], [1.8, 43.8]], { rond: 0.5, min: 2, max: 4 }).polygone(BLANC, [[10, 33.6], [14, 30.4], [18.8, 30.6], [19, 43], [15, 42.8], [10.2, 46]], { rond: 0.5, min: 2, max: 3 }); [34, 36, 38, 40].forEach(y => t.points(CUIR, 2, [3, y, y === 40 ? 3 : 5], [12, y, y === 36 ? 4 : 5])); t.points(ROUGE, 2, [10, 44, 1, 6]); },
    panier(t) { t.membre(BOIS, [[2.4, 45, 1], [4, 38, 1.1], [11, 35, 1.2], [18, 38, 1.1], [19.4, 45, 1]]); [[4, 43, FEUILLE], [8, 41, FEUILLE], [12, 41.6, FEUILLE], [16, 43, FEUILLE]].forEach(([x, y, m], i) => t.ellipse(m, x, y, 3, 2.8, { d: i % 2 })); t.points(ROSE, 3, [5, 40, 2, 2], [15, 41, 2, 2]).points(LUEUR, 4, [5, 40], [10, 39, 2, 2], [15, 41]); t.polygone(PAIN, [[1, 44.4], [20.4, 44.4], [18, 54.4], [3.6, 54.4]], { rond: 0.8, bas: 0.5 }).motif(PAIN, (x, y, n) => (x + (y >> 1) * 2) % 4 < 1 ? { m: BOIS, t: n } : y % 2 ? { t: n - 1 } : undefined).membre(BOIS, [[1.6, 45, 1.2], [20, 45, 1.2]]); },
    canne_peche(t) {
      t.membre(BOIS, [[14.6, 54, 1.4], [10.6, 36, 1.2], [4, 8, 0.8], [1, -6, 0.5]]).points(FERF, 3, [12, 44, 3, 3]).trait(LIN, 4, [1, -6, -3.4, 4], [-3.4, 4, -4, 22]);
      const f = M("#7aa0b4", { metal: 1 }); t.ellipse(f, -3.4, 29, 2.8, 5).polygone(f, [[-3.4, 33], [-7, 38], [0.4, 38]]).points(OEIL, 0, [-4, 26]).points(BLANC, 4, [-5, 26]).points(ROUGE, 2, [-4, 22, 1, 2]);
    },
    /* Bâton de Berbra : bois noueux, griffe d'or et grosse gemme. */
    berbra(t) { t.membre(BOIS, [[13, 60, 1.5], [11.6, 48, 1.7], [12.4, 38, 1.5], [10, 22, 1.7]]).plis(-1, [12, 52, 13, 52], [11, 46, 13, 47], [11, 30, 12, 30]); t.membre(OR, [[10, 23, 2.1], [4.6, 17, 1.5], [3.6, 9, 1.2], [6, 5, 0.5]]).membre(OR, [[10, 23, 1.8], [15.6, 17, 1.5], [16.2, 9, 1.2], [14, 5, 0.5]]).polygone(GEMME, [[10, 2], [14.6, 9], [13.6, 16], [10, 19.6], [6.4, 16], [5.4, 9]], { rond: 0.9, bas: 0.7 }).trait(GEMME, 4, [8, 9, 10, 4]).points(BLANC, 4, [8, 8, 2, 2]).points(GEMME, 4, [-1, 6], [1, 0], [18, 2], [19, 12]); },
  };

  /* ================================================================ habitants : couleurs, puis ce qui remplace la tenue d'un héros */
  const H = (peau, cheveux, haut, bas, o) => ({ pal: { teint: [peau], cheveux: [cheveux], tenue: [haut], bas: [bas], yeux: [o.yeux || "#4a3222"] }, av: Object.assign({ teint: 0, cheveux: 0, yeux: 0, couleur_tenue: 0, bas: 0, coiffure: "court", tenue: "tunique" }, o.av), perso: Object.assign({ arme: OUTILS.rien }, o.p), coupe: o.coupe });
  const GENS = {
    villageois: H("#e8b98f", "#6b4526", "#56803a", "#5a4632", { p: { forme: FORMES.paysan, arme: OUTILS.fourche } }),
    villageoise: H("#efc4a0", "#a2562e", "#a83c34", "#efe0c4", { yeux: "#3f8a50", av: { coiffure: "long" }, p: { forme: FORMES.tablier, chapeau: COIFFES.fichu, couvre: 6, arme: OUTILS.cruche } }),
    forgeron: H("#c08560", "#43291f", "#7a5a48", "#4a3028", { av: { accessoire: "barbe" }, p: { forme: K => FORMES.forge(Object.assign({}, K, { B: M("#3c4048") })), coiffure: CHAUVE, chapeau: COIFFES.crane, arme: OUTILS.masse } }),
    boulangere: H("#f0c8a4", "#d2a048", "#cf7430", "#f4efe6", { yeux: "#5a7ab0", av: { coiffure: "carre", accessoire: "taches" }, p: { forme: FORMES.tablier, chapeau: COIFFES.charlotte, couvre: 10, arme: OUTILS.pains } }),
    garde: H("#d8a27a", "#33302f", "#30479c", "#3a4660", { av: { tenue: "armure", chapeau: "casque", accessoire: "moustache" }, p: { arme: OUTILS.hallebarde } }),
    enfant: H("#f5cda8", "#e0b040", "#c8483c", "#3c4f96", { yeux: "#2e6bd1", av: { coiffure: "herisse", accessoire: "taches" }, p: { arme: OUTILS.epee_bois }, coupe: [[33, 3], [42, 1], [54, 4]] }),
    vieille: H("#dfb08c", "#d8d8de", "#6a4484", "#8d7a9a", { av: { coiffure: "chignon", accessoire: "lunettes" }, p: { forme: FORMES.tablier, plus: chale(M("#43508c")), arme: OUTILS.canne } }),
    barde: H("#e8b98f", "#8a4a9c", "#1f8a78", "#c8a24c", { yeux: "#2f9e57", av: { coiffure: "meche" }, p: { forme: FORMES.pourpoint, chapeau: COIFFES.barde, couvre: 9, arme: OUTILS.luth } }),
    archiviste: H("#d8a882", "#8a8c94", "#6a4a38", "#b08a54", { av: { tenue: "robe", coiffure: "court", accessoire: "lunettes" }, p: { arme: OUTILS.livre } }),
    herboriste: H("#c99468", "#6e3f1c", "#3b8a4c", "#8a6a3c", { yeux: "#2f9e57", av: { tenue: "robe", chapeau: "capuche" }, p: { arme: OUTILS.panier } }),
    sage: H("#d9a580", "#eeeae4", "#dcd8d2", "#8c9ab8", { yeux: "#4a7ac0", av: { tenue: "robe" }, p: { coiffure: CHAUVE, chapeau: COIFFES.crane, plus: barbeLongue, arme: OUTILS.canne } }),
    pecheur: H("#cf9468", "#74451f", "#3377a8", "#7c7a78", { av: { chapeau: "paille", accessoire: "barbe" }, p: { forme: FORMES.paysan, arme: OUTILS.canne_peche } }),
  };
  const BERBRA = H("#e8b98f", "#eeeaf2", "#53309a", "#7a4fc0", { yeux: "#35b0c0", av: { tenue: "robe", cape: "etoilee" }, p: { chapeau: COIFFES.berbra, couvre: 9, plus: barbeLongue, arme: OUTILS.berbra } });

  /* ================================================================ animaux : tournés vers la gauche ; s : souffle (0 ou 1) */
  const BETES = {
    chat(t, s) {
      const C = M("#8a8894"), D = M("#5f5c6c"), V = M("#a8c84a", { vif: 1 });
      t.membre(D, [[31, 58, 2.2], [38, 58, 2.2], [41.4, 53 - s, 2.1], [39.6, 47 - s, 1.8], [41, 43 - s, 1]]);
      t.ellipse(C, 28, 52.4, 7.4, 8.8).membre(C, [[21.4, 47, 3.2], [20.6, 58, 2.4], [19, 60, 1.8]]).membre(C, [[26, 48, 2.8], [25.4, 58, 2.2], [24, 60, 1.8]]).ellipse(LIN, 21, 49, 2.6, 4.4, { max: 3 });
      t.dy = -s; meches(t, C, [[[15.6, 34, 2.7], [14, 27.6, 0.6]], [[25.6, 34, 2.8], [28.4, 27.4, 0.6]]]); t.ellipse(C, 21, 39, 8.4, 7.2).ellipse(LIN, 18.6, 42.4, 3.4, 2.4, { max: 3 }).points(ROSE, 2, [15, 31, 1, 2], [26, 31, 1, 2]);
      t.points(V, 3, [15, 37, 3, 3], [21, 37, 3, 3]).points(OEIL, 0, [16, 37, 1, 3], [22, 37, 1, 3]).points(BLANC, 4, [15, 37], [21, 37]).points(ROSE, 3, [18, 41, 2]).points(OEIL, 0, [18, 43, 2]);
      t.motif(C, (x, y, n) => (y > 45 && x > 26 && (y + (x >> 2)) % 5 < 2) || (y < 36 && y > 31 && (x === 19 || x === 21 || x === 23)) ? { m: D, t: n } : undefined).trait(BLANC, 3, [10, 40, 14, 41], [10, 43, 14, 43]); t.dy = 0;
    },
    chien(t, s) {
      const C = M("#b0713e"), D = M("#70442a"), L = M("#ecd2a8");
      t.membre(C, [[38, 45, 2.4], [43, 40 - s, 2.2], [43.6, 35 - s, 1.6], [41.4, 32 - s, 0.7]]);
      [[36, 60, -1], [22.6, 60, -1], [33, 61, 0], [18.6, 61, 0]].forEach(([x, y, d]) => t.membre(C, [[x + 0.6, 48, 3.2], [x + 1, 54, 2.2], [x, y - 1.6, 2]], { d }).membre(L, [[x, y - 1.4, 2], [x - 1.4, y - 1, 1.6]], { d }));
      t.membre(C, [[20.6, 45.6, 6], [28, 46.4, 5.2], [35.6, 45.6, 5.4]]).membre(L, [[17.6, 46, 3], [22, 50.4, 2.2]], { max: 3 }).polygone(D, [[26, 41], [35, 40.6], [37, 45], [30, 47.4], [25.4, 45]], { ombre: false });
      t.dy = -s; t.membre(C, [[19, 42, 4.6], [17, 36, 4.6]]).membre(ROUGE, [[13.6, 41, 1.5], [18, 43, 1.6], [22.6, 40.6, 1.5]]).ellipse(OR, 15.4, 44, 1.7, 1.7); t.ellipse(C, 16.6, 31.6, 7, 6.4).membre(L, [[13, 34.4, 3.2], [8, 35.4, 2.6]]).ellipse(JAIS, 6.4, 33.6, 1.7, 1.4).trait(OEIL, 0, [7, 37.4, 12, 38]).points(ROSE, 3, [8, 38, 3, 2]);
      t.points(OEIL, 0, [12, 29, 2, 3]).points(BLANC, 4, [12, 29]).membre(D, [[20.6, 27, 2.6], [24.4, 32, 2.8], [23.6, 37, 1.6]], B1); t.dy = 0;
    },
    poule(t, s) {
      const C = M("#efe8de"), D = M("#c9bdb4"), P = M("#e8a030", { vif: 1 }), R = M("#cf3a36", { vif: 1 });
      t.membre(P, [[23, 54, 0.9], [22.6, 60, 0.9]]).membre(P, [[28.6, 54, 0.9], [28.8, 60, 0.9]], { d: -1 }).points(P, 2, [19, 60, 5], [26, 60, 5]);
      meches(t, D, [[[34, 47, 3], [40, 41, 2.2], [40.6, 36, 0.7]], [[34, 48, 3], [42, 44, 2], [45, 40, 0.6]]]); t.ellipse(C, 26.6, 48, 9.6, 7.8);
      t.dy = -s; t.membre(C, [[20.6, 46, 5], [18, 38, 3.8], [17.4, 34, 3.8]]); t.points(R, 3, [14, 28, 2, 3], [17, 27, 2, 3], [20, 28, 2, 3], [14, 30, 7]).polygone(P, [[14, 33.6], [9, 36], [14.4, 37.4]], { min: 2 }).ellipse(R, 14.4, 39.4, 1.4, 2.2).points(OEIL, 0, [16, 33, 2, 2]).points(BLANC, 4, [16, 33]); t.dy = 0;
      t.membre(D, [[24, 46, 3.2], [30, 47.6, 3.4], [35.4, 45, 1.2]], B1).plis(-1, [25, 48, 30, 51], [28, 46, 33, 49]);
    },
  };

  /* Retire des rangs de pixels (coupe : [rang, combien]) et repose la silhouette au sol : l'enfant est un adulte raccourci, tête entière. */
  function raccourcir(d, coupe) {
    const { w, h } = d, saute = new Set(); coupe.forEach(([y, n]) => { for (let i = 0; i < n; i++) saute.add(y + 15 + i); });
    const c = []; for (let y = 0; y < h; y++) if (!saute.has(y)) c.push(...d.c.slice(y * w, y * w + w));
    return new Heros.Image(w, h, new Array(w * h - c.length).fill(null).concat(c));
  }
  function gens(G, pas) { const d = Heros.dessiner(G.av, G.pal, { vue: "face", pas, perso: G.perso }); return G.coupe ? raccourcir(d, G.coupe) : d; }
  function dessiner(type, pas = 0) {
    if (!BETES[type]) return gens(GENS[type] || GENS.villageois, pas);
    const t = new Pixels.Toile(64, 80, { ox: 8, oy: 15, axe: 24 }); BETES[type](t, pas === 4 ? 1 : 0); return new Heros.Image(64, 80, t.couleurs());
  }
  return { dessiner, berbra: (pas = 0) => gens(BERBRA, pas ? 4 : 0), GENS, BETES };
})();
