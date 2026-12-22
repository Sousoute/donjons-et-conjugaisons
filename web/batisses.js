/* Donjons et Conjugaisons — bâtiments des lieux (donjons et boss), dessinés par le code.
   Un style par univers : cabane en rondins, grotte, temple, hutte sur pilotis, chalet, crypte,
   maison au bord de l'eau, maison champignon, maison fleurie, maison d'adobe, paillote, forge,
   tour de pierre, grange, donjon crénelé. Le boss habite une version plus grande et plus sombre.

   Batisses.sprite(biome, boss, verrou) → { cv, bw, bh, hTuiles }
     bw × bh : emprise au sol en tuiles (bloque le passage) ; le toit dépasse au-dessus (on passe derrière).
     La porte est au centre du bas de l'emprise. Dépend de sprites.js (Grille, teinte). */
"use strict";

const Batisses = (function () {
  const N = "#07050a";   // intérieur noir des portes
  const STYLES = {
    foret:     { forme: "maison", mur: "rondins", M: ["#6e4a2c", "#8a5e38", "#4a3020"], toit: "mousse", R: ["#2e5228", "#3e6a32", "#1e3a1c"], chem: 1 },
    montagne:  { forme: "grotte", M: ["#6a6a72", "#86868e", "#45454d"], R: ["#5a4030", "#7a5a3a", "#3a2818"] },
    ruines:    { forme: "temple", M: ["#9a9078", "#b4aa90", "#6a6250"], lierre: 1 },
    marais:    { forme: "hutte", mur: "bambou", M: ["#7a6a3a", "#9a8a4e", "#4e4224"], R: ["#8a7a3a", "#a8964a", "#5a4e24"], pilotis: 1 },
    neige:     { forme: "maison", mur: "planches", M: ["#6a4a30", "#845e3c", "#46301e"], toit: "neige", R: ["#c8d8ec", "#ffffff", "#8a9ab4"], glacons: 1, chem: 1 },
    cimetiere: { forme: "crypte", M: ["#5a5a66", "#74747e", "#3a3a44"] },
    lac:       { forme: "maison", mur: "planches", M: ["#4a6a7a", "#5e8294", "#2e4652"], toit: "ardoise", R: ["#3a3e4a", "#4c5262", "#24262e"] },
    enchante:  { forme: "champignon", M: ["#e0d4c0", "#f4ead8", "#b0a490"], R: ["#8a2aa8", "#b84ad0", "#5a1a7a"] },
    jardin:    { forme: "maison", mur: "torchis", M: ["#e8e0d0", "#fff8ec", "#b8ae9c"], toit: "tuiles", R: ["#c0607a", "#e0809a", "#8a3a50"], fleurs: 1 },
    desert:    { forme: "adobe", M: ["#c89a62", "#e0b47a", "#9a7044"] },
    archipel:  { forme: "hutte", mur: "bambou", M: ["#9a7a4a", "#b8955a", "#6a5232"], R: ["#c0a058", "#dcbc70", "#8a7238"] },
    volcan:    { forme: "forge", M: ["#3a3434", "#4e4646", "#221e1e"], R: ["#2a2424", "#3a3232", "#161212"] },
    lande:     { forme: "tour", rond: 1, M: ["#7a7680", "#948f9a", "#55515c"], R: ["#3a3e4a", "#4c5262", "#24262e"] },
    automne:   { forme: "maison", mur: "planches", M: ["#8a2a1e", "#a83a28", "#5e1a12"], toit: "tuiles", R: ["#5a3a1e", "#704a28", "#3a2412"], grange: 1 },
    citadelle: { forme: "tour", M: ["#6a6a76", "#82828e", "#46464f"], R: ["#7a1a1a", "#9a2a2a", "#5a1010"] },
    village:   { forme: "maison", mur: "torchis", M: ["#c8b48a", "#e0cca0", "#8a7a5a"], toit: "tuiles", R: ["#7a2e24", "#8a3a2a", "#5a1e18"] },
  };

  const cache = {};
  function sprite(biome, boss, verrou) {
    const cle = biome + (boss ? "B" : "d") + (verrou ? "v" : "");
    if (cache[cle]) return cache[cle];
    const S = STYLES[biome] || STYLES.village;
    const bw = boss ? 6 : 4, bh = boss ? 3 : 2, rangs = boss ? 3 : 2;
    const W = bw * 16, H = (bh + rangs) * 16;
    const g = new Grille(W, H);
    const fonce = c => boss ? teinte(c, -0.18) : c;
    const M = S.M.map(fonce), R = (S.R || S.M).map(fonce);
    const k = boss ? 1.5 : 1;                         // échelle des détails
    const porte = { w: Math.round(12 * k), h: Math.round(18 * k) };
    porte.x = (W - porte.w) >> 1; porte.y = H - porte.h - 1;
    const murH = Math.round((boss ? 30 : 22) * (S.forme === "maison" ? 1 : 1));
    const ctx = { g, W, H, M, R, S, k, boss, porte, murH };
    (FORMES[S.forme] || FORMES.maison)(ctx);
    if (boss) banniere(ctx);
    if (verrou) chaines(ctx);
    g.contour("#0c0a10");
    const cv = document.createElement("canvas"); g.peindre(cv, 1);
    return (cache[cle] = { cv, bw, bh, hTuiles: H / 16 });
  }

  /* Façade d'une maison du village (vue en relief) : cinq tuiles de large, porte close au milieu, cheminée à droite. */
  const TOITS = [["#7a2e24", "#8a3a2a", "#5a1e18"], ["#3a4a62", "#4a5c78", "#28344a"], ["#6a4a2a", "#7e5a36", "#4a321a"], ["#3e5a34", "#4c6c40", "#2a4024"]];
  function facade(n) {
    const cle = "facade" + (n % 4);
    if (cache[cle]) return cache[cle];
    const S = Object.assign({}, STYLES.village, { R: TOITS[n % 4], chem: 1, fleurs: n % 2 }), W = 80, H = 62, g = new Grille(W, H);
    const porte = { w: 12, h: 18, x: 34, y: H - 19 }, c = { g, W, H, M: S.M, R: S.R, S, k: 1, boss: false, porte, murH: 23 };
    FORMES.maison(c);
    [22, 50].forEach(x => fenetre(c, x, H - 17, { fleurs: S.fleurs }));
    g.r(porte.x, porte.y, 12, 19, "#5a3a22"); for (let x = 3; x < 12; x += 4) g.r(porte.x + x, porte.y, 1, 19, "#3a2414"); g.r(porte.x + 9, porte.y + 10, 1, 2, "#e6c35c");
    g.contour("#0c0a10");
    const cv = document.createElement("canvas"); g.peindre(cv, 1);
    return (cache[cle] = cv);
  }

  /* ---------------------------------------------------------------- éléments communs */
  function porteSimple(c, opts = {}) {
    const { g, porte: p, boss } = c, bois = opts.bois || "#3a2414";
    g.r(p.x - 2, p.y - 2, p.w + 4, p.h + 3, bois);
    if (opts.arc) { g.r(p.x, p.y - 3, p.w, 2, bois); g.r(p.x + 2, p.y - 5, p.w - 4, 2, bois); }
    g.r(p.x, p.y, p.w, p.h + 1, N);
    if (opts.arc) { g.r(p.x + 1, p.y - 2, p.w - 2, 2, N); g.r(p.x + 3, p.y - 3, p.w - 6, 1, N); }
    // lueur au fond : violette pour un donjon, rouge pour un boss
    const l = boss ? ["#3a0808", "#6a1010", "#b02010"] : ["#1a0e2a", "#2a1648", "#4a2a7a"];
    g.r(p.x + 2, p.y + p.h - 6, p.w - 4, 6, l[0]); g.r(p.x + 3, p.y + p.h - 4, p.w - 6, 4, l[1]); g.r(p.x + 4, p.y + p.h - 2, p.w - 8, 2, l[2]);
    g.r(p.x - 3, p.y + p.h, p.w + 6, 1, "#2a2a30");   // seuil
  }
  function fenetre(c, x, y, opts = {}) {
    const { g } = c, w = opts.w || 8, h = opts.h || 7;
    g.r(x - 1, y - 1, w + 2, h + 2, opts.cadre || "#2a1a10");
    g.r(x, y, w, h, "#f0a83a"); g.r(x, y, w, 2, "#ffd27a");
    g.r(x + (w >> 1), y, 1, h, opts.cadre || "#5a3a1a"); g.r(x, y + (h >> 1), w, 1, opts.cadre || "#5a3a1a");
    if (opts.volets) { g.r(x - 4, y - 1, 3, h + 2, opts.volets); g.r(x + w + 1, y - 1, 3, h + 2, opts.volets); }
    if (opts.fleurs) { g.r(x - 1, y + h + 1, w + 2, 2, "#5a3a22"); for (let i = 0; i < w; i += 2) g.p(x + i, y + h, ["#f0a0c0", "#f0e070", "#ffffff"][i % 3]); }
  }
  function murTexture(c, x0, y0, w, h) {
    const { g, M, S } = c;
    g.r(x0, y0, w, h, M[0]);
    switch (S.mur) {
      case "rondins":
        for (let y = y0; y < y0 + h; y += 4) { g.r(x0, y, w, 3, M[0]); g.r(x0, y, w, 1, M[1]); g.r(x0, y + 3, w, 1, M[2]); g.r(x0 - 1, y, 2, 3, M[1]); g.r(x0 + w - 1, y, 2, 3, M[1]); }
        break;
      case "planches":
        for (let x = x0; x < x0 + w; x += 4) { g.r(x, y0, 1, h, M[2]); g.r(x + 1, y0, 1, h, M[1]); }
        break;
      case "bambou":
        for (let x = x0; x < x0 + w; x += 3) { g.r(x, y0, 2, h, x % 2 ? M[0] : M[1]); g.r(x + 2, y0, 1, h, M[2]); for (let y = y0 + 3; y < y0 + h; y += 6) g.r(x, y, 2, 1, M[2]); }
        break;
      case "torchis":
        g.r(x0, y0, w, 2, "#4a2e1a"); g.r(x0, y0 + h - 2, w, 2, "#4a2e1a"); g.r(x0, y0, 2, h, "#4a2e1a"); g.r(x0 + w - 2, y0, 2, h, "#4a2e1a");
        for (let x = x0 + 12; x < x0 + w - 4; x += 14) g.r(x, y0, 2, h, "#4a2e1a");
        break;
      default:   // pierre
        for (let y = y0; y < y0 + h; y += 4) for (let x = x0 + ((y - y0) % 8 ? 3 : 0); x < x0 + w; x += 7) { g.r(x, y, 6, 3, (x + y) % 3 ? M[0] : M[1]); g.r(x, y + 3, 7, 1, M[2]); }
    }
  }
  function toitPignon(c, y0, y1, debord) {
    // toit à deux pans : triangle plein, rangs de tuiles / chaume / neige
    const { g, W, R, S } = c, haut = y1 - y0;
    for (let y = y0; y <= y1; y++) {
      const t = (y - y0) / haut, demi = Math.round((W / 2 + debord) * Math.min(1, 0.18 + t * 0.95));
      const x0 = (W >> 1) - demi, x1 = (W >> 1) + demi;
      for (let x = x0; x < x1; x++) {
        let col = R[0];
        const rang = (y - y0) % 4;
        if (S.toit === "chaume" || c.S.forme === "hutte") col = (x * 3 + y) % 5 === 0 ? R[2] : (x + y) % 4 === 0 ? R[1] : R[0];
        else if (S.toit === "mousse") col = rang === 3 ? R[2] : (x * 7 + y * 3) % 9 === 0 ? R[1] : R[0];
        else col = rang === 3 ? R[2] : ((x + (((y - y0) >> 2) % 2) * 2) % 4 === 0 ? R[2] : R[0]);
        if (x < (W >> 1)) col = col === R[0] ? R[0] : col; else if (col === R[0]) col = teinte(R[0], -0.12);   // pan à l'ombre
        g.p(x, y, col);
      }
      if (S.toit === "neige" && (y - y0) % 4 === 0) for (let x = x0 + 1; x < x1 - 1; x++) if ((x + y) % 3) g.p(x, y, R[1]);
    }
    g.r((W >> 1) - 1, y0 - 1, 2, 2, R[2]);                                   // faîtage
    g.r(0, y1, W, 1, R[2]);
  }
  function banniere(c) {
    const { g, W, porte: p } = c;
    for (const x of [p.x - 12, p.x + p.w + 6]) {
      if (x < 2 || x > W - 8) continue;
      g.r(x + 2, p.y - 14, 1, 26, "#2a2a30");
      g.r(x, p.y - 12, 6, 16, "#7a1010"); g.r(x, p.y - 12, 6, 1, "#c9a227");
      g.r(x, p.y + 4, 2, 2, "#7a1010"); g.r(x + 4, p.y + 4, 2, 2, "#7a1010");
      g.r(x + 1, p.y - 8, 4, 4, "#d9d2c3"); g.p(x + 2, p.y - 7, "#7a1010"); g.p(x + 3, p.y - 7, "#7a1010"); g.r(x + 2, p.y - 4, 2, 1, "#d9d2c3");   // crâne
    }
  }
  function chaines(c) {
    const { g, porte: p } = c, x0 = p.x - 2, x1 = p.x + p.w + 1, y0 = p.y - 1, y1 = p.y + p.h;
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      g.r(Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), 2, 1, i % 2 ? "#8d8d99" : "#5a5a66");
      g.r(Math.round(x1 - (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), 2, 1, i % 2 ? "#8d8d99" : "#5a5a66");
    }
    const cx = p.x + (p.w >> 1);
    g.r(cx - 4, p.y + (p.h >> 1) - 2, 8, 7, "#c9a227"); g.r(cx - 3, p.y + (p.h >> 1) - 5, 6, 3, "#8d8d99"); g.r(cx - 1, p.y + (p.h >> 1) + 1, 2, 3, "#3b2a08");
  }
  function lierre(c, x, y, n) { for (let i = 0; i < n; i++) c.g.r(x + (i % 3) - 1, y + i * 2, 2, 2, i % 2 ? "#3e6a2a" : "#2e5420"); }

  /* ---------------------------------------------------------------- formes */
  const FORMES = {
    maison(c) {
      const { g, W, H, M, S, k, porte: p, murH } = c;
      const yMur = H - murH, debord = 2;
      murTexture(c, 2, yMur, W - 4, murH);
      g.r(2, H - 3, W - 4, 3, teinte(M[2], -0.2));                          // soubassement
      if (S.grange) { g.r(p.x - 4, p.y - 2, p.w + 8, p.h + 3, "#e8e0d0"); g.r(p.x - 2, p.y, p.w + 4, p.h, "#8a2a1e"); }
      toitPignon(c, 2, yMur, debord);
      if (S.chem) { const x = W - Math.round(18 * k); g.r(x, 4, 6, yMur - 4, "#4a4450"); g.r(x, 4, 6, 1, "#6a6470"); g.r(x + 1, 3, 4, 1, "#1a1418"); }
      porteSimple(c, { bois: S.grange ? "#e8e0d0" : "#3a2414" });
      const fy = yMur + Math.round(6 * k), fw = Math.round(8 * k), fh = Math.round(7 * k);
      const vol = S.mur === "planches" && !S.grange ? "#2e4652" : null;
      fenetre(c, Math.round(8 * k), fy, { w: fw, h: fh, fleurs: S.fleurs, volets: vol && S.toit === "ardoise" ? vol : null });
      fenetre(c, W - Math.round(8 * k) - fw, fy, { w: fw, h: fh, fleurs: S.fleurs });
      if (S.glacons) for (let x = 3; x < W - 3; x += 3) g.r(x, yMur + 1, 1, 2 + (x % 4), "#dff0ff");
      if (S.grange) { g.r((W >> 1) - 4, yMur - 10, 8, 7, "#3a2414"); g.r((W >> 1) - 3, yMur - 9, 6, 5, "#c8a848"); }
    },
    hutte(c) {
      const { g, W, H, S, k, porte: p } = c;
      const pil = S.pilotis ? Math.round(6 * k) : 0, murH = Math.round(16 * k), yMur = H - murH - pil;
      if (pil) { for (const x of [4, W - 7, (W >> 1) - 10, (W >> 1) + 8]) g.r(x, H - pil, 3, pil, "#3a2e1a"); g.r(2, H - pil - 1, W - 4, 2, "#5a4430"); }
      murTexture(c, 4, yMur, W - 8, murH);
      toitPignon(c, 1, yMur + 2, 3);
      for (let x = 0; x < W; x += 3) g.r(x, yMur + 2, 2, 2 + (x % 3), c.R[2]);   // franges de chaume
      if (pil) { p.y -= pil - 1; for (let i = 0; i < pil; i++) g.r(p.x + 1, H - pil + i, p.w - 2, 1, i % 2 ? "#5a4430" : "#6a5238"); }
      porteSimple(c, { bois: "#4a3820" });
      fenetre(c, 8, yMur + 5, { w: 6, h: 5, cadre: "#4a3820" });
    },
    grotte(c) {
      const { g, W, H, M, R, k, porte: p } = c;
      // rocher massif aux contours irréguliers
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const dx = (x - W / 2) / (W / 2), dy = (y - H) / H, bord = 1 + 0.08 * Math.sin(x * 0.7) + 0.05 * Math.sin(x * 1.9 + 1);
        if (dx * dx + dy * dy * 1.05 > bord * bord) continue;
        const l = -dx * 0.5 - (y / H) * 0.6 + Math.sin(x * 1.3 + y * 0.7) * 0.15;
        g.p(x, y, l > 0.05 ? M[1] : l > -0.45 ? M[0] : M[2]);
      }
      for (let i = 0; i < 9; i++) { const x = 6 + ((i * 37) % (W - 12)), y = 10 + ((i * 23) % (H - 24)); g.r(x, y, 5, 1, M[2]); }
      g.r(W / 2 - 14, 6, 10, 3, "#3e6a2a"); g.r(W / 2 + 6, 9, 6, 2, "#3e6a2a");   // touffes au sommet
      // bouche de la grotte étayée de poutres
      p.w = Math.round(16 * k); p.x = (W - p.w) >> 1; p.h = Math.round(20 * k); p.y = H - p.h - 1;
      g.r(p.x - 1, p.y - 4, p.w + 2, p.h + 5, M[2]);
      g.r(p.x, p.y - 2, p.w, p.h + 3, N);
      g.r(p.x - 3, p.y - 5, p.w + 6, 3, R[1]); g.r(p.x - 3, p.y - 3, p.w + 6, 1, R[2]);
      g.r(p.x - 3, p.y - 2, 3, p.h + 3, R[0]); g.r(p.x + p.w, p.y - 2, 3, p.h + 3, R[0]);
      g.r(p.x + 3, p.y + 3, 1, p.h - 3, "#2a2a30"); g.r(p.x + p.w - 4, p.y + 3, 1, p.h - 3, "#2a2a30");   // rails
      for (let y = p.y + 5; y < p.y + p.h; y += 3) g.r(p.x + 2, y, p.w - 4, 1, "#3a2414");
      g.r(p.x + p.w + 4, p.y + 2, 3, 4, "#2a2a30"); g.r(p.x + p.w + 5, p.y + 3, 1, 2, "#ffb347");   // lanterne
      const l = c.boss ? "#6a1010" : "#2a1648"; g.r(p.x + 4, p.y + p.h - 3, p.w - 8, 3, l);
    },
    temple(c) {
      const { g, W, H, M, k, porte: p } = c;
      const base = Math.round(5 * k), colH = Math.round(24 * k), yCol = H - base - colH;
      for (let i = 0; i < base; i++) g.r(i, H - base + i, W - 2 * i, 1, i % 2 ? M[0] : M[1]);
      g.r(4, yCol, W - 8, colH, teinte(M[2], -0.3));                                   // fond sombre
      const n = c.boss ? 6 : 4, pas = (W - 12) / (n - 1);
      for (let i = 0; i < n; i++) {
        const x = Math.round(4 + i * pas), casse = !c.boss && i === n - 1;
        const h = casse ? colH - 9 : colH;
        g.r(x, yCol + colH - h, 5, h, M[1]); g.r(x + 3, yCol + colH - h, 2, h, M[2]); g.r(x - 1, yCol + colH - h, 7, 2, M[0]);
        if (casse) { g.r(x + 6, H - base - 3, 4, 3, M[1]); }
      }
      // fronton (ébréché sur un donjon)
      const yF = 4;
      for (let y = yF; y < yCol; y++) { const t = (y - yF) / (yCol - yF), demi = Math.round((W / 2) * (0.2 + 0.8 * t)); g.r((W >> 1) - demi, y, demi * 2, 1, (y - yF) % 5 === 4 ? M[2] : M[0]); }
      g.r(0, yCol - 2, W, 2, M[1]);
      if (!c.boss) { for (let y = yF; y < yF + 6; y++) for (let x = W - 16 + (y - yF); x < W; x++) g.efface(x, y); }
      g.r((W >> 1) - 3, yF + 5, 6, 4, "#c9a227");
      porteSimple(c, { bois: M[2], arc: 1 });
      if (c.S.lierre) { lierre(c, 6, yCol + 2, 8); lierre(c, W - 10, yCol + 6, 6); }
    },
    crypte(c) {
      const { g, W, H, M, k, porte: p } = c;
      const yMur = H - Math.round(28 * k);
      murTexture(c, 4, yMur, W - 8, H - yMur);
      for (let y = 6; y < yMur; y++) { const t = (y - 6) / (yMur - 6), demi = Math.round((W / 2 - 2) * (0.25 + 0.75 * t)); g.r((W >> 1) - demi, y, demi * 2, 1, (y % 4) ? M[0] : M[2]); }
      g.r(2, yMur - 2, W - 4, 3, M[1]);
      g.r((W >> 1) - 1, 0, 2, 7, M[1]); g.r((W >> 1) - 3, 2, 6, 2, M[1]);            // croix
      for (const x of [6, W - 10]) { g.r(x, yMur + 2, 4, H - yMur - 3, M[1]); g.r(x + 3, yMur + 2, 1, H - yMur - 3, M[2]); }
      porteSimple(c, { bois: "#2a2a30", arc: 1 });
      for (let x = p.x + 2; x < p.x + p.w - 1; x += 3) g.r(x, p.y - 2, 1, p.h + 2, "#3a3a44");   // grille de fer
      g.r(8, H - 4, 6, 3, "#2e4a2a"); g.r(W - 14, H - 3, 5, 2, "#2e4a2a");          // mousse
    },
    champignon(c) {
      const { g, W, H, M, R, k, porte: p } = c;
      const yPied = H - Math.round(24 * k);
      for (let y = yPied; y < H; y++) { const demi = Math.round((W / 2 - 8) * (0.85 + 0.15 * ((y - yPied) / (H - yPied)))); g.r((W >> 1) - demi, y, demi * 2, 1, M[0]); g.r((W >> 1) + demi - 5, y, 5, 1, M[2]); g.r((W >> 1) - demi, y, 3, 1, M[1]); }
      for (let y = 0; y <= yPied + 3; y++) {
        const t = y / (yPied + 3), demi = Math.round((W / 2) * Math.sqrt(Math.max(0, 1 - (1 - t) * (1 - t))));
        for (let x = (W >> 1) - demi; x < (W >> 1) + demi; x++) g.p(x, y, y > yPied ? R[2] : x > (W >> 1) + demi * 0.45 ? R[2] : y < 5 ? R[1] : R[0]);
      }
      for (const [x, y, r] of [[0.25, 0.35, 3], [0.6, 0.2, 4], [0.75, 0.55, 3], [0.4, 0.65, 2], [0.15, 0.7, 2]]) g.r(Math.round(W * x), Math.round(yPied * y), r * k | 0, r * k | 0, "#f4ead8");
      p.y += 0; porteSimple(c, { bois: "#6a4a2a", arc: 1 });
      g.r(p.x + p.w + 6, yPied + 8, 6, 6, "#2a1a10"); g.r(p.x + p.w + 7, yPied + 9, 4, 4, "#7af0ff");     // hublot
    },
    adobe(c) {
      const { g, W, H, M, k, porte: p } = c;
      const yMur = H - Math.round(30 * k);
      g.r(3, yMur, W - 6, H - yMur, M[0]);
      g.r(3, yMur, W - 6, 3, M[1]); g.r(W - 9, yMur, 6, H - yMur, M[2]);
      g.efface(3, yMur); g.efface(W - 4, yMur);
      for (let x = 8; x < W - 8; x += 10) { g.r(x, yMur + 4, 3, 2, "#5a3a1a"); }   // poutres qui dépassent
      if (c.boss) { g.r(10, yMur - 14, W - 20, 14, M[0]); g.r(10, yMur - 14, W - 20, 2, M[1]); g.r(W - 16, yMur - 14, 6, 14, M[2]); }
      g.r(p.x - 6, p.y - 6, p.w + 12, 3, "#b03a2a"); for (let x = p.x - 6; x < p.x + p.w + 6; x += 3) g.r(x, p.y - 3, 2, 2, "#d8c090");   // auvent rayé
      porteSimple(c, { bois: M[2], arc: 1 });
      fenetre(c, 8, yMur + 9, { w: 6, h: 6, cadre: "#5a3a1a" });
      g.r(W - 14, H - 8, 6, 7, "#a0502a"); g.r(W - 13, H - 9, 4, 1, "#c06a3a");   // jarre
    },
    forge(c) {
      const { g, W, H, M, R, k, porte: p } = c;
      const yMur = H - Math.round(26 * k);
      murTexture(c, 3, yMur, W - 6, H - yMur);
      g.r(1, yMur - 4, W - 2, 5, R[0]); g.r(1, yMur - 4, W - 2, 1, R[1]);
      const x = W - Math.round(18 * k); g.r(x, 0, 9, yMur, M[2]); g.r(x, 0, 9, 2, M[1]); g.r(x + 2, 1, 5, 1, "#ff6010"); g.r(x + 3, 0, 3, 1, "#ffb040");
      porteSimple(c, { bois: "#1a1414" });
      g.r(p.x + 1, p.y + p.h - 8, p.w - 2, 8, "#a82806"); g.r(p.x + 3, p.y + p.h - 5, p.w - 6, 5, "#ec6a14");   // braises
      g.r(6, H - 7, 9, 3, "#2a2a30"); g.r(8, H - 4, 5, 3, "#2a2a30"); g.r(5, H - 8, 3, 1, "#4a4a52");          // enclume
    },
    tour(c) {
      const { g, W, H, M, R, S, k, porte: p } = c;
      const tw = Math.round(W * 0.62), x0 = (W - tw) >> 1, yHaut = Math.round(14 * k);
      murTexture(c, x0, yHaut, tw, H - yHaut);
      g.r(x0 + tw - 5, yHaut, 5, H - yHaut, M[2]);
      if (S.rond) {
        for (let y = 0; y < yHaut + 3; y++) { const demi = Math.round((tw / 2 + 3) * (y / (yHaut + 3))); g.r((W >> 1) - demi, y, demi * 2, 1, y % 4 === 3 ? R[2] : R[0]); }
      } else {
        g.r(x0 - 3, yHaut - 2, tw + 6, 4, M[1]);
        for (let x = x0 - 3; x < x0 + tw + 3; x += 6) g.r(x, yHaut - 7, 4, 5, M[1]);
        g.r((W >> 1) - 1, 0, 1, yHaut - 6, "#2a2a30"); g.r(W >> 1, 1, 7, 5, R[1]);   // drapeau
      }
      fenetre(c, (W >> 1) - 2, yHaut + Math.round(8 * k), { w: 4, h: 7, cadre: M[2] });
      porteSimple(c, { bois: "#3a2414", arc: 1 });
      // dépendances basses de part et d'autre
      g.r(1, H - Math.round(14 * k), x0 - 1, Math.round(14 * k), M[0]); g.r(x0 + tw, H - Math.round(14 * k), W - x0 - tw - 1, Math.round(14 * k), M[2]);
      g.r(1, H - Math.round(14 * k) - 2, x0, 2, M[1]); g.r(x0 + tw, H - Math.round(14 * k) - 2, W - x0 - tw - 1, 2, M[1]);
    },
  };

  return { sprite, facade, STYLES };
})();
