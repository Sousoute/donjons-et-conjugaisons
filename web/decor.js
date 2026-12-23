/* Donjons et Conjugaisons — décors : un univers propre à chaque carte.
   Sol tramé, objets en relief (le héros passe derrière les arbres), eau / lave / glace animées,
   météo, brume, lumière et teinte par biome. Tout est dessiné par le code (aucune image externe).
   Dépend de sprites.js (Grille, teinte). */
"use strict";

const Decor = (function () {
  const T = 16;
  const TU = { HERBE: 0, HERBE2: 1, CHEMIN: 2, ARBRE: 3, SAPIN: 4, ROCHER: 5, EAU: 6, MARAIS: 7, PAVE: 8,
    MUR: 9, TOIT: 10, HAIE: 11, TOMBE: 12, CHAMPI: 13, PONT: 14, FALAISE: 15, RUINE: 16, ROSEAU: 17, FENETRE: 18,
    SCEAU: 19, FLEUR: 20, BLE: 21, CRISTAL: 22, BRASERO: 23, CLOTURE: 24, PANNEAU: 25 };
  const { HERBE, HERBE2, CHEMIN, ARBRE, SAPIN, ROCHER, EAU, MARAIS, PAVE, MUR, TOIT, HAIE, TOMBE, CHAMPI, PONT,
    FALAISE, RUINE, ROSEAU, FENETRE, SCEAU, FLEUR, BLE, CRISTAL, BRASERO, CLOTURE, PANNEAU } = TU;
  // tuiles dessinées comme des objets en relief, triés avec le héros
  const OBJETS = new Set([ARBRE, SAPIN, ROCHER, TOMBE, RUINE, CRISTAL, BRASERO, HAIE, CLOTURE, ROSEAU, BLE, PANNEAU]);

  /* ------------------------------------------------------------------ les univers */
  const LIQ = {
    eau:    { fond: ["#123a5e", "#1a4a74", "#245a88"], bord: "#3a7aa8", ecume: "#9ad0e8", rive: "#3e3222" },
    mer:    { fond: ["#0c3866", "#124e88", "#1a62a0"], bord: "#38a2c8", ecume: "#e0f4ff", rive: "#e2cc94" },
    marais: { fond: ["#1a2614", "#212f18", "#2a3a1e"], bord: "#3a4a24", ecume: "#5e6e30", rive: "#2a2416" },
    glace:  { fond: ["#86b0d0", "#9cc2de", "#b2d2ea"], bord: "#d4eaf8", ecume: "#ffffff", rive: "#c8d4e4" },
    lave:   { fond: ["#a82806", "#d0420a", "#ec6a14"], bord: "#ffa22a", ecume: "#ffe07a", rive: "#181010" },
    magie:  { fond: ["#20125a", "#2e1e7a", "#3e2e9a"], bord: "#7a5ae0", ecume: "#d0b8ff", rive: "#1c1636" },
    oasis:  { fond: ["#12606a", "#187a84", "#22949a"], bord: "#58c8c0", ecume: "#c8f4ee", rive: "#a8844e" },
    sombre: { fond: ["#0a121c", "#0e1824", "#13202e"], bord: "#283848", ecume: "#56687a", rive: "#24201c" },
  };
  const U = {
    village:  { sol: ["#2a4a26", "#335a2c", "#3e6a34"], deco: "herbe", chemin: ["#6a5238", "#7a6244", "#56432e"], liq: "eau",
      nuit: "8,12,34", sombre: 0.5, teinte: "#6a8ad0", meteo: ["lucioles"], nuages: 1, pierre: ["#6a6876", "#454350"],
      feuille: ["#1e3a1c", "#2c5426", "#3e6e30", "#5a8a3e"], tronc: "#4a3020", poussiere: "#8a7458" },
    foret:    { sol: ["#17301a", "#1e3c20", "#284a28"], deco: "mousse", chemin: ["#4a3a28", "#5a4630", "#3a2c1e"], liq: "eau",
      nuit: "2,12,6", sombre: 0.64, teinte: "#3a8a4a", meteo: ["lucioles", "feuillesVertes"], brume: "120,180,140", brumeA: 0.07,
      pierre: ["#4a5a4a", "#2e382e"], feuille: ["#0e2412", "#173a1c", "#225228", "#336a32"], tronc: "#3a2616", poussiere: "#5a4a34" },
    montagne: { sol: ["#4a4a4e", "#57575c", "#66666b"], deco: "gravier", chemin: ["#6e665a", "#7e7668", "#5a5448"], liq: "eau",
      nuit: "14,18,30", sombre: 0.46, teinte: "#a0b8d8", meteo: ["vent"], nuages: 1, pierre: ["#7a7a82", "#4a4a52"],
      feuille: ["#2a4428", "#3a5a32", "#4e7240", "#6a8a50"], tronc: "#d8d4c8", poussiere: "#8a8a8a" },
    ruines:   { sol: ["#3e3a28", "#4a4630", "#575238"], deco: "dallesMousse", chemin: ["#6a6456", "#7a7464", "#545046"], liq: "eau",
      nuit: "26,16,6", sombre: 0.5, teinte: "#d09a50", meteo: ["poussiere", "feuillesVertes"], pierre: ["#8a8270", "#5a5446"],
      feuille: ["#22381a", "#304c22", "#40602c", "#56783a"], tronc: "#4a3622", poussiere: "#9a8a6a" },
    marais:   { sol: ["#25301a", "#2e3a1e", "#3a4626"], deco: "boue", chemin: ["#5a4430", "#6a5238", "#3e2e20"], planches: 1, liq: "marais",
      nuit: "6,16,8", sombre: 0.58, teinte: "#8aa040", meteo: ["lucioles"], brume: "150,180,120", brumeA: 0.13,
      pierre: ["#5a5e48", "#383c2c"], feuille: ["#1a2a14", "#24381a", "#304a20", "#3e5a28"], tronc: "#2e2618", empreintes: 1, poussiere: "#4a5a30" },
    neige:    { sol: ["#a8b8cc", "#c0cde0", "#d8e2f0"], deco: "neige", chemin: ["#94a2b8", "#a8b6ca", "#8492a8"], liq: "glace",
      nuit: "10,22,52", sombre: 0.42, teinte: "#9ec4ff", meteo: ["neige"], pierre: ["#8a96a8", "#5a6478"],
      feuille: ["#1c3436", "#244444", "#2e5450", "#e8f0f8"], tronc: "#3a2e28", empreintes: 1, poussiere: "#ffffff" },
    cimetiere:{ sol: ["#22261e", "#2a2e24", "#33382c"], deco: "herbeMorte", chemin: ["#3a3530", "#4a443c", "#2e2a26"], liq: "sombre",
      nuit: "8,6,22", sombre: 0.7, teinte: "#7a6ac0", meteo: ["feuxFollets"], brume: "150,160,190", brumeA: 0.16,
      pierre: ["#6a6a76", "#44444e"], feuille: ["#141a16", "#1c2620", "#26322a", "#323e34"], tronc: "#2a2420", poussiere: "#4a4a44" },
    lac:      { sol: ["#244a2e", "#2c5636", "#36643e"], deco: "herbe", chemin: ["#8a7a58", "#9a8a66", "#746448"], liq: "eau",
      nuit: "4,16,30", sombre: 0.5, teinte: "#40a0b0", meteo: ["lucioles"], brume: "200,220,240", brumeA: 0.06,
      pierre: ["#6a7480", "#444c56"], feuille: ["#1a3a26", "#265034", "#346a42", "#4a8456"], tronc: "#4a3a2a", poussiere: "#8a7a58" },
    enchante: { sol: ["#211c40", "#2a2350", "#352c62"], deco: "mousseLumineuse", chemin: ["#3e3660", "#4c4474", "#30294c"], liq: "magie",
      nuit: "16,4,30", sombre: 0.6, teinte: "#b070e0", meteo: ["spores"], brume: "180,140,240", brumeA: 0.07,
      pierre: ["#6a5a90", "#423860"], feuille: ["#24124a", "#3a1e6e", "#5a2e9a", "#8a5ad0"], tronc: "#2a1e3a", poussiere: "#8a7ac0" },
    jardin:   { sol: ["#336a2c", "#3c7834", "#46863c"], deco: "gazon", chemin: ["#a69a86", "#b8ac96", "#8e8472"], liq: "eau",
      nuit: "26,12,26", sombre: 0.42, teinte: "#f090b0", meteo: ["petales"], nuages: 1, pierre: ["#b0aaa0", "#7a766e"],
      feuille: ["#1e4a1e", "#2a6228", "#3a7a34", "#5a9a48"], tronc: "#4a3222", poussiere: "#b8ac96" },
    desert:   { sol: ["#c0945a", "#cfa468", "#ddb678"], deco: "sable", chemin: ["#a87e4a", "#b88c56", "#946c3c"], liq: "oasis",
      nuit: "44,20,4", sombre: 0.3, teinte: "#ffa040", meteo: ["sable"], nuages: 1, pierre: ["#c08a5a", "#8a5a36"],
      feuille: ["#2a5a22", "#3a7a2a", "#4e9a36", "#6aba44"], tronc: "#7a5a32", empreintes: 1, poussiere: "#e0c090" },
    archipel: { sol: ["#2e5a2c", "#386a34", "#447a3c"], deco: "herbe", chemin: ["#d4bc84", "#e2cc94", "#bca870"], liq: "mer",
      nuit: "4,18,36", sombre: 0.38, teinte: "#40c0e0", meteo: ["oiseaux"], nuages: 1, pierre: ["#8a8070", "#5a5246"],
      feuille: ["#1e5a26", "#2a7430", "#3a9038", "#56aa48"], tronc: "#8a6a42", plage: ["#cfb67e", "#e2cc94", "#ecdaa8"], empreintes: 1, poussiere: "#e2cc94" },
    volcan:   { sol: ["#1c1818", "#252020", "#302826"], deco: "basalte", chemin: ["#3a3432", "#4a4240", "#2c2826"], liq: "lave",
      nuit: "26,4,0", sombre: 0.6, teinte: "#ff5010", meteo: ["braises", "cendres"], pierre: ["#3e3838", "#1e1a1a"],
      feuille: ["#140e0c", "#1e1614", "#2a1e1a", "#ff6010"], tronc: "#140c0a", poussiere: "#6a6260" },
    lande:    { sol: ["#3a3036", "#463a40", "#54464c"], deco: "bruyere", chemin: ["#5a4a40", "#6a584c", "#483a32"], liq: "sombre",
      nuit: "18,12,26", sombre: 0.48, teinte: "#b090c0", meteo: ["vent"], nuages: 1, brume: "170,160,180", brumeA: 0.06,
      pierre: ["#8a8690", "#5a5660"], feuille: ["#2a3020", "#3a4228", "#4a5432", "#5e683e"], tronc: "#3a2a22", poussiere: "#6a584c" },
    automne:  { sol: ["#4a3018", "#5a3a1c", "#6a4622"], deco: "feuilles", chemin: ["#6a4a2a", "#7a5834", "#563a20"], liq: "eau",
      nuit: "30,12,4", sombre: 0.44, teinte: "#f08030", meteo: ["feuillesAutomne"], pierre: ["#7a6a5a", "#4e4236"],
      feuille: ["#6a1a0c", "#a0300e", "#d0561a", "#f08a2a"], tronc: "#3a2414", poussiere: "#8a5a2a" },
    citadelle:{ sol: ["#4a4a54", "#55555f", "#62626c"], deco: "dalles", chemin: ["#7a1a1a", "#9a2a2a", "#5a1010"], tapis: 1, liq: "sombre",
      nuit: "8,10,20", sombre: 0.6, teinte: "#7080b0", meteo: ["pluie"], pierre: ["#6a6a76", "#3e3e48"],
      feuille: ["#1a3a1e", "#265028", "#346a34", "#4a8444"], tronc: "#3a2a1e", poussiere: "#6a6a72" },
  };
  const univers = b => U[b] || U.village;

  /* ------------------------------------------------------------------ outils */
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  function hash2(x, y, s) {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 2246822519);
    h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function bruit(x, y, s) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
  const bayer = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function ligne(g, x0, y0, x1, y1, col, ep) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) {
      const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n);
      g.r(x - (ep >> 1), y, ep, 1, col);
    }
  }
  /* Masse arrondie ombrée (feuillage, rocher) : éclairée en haut à gauche, tramée. */
  function masse(g, cx, cy, rx, ry, cols, graine, festons) {
    const n = cols.length;
    for (let y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++) for (let x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++) {
      const dx = (x - cx) / rx, dy = (y - cy) / ry, ang = Math.atan2(dy, dx);
      const bord = 1 + (festons || 0) * Math.sin(ang * 7 + graine) + (festons || 0) * 0.6 * Math.sin(ang * 13 + graine * 2);
      if (dx * dx + dy * dy > bord * bord) continue;
      const l = -dx * 0.55 - dy * 0.75 + (hash2(x, y, graine) - 0.5) * 0.35;
      let i = Math.floor((l + 1.1) / 2.2 * n + bayer(x, y) - 0.5);
      g.p(x, y, cols[Math.max(0, Math.min(n - 1, i))]);
    }
  }

  /* ------------------------------------------------------------------ objets en relief */
  const cacheObj = {};
  function objet(genre, u, v) {
    const cle = genre + "|" + u.nom + "|" + v;
    if (cacheObj[cle]) return cacheObj[cle];
    const rnd = mulberry32(hash2(v, genre.length, 77) * 1e9);
    const F = u.feuille, P = u.pierre, TR = u.tronc;
    let g, ax, ay, balance = 0, haut = 0;
    const grille = (w, h) => { g = new Grille(w, h); ax = w / 2; ay = h - 1; };
    switch (genre) {
      case "feuillu": case "chene": case "cerisier": case "arbreAutomne": case "arbreMagique": case "feuilluLierre": case "bouleau": {
        const grand = genre === "chene";
        grille(32, grand ? 40 : 36);
        let cols = F.slice(0, 4);
        if (genre === "cerisier") cols = ["#7a2a4a", "#b04a72", "#e07aa0", "#ffb8d0"];
        if (genre === "arbreAutomne") cols = [["#6a1a0c", "#a0300e", "#d0561a", "#f08a2a"], ["#7a3a08", "#b0620e", "#e0961a", "#ffc23a"], ["#5a1410", "#8a2014", "#c03a1e", "#e86a3a"]][v % 3];
        const tronc = genre === "bouleau" ? "#e0dcd0" : TR, H = g.h;
        g.r(14, H - 13, 4, 12, tronc); g.r(16, H - 13, 2, 12, teinte(tronc, -0.25));
        g.p(13, H - 2, tronc); g.p(18, H - 2, teinte(tronc, -0.25));
        if (genre === "bouleau") for (let y = H - 12; y < H - 1; y += 3) g.r(14 + (y % 2), y, 2, 1, "#2a2420");
        const r = grand ? 14 : genre === "bouleau" ? 10 : 12 + (v % 2);
        masse(g, 16, H - 13 - r * 0.75, r, r * 0.85, cols, v * 3 + 1, 0.07);
        if (genre === "arbreMagique") for (let i = 0; i < 6; i++) g.r(8 + (rnd() * 16 | 0), H - 26 + (rnd() * 12 | 0), 2, 2, i % 2 ? "#7af0ff" : "#ff9af0");
        if (genre === "feuilluLierre") for (let i = 0; i < 5; i++) g.r(14 + (i % 2) * 2, H - 12 + i * 2, 1, 2, "#3a6a2a");
        if (genre === "cerisier") for (let i = 0; i < 5; i++) g.p(10 + (rnd() * 14 | 0), H - 4 + (rnd() * 3 | 0), "#f0a0c0");
        balance = 0.55; haut = 1; break;
      }
      case "saule": {
        grille(34, 38); const H = 38;
        g.r(15, H - 14, 4, 13, TR); g.r(17, H - 14, 2, 13, teinte(TR, -0.25));
        masse(g, 17, H - 24, 13, 9, F, v + 5, 0.05);
        for (let x = 5; x < 30; x += 2) { const l = 6 + (hash2(x, v, 3) * 9 | 0); g.r(x, H - 20, 1, l, x % 4 ? F[1] : F[2]); }
        balance = 0.5; haut = 1; break;
      }
      case "topiaire": {
        grille(18, 26); g.r(6, 19, 6, 6, "#7a4a2a"); g.r(5, 19, 8, 1, "#9a6a3a"); g.r(8, 15, 2, 4, TR);
        masse(g, 9, 9, 7, 7, F, v + 2, 0); break;
      }
      case "arbreMort": case "arbreCalcine": case "arbreGivre": case "arbreVent": case "arbreMarais": {
        grille(32, 38); const H = 38;
        const col = genre === "arbreGivre" ? "#5a5058" : genre === "arbreCalcine" ? "#120a08" : genre === "arbreMarais" ? "#2a2418" : "#2e2622";
        const pente = genre === "arbreVent" ? 0.45 : 0;
        const branche = (x, y, ang, len, ep, prof) => {
          const x1 = x + Math.cos(ang) * len, y1 = y + Math.sin(ang) * len;
          ligne(g, x, y, x1, y1, col, ep);
          if (genre === "arbreGivre" && ep <= 1) g.p(Math.round(x1), Math.round(y1) - 1, "#f0f6ff");
          if (prof <= 0) return;
          branche(x1, y1, ang - 0.5 + (rnd() - 0.5) * 0.5 + pente * 0.3, len * 0.72, Math.max(1, ep - 1), prof - 1);
          branche(x1, y1, ang + 0.45 + (rnd() - 0.5) * 0.5 + pente * 0.3, len * 0.68, Math.max(1, ep - 1), prof - 1);
        };
        g.r(14, H - 10, 4, 9, col);
        branche(16, H - 9, -Math.PI / 2 + pente, 9, 3, 3);
        if (genre === "arbreMarais") { for (let x = 8; x < 26; x += 3) g.r(x, H - 22 + (x % 5), 1, 5 + (x % 4), "#4a5a2a"); g.r(11, H - 2, 3, 1, col); g.r(18, H - 2, 3, 1, col); }
        if (genre === "arbreCalcine") for (let i = 0; i < 4; i++) g.p(10 + (rnd() * 12 | 0), H - 8 - (rnd() * 18 | 0), "#ff5a10");
        if (genre === "arbreVent") masse(g, 22, H - 25, 7, 4, F, v + 9, 0.1);
        balance = genre === "arbreVent" ? 0.6 : 0.3; haut = 1; break;
      }
      case "sapin": case "sapinNeige": case "cypres": {
        const etroit = genre === "cypres";
        grille(etroit ? 14 : 24, etroit ? 38 : 40); const W = g.w, H = g.h;
        g.r(W / 2 - 1, H - 5, 2, 4, TR);
        const cols = genre === "cypres" ? ["#0c1a14", "#142a1e", "#1e3a28"] : F.slice(0, 3);
        for (let j = 0; j < H - 5; j++) {
          const w = etroit ? Math.min(12, 2 + Math.floor(Math.sin(Math.PI * j / (H - 5)) * 11)) : 2 + Math.floor(j * 0.62) - (j % 7 === 6 ? 3 : 0);
          const x0 = Math.round(W / 2 - w / 2);
          for (let i = 0; i < w; i++) {
            const l = (w / 2 - i) / Math.max(1, w / 2) * 0.6 + (hash2(i, j, v) - 0.5) * 0.4;
            g.p(x0 + i, j + 1, cols[l > 0.25 ? 2 : l > -0.25 ? 1 : 0]);
          }
          if (genre === "sapinNeige" && j % 7 === 0 && j > 0) for (let i = 1; i < w - 1; i++) g.p(x0 + i, j + 1, i % 3 ? "#f0f6ff" : "#c8d8ec");
        }
        if (genre === "sapinNeige") g.r(W / 2 - 1, 1, 2, 2, "#ffffff");
        balance = 0.45; haut = 1; break;
      }
      case "palmier": {
        grille(34, 42); const H = 42, pc = rnd() < 0.5 ? 1 : -1;
        for (let j = 0; j < 22; j++) { const x = 16 + Math.round(pc * Math.pow(j / 22, 2) * 5); g.r(x, H - 2 - j, 3, 1, j % 3 ? TR : teinte(TR, -0.3)); }
        const cx = 17 + pc * 5, cy = H - 25;
        [[-1, -0.15], [1, -0.15], [-0.75, 0.55], [0.75, 0.55], [-0.2, -0.9], [0.3, 0.9]].forEach(([dx, dy], k) => {
          for (let i = 0; i < 12; i++) {
            const x = Math.round(cx + dx * i * 1.15), y = Math.round(cy + dy * i * 0.9 + (i * i) * 0.06);
            g.r(x, y, 2, 1, F[1 + (k % 2)]); if (i % 2) g.p(x, y + 1, F[0]);
          }
        });
        g.r(cx - 1, cy - 1, 3, 3, "#5a3a1a");
        balance = 0.6; haut = 1; break;
      }
      case "cactus": {
        grille(16, 28); const C = ["#2a5a2a", "#3a7a34", "#5a9a48"];
        g.r(6, 3, 5, 24, C[1]); g.r(6, 3, 1, 24, C[0]); g.r(9, 4, 1, 22, C[2]); g.r(7, 2, 3, 1, C[1]);
        if (v % 2 === 0) { g.r(2, 10, 2, 8, C[1]); g.r(2, 17, 4, 2, C[1]); g.r(2, 10, 1, 8, C[0]); }
        g.r(11, 8, 2, 7, C[1]); g.r(10, 14, 3, 2, C[1]); g.r(12, 8, 1, 7, C[2]);
        for (let y = 5; y < 25; y += 4) g.p(8, y, "#e8e0a0");
        if (v % 3 === 1) g.r(7, 0, 3, 2, "#e85a8a");
        break;
      }
      case "champiGeant": {
        grille(26, 32); g.r(10, 16, 6, 15, "#d8cce8"); g.r(14, 16, 2, 15, "#a898c0");
        masse(g, 13, 12, 12, 7, ["#5a1a7a", "#8a2aa8", "#b84ad0", "#e080f0"], v + 4, 0);
        g.r(2, 13, 22, 2, "#3a0e50");
        [[7, 8], [14, 6], [18, 10], [10, 11]].forEach(([x, y]) => g.r(x, y, 2, 2, "#f0d8ff"));
        haut = 1; break;
      }
      case "obsidienne": {
        grille(16, 32);
        for (let j = 0; j < 30; j++) { const w = 2 + Math.floor(j * 0.35); g.r(8 - (w >> 1), j + 1, w, 1, j % 5 === 0 ? "#2a1a3a" : "#120c18"); }
        for (let j = 4; j < 28; j += 3) g.p(8 - (j >> 3), j, "#8a5ac0");
        haut = 1; break;
      }
      case "rocher": {
        grille(20, 18);
        const cols = [teinte(P[1], -0.2), P[1], P[0], teinte(P[0], 0.2)];
        masse(g, 10, 10, 8 + (v % 2), 6 + (v % 3 === 0 ? 1 : 0), cols, v + 11, 0.12);
        if (u.nom === "neige") masse(g, 9, 6, 6, 2.5, ["#c8d8ec", "#eef4fc", "#ffffff"], v, 0.1);
        if (u.nom === "foret" || u.nom === "ruines" || u.nom === "marais") for (let i = 0; i < 6; i++) g.p(5 + (rnd() * 9 | 0), 5 + (rnd() * 3 | 0), "#3e6a2a");
        if (u.nom === "enchante") { g.r(8, 3, 2, 5, "#7af0ff"); g.p(9, 2, "#e8ffff"); }
        if (u.nom === "volcan") for (let i = 0; i < 3; i++) g.p(6 + (rnd() * 8 | 0), 8 + (rnd() * 6 | 0), "#ff6a10");
        break;
      }
      case "colonne": {
        grille(16, 36); const H = 36, c = P[0], cd = P[1], hauteur = 18 + (v % 3) * 5;
        g.r(2, H - 4, 12, 3, cd); g.r(3, H - 5, 10, 1, c);
        g.r(4, H - 5 - hauteur, 8, hauteur, c); g.r(9, H - 5 - hauteur, 3, hauteur, cd);
        for (let x = 5; x < 11; x += 2) g.r(x, H - 4 - hauteur, 1, hauteur - 1, teinte(c, -0.12));
        for (let i = 0; i < 4; i++) g.efface(4 + (rnd() * 7 | 0), H - 5 - hauteur + (rnd() * 3 | 0));
        g.r(4, H - 6 - hauteur, 2, 1, c); g.r(8, H - 7 - hauteur, 3, 2, c);
        g.r(4, H - 10, 2, 4, "#3e6a2a"); g.p(5, H - 13, "#3e6a2a");
        haut = 1; break;
      }
      case "menhir": {
        grille(16, 32);
        for (let j = 0; j < 28; j++) { const w = 7 + Math.round(Math.sin(j / 28 * Math.PI) * 3); g.r(8 - (w >> 1), j + 3, w, 1, j % 6 ? P[0] : teinte(P[0], -0.1)); g.r(8 + (w >> 1) - 2, j + 3, 2, 1, P[1]); }
        [[6, 10], [7, 16], [5, 22]].forEach(([x, y]) => g.r(x, y, 3, 1, "#6a8ad0"));
        g.r(5, 28, 4, 2, "#3e5a2a"); haut = 1; break;
      }
      case "statue": {
        grille(18, 34); const H = 34;
        g.r(3, H - 6, 12, 5, P[1]); g.r(3, H - 6, 12, 1, P[0]);
        g.r(6, H - 18, 6, 12, P[0]); g.r(10, H - 18, 2, 12, P[1]);
        g.r(6, H - 24, 6, 6, P[0]); g.r(7, H - 22, 4, 1, P[1]); g.r(5, H - 25, 8, 2, P[0]);
        g.r(13, H - 28, 1, 16, "#9a9aa6"); g.r(12, H - 16, 3, 1, P[1]);
        g.r(3, H - 17, 3, 8, P[1]); haut = 1; break;
      }
      case "tombe": {
        grille(16, 22); const H = 22, c = P[0], cd = P[1], k = v % 3;
        if (k === 0) { g.r(3, H - 15, 10, 13, c); g.r(4, H - 16, 8, 1, c); g.r(10, H - 15, 3, 13, cd); g.r(5, H - 12, 5, 1, cd); g.r(5, H - 10, 4, 1, cd); }
        else if (k === 1) { g.r(7, H - 18, 3, 16, c); g.r(3, H - 14, 11, 3, c); g.r(9, H - 18, 1, 16, cd); }
        else { g.r(5, H - 20, 6, 18, c); g.r(6, H - 21, 4, 1, c); g.r(9, H - 20, 2, 18, cd); g.r(7, H - 12, 2, 3, "#2a2a32"); }
        g.r(2, H - 2, 12, 1, "#16180f"); g.r(3, H - 3, 3, 1, "#3e5a2a"); haut = 0; break;
      }
      case "cristal": {
        grille(18, 26); const C = ["#4a7aa8", "#7ab0dc", "#b8e0fa", "#ffffff"];
        [[9, 2, 4, 22], [4, 9, 3, 15], [13, 8, 3, 16]].forEach(([x, y, w, h]) => {
          g.r(x, y + 1, w, h, C[1]); g.r(x, y + 1, 1, h, C[2]); g.r(x + w - 1, y + 1, 1, h, C[0]); g.r(x + 1, y, w - 2, 1, C[3]);
        });
        g.r(3, 24, 13, 1, "#8aa0bc"); haut = 1; break;
      }
      case "brasero": {
        grille(16, 18); g.r(3, 5, 10, 4, "#3a3a42"); g.r(4, 9, 8, 1, "#2a2a30"); g.r(4, 4, 8, 1, "#5a5a66");
        g.r(4, 10, 1, 7, "#2a2a30"); g.r(11, 10, 1, 7, "#2a2a30"); g.r(7, 10, 2, 6, "#2a2a30");
        g.r(5, 3, 6, 2, "#3a1a0a"); break;
      }
      case "haie": {
        grille(16, 24); const C = [F[0], F[1], F[2], F[3]];
        g.r(0, 8, 16, 15, C[1]); g.r(0, 18, 16, 5, C[0]);
        for (let i = 0; i < 18; i++) g.r(rnd() * 14 | 0, 8 + (rnd() * 12 | 0), 2, 2, i % 3 ? C[2] : C[0]);
        g.r(0, 6, 16, 3, C[2]); for (let x = 0; x < 16; x += 3) g.p(x + 1, 5, C[3]);
        if (u.nom === "jardin" && v % 4 === 0) [[3, 10], [10, 14], [6, 17]].forEach(([x, y]) => g.r(x, y, 2, 2, "#f0a0c0"));
        haut = 0; break;
      }
      case "cloture": {
        grille(16, 16); g.r(0, 6, 16, 2, "#7a5a3a"); g.r(0, 11, 16, 2, "#6a4a2e");
        g.r(2, 3, 3, 12, "#8a6a42"); g.r(11, 3, 3, 12, "#8a6a42"); g.r(2, 3, 3, 1, "#a8885a"); g.r(11, 3, 3, 1, "#a8885a"); break;
      }
      case "grille": {
        grille(16, 20); g.r(0, 5, 16, 1, "#2a2a30"); g.r(0, 15, 16, 1, "#2a2a30");
        for (let x = 1; x < 16; x += 3) { g.r(x, 3, 1, 15, "#1e1e24"); g.p(x, 2, "#5a5a66"); } break;
      }
      case "panneau": {   // panneau de bois planté devant chaque lieu
        grille(16, 20); const B = u.nom === "neige" ? ["#6a4a30", "#845e3c", "#46301e"] : ["#7a5a3a", "#9a7448", "#4a3020"];
        g.r(7, 9, 2, 10, B[2]); g.r(2, 3, 12, 8, B[0]); g.r(2, 3, 12, 1, B[1]); g.r(2, 10, 12, 1, B[2]);
        for (let y = 5; y < 10; y += 2) g.r(4, y, 7 - (y % 3), 1, "#2a1a10");
        if (u.nom === "neige") g.r(2, 2, 12, 1, "#ffffff");
        break;
      }
      case "roseau": {
        grille(14, 18);
        for (let i = 0; i < 5; i++) { const x = 2 + i * 2 + (i % 2), h = 10 + (hash2(i, v, 5) * 6 | 0); g.r(x, 17 - h, 1, h, "#4a5a24"); g.r(x, 17 - h - 3, 1, 4, "#6a4a26"); }
        balance = 1; break;
      }
      case "ble": {
        grille(16, 16);
        for (let i = 0; i < 6; i++) { const x = 1 + i * 2.6 | 0, h = 9 + (hash2(i, v, 9) * 4 | 0); g.r(x, 15 - h, 1, h, "#a8883a"); g.r(x, 15 - h - 2, 2, 3, "#e0c058"); g.p(x + 1, 15 - h - 3, "#f0d878"); }
        balance = 1; break;
      }
      default: grille(16, 16);
    }
    g.contour("#0c0a10");
    const cv = document.createElement("canvas"); g.peindre(cv, 1);
    return (cacheObj[cle] = { cv, ax, ay, balance, haut });
  }

  function genreObjet(b, t, h, presEau) {
    switch (t) {
      case ARBRE: return { village: "feuillu", foret: "chene", montagne: "bouleau", ruines: "feuilluLierre", marais: "arbreMarais", neige: "arbreGivre",
        cimetiere: "arbreMort", lac: "saule", enchante: "arbreMagique", jardin: h < 0.5 ? "cerisier" : "feuillu", desert: presEau ? "palmier" : "cactus",
        archipel: "palmier", volcan: "arbreCalcine", lande: "arbreVent", automne: "arbreAutomne", citadelle: "topiaire" }[b] || "feuillu";
      case SAPIN: return { neige: "sapinNeige", enchante: "champiGeant", volcan: "obsidienne", cimetiere: "cypres", desert: "cactus", archipel: "palmier",
        marais: "cypres", jardin: "cypres", citadelle: "cypres", automne: h < 0.5 ? "sapin" : "arbreAutomne" }[b] || "sapin";
      case ROCHER: return "rocher";
      case TOMBE: return "tombe";
      case RUINE: return { lande: "menhir", citadelle: "statue", jardin: "statue" }[b] || "colonne";
      case CRISTAL: return "cristal";
      case BRASERO: return "brasero";
      case HAIE: return "haie";
      case CLOTURE: return b === "cimetiere" || b === "citadelle" ? "grille" : "cloture";
      case ROSEAU: return "roseau";
      case BLE: return "ble";
      case PANNEAU: return "panneau";
    }
    return null;
  }

  /* ------------------------------------------------------------------ peinture d'une carte */
  function peindre(m, W, H) {
    const b = m.def.biome, u = Object.assign({ nom: b }, univers(b)), L = LIQ[u.liq] || LIQ.eau;
    m.u = u; m.fumees = [];
    const carte = m.carte, gs = hash2(b.length, b.charCodeAt(0), 3) * 1e6 | 0;
    const get = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? -1 : carte[y * W + x];
    const liquide = v => v === EAU || v === PONT;
    const fond = document.createElement("canvas"); fond.width = W * T; fond.height = H * T;
    const c = fond.getContext("2d");
    const img = c.createImageData(W * T, H * T), d = img.data;
    const SOL = u.sol.map(rgb), CH = u.chemin.map(rgb), LF = L.fond.map(rgb), LB = rgb(L.bord), LE = rgb(L.ecume), LR = rgb(L.rive);
    const PL = u.plage ? u.plage.map(rgb) : null;
    const organique = !u.planches && !u.tapis;
    // proximité de l'eau (plage, palmiers)
    const presEau = (x, y, r) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (get(x + i, y + j) === EAU) return true; return false; };
    const plage = new Uint8Array(W * H);
    if (PL) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (get(x, y) !== EAU && presEau(x, y, 1)) plage[y * W + x] = 1;

    for (let py = 0; py < H * T; py++) {
      const ty = py >> 4, ly = py & 15;
      for (let px = 0; px < W * T; px++) {
        const tx = px >> 4, lx = px & 15, v = carte[ty * W + tx];
        let col, arrondi = -1;
        if (v !== EAU && v !== PONT && v !== -1) {
          const lq = (i, j) => { const w = get(tx + i, ty + j); return w === EAU; };
          const R = 7;
          if (lx < R && ly < R && lq(0, -1) && lq(-1, 0)) arrondi = Math.hypot(R - lx, R - ly) - R;
          else if (lx > 15 - R && ly < R && lq(0, -1) && lq(1, 0)) arrondi = Math.hypot(lx - 15 + R, R - ly) - R;
          else if (lx < R && ly > 15 - R && lq(0, 1) && lq(-1, 0)) arrondi = Math.hypot(R - lx, ly - 15 + R) - R;
          else if (lx > 15 - R && ly > 15 - R && lq(0, 1) && lq(1, 0)) arrondi = Math.hypot(lx - 15 + R, ly - 15 + R) - R;
          if (arrondi + (bruit(px / 3, py / 3, gs + 5) - 0.5) * 1.6 < 0) arrondi = -1;
        }
        if (arrondi >= 0) col = arrondi < 1.5 ? LE : LB;
        else if (v === EAU || v === PONT) {
          // distance au rivage (en pixels), bords irréguliers
          let dist = 9;
          const voi = (i, j) => { const w = get(tx + i, ty + j); return w !== -1 && !liquide(w); };
          if (voi(0, -1)) dist = Math.min(dist, ly); if (voi(0, 1)) dist = Math.min(dist, 15 - ly);
          if (voi(-1, 0)) dist = Math.min(dist, lx); if (voi(1, 0)) dist = Math.min(dist, 15 - lx);
          if (voi(-1, -1)) dist = Math.min(dist, Math.hypot(lx, ly)); if (voi(1, -1)) dist = Math.min(dist, Math.hypot(15 - lx, ly));
          if (voi(-1, 1)) dist = Math.min(dist, Math.hypot(lx, 15 - ly)); if (voi(1, 1)) dist = Math.min(dist, Math.hypot(15 - lx, 15 - ly));
          dist += (bruit(px / 3, py / 3, gs + 5) - 0.5) * 2.4;
          if (dist < 1.2) col = LR; else if (dist < 2.2) col = LE; else if (dist < 4.5) col = LB;
          else { const n = bruit(px / 22, py / 22, gs + 9) * 0.7 + bruit(px / 7, py / 7, gs + 10) * 0.3; col = LF[Math.max(0, Math.min(2, Math.floor(n * 2.6 + bayer(px, py) - 0.3)))]; }
        } else {
          let chemin = v === CHEMIN && organique;
          if (organique) {
            const h = hash2(px, py, gs);
            if (chemin) {
              const bordNon = (i, j) => { const w = get(tx + i, ty + j); return w !== -1 && w !== CHEMIN && w !== PAVE && w !== PONT && w !== SCEAU; };
              if ((lx < 2 && bordNon(-1, 0)) || (lx > 13 && bordNon(1, 0)) || (ly < 2 && bordNon(0, -1)) || (ly > 13 && bordNon(0, 1))) chemin = h > 0.45;
            } else if (v === HERBE || v === HERBE2 || v === FLEUR) {
              if ((lx < 1 && get(tx - 1, ty) === CHEMIN) || (lx > 14 && get(tx + 1, ty) === CHEMIN) || (ly < 1 && get(tx, ty - 1) === CHEMIN) || (ly > 14 && get(tx, ty + 1) === CHEMIN)) chemin = h < 0.4;
            }
          }
          if (chemin) { const n = bruit(px / 6, py / 6, gs + 3); col = CH[n + bayer(px, py) * 0.5 > 0.95 ? 1 : n < 0.25 ? 2 : 0]; }
          else {
            const n = bruit(px / 46, py / 46, gs) * 0.62 + bruit(px / 13, py / 13, gs + 1) * 0.38;
            const pal = PL && plage[ty * W + tx] ? PL : SOL;
            col = pal[Math.max(0, Math.min(2, Math.floor(n * 2.9 + bayer(px, py) - 0.45)))];
          }
        }
        const k = (py * W * T + px) * 4; d[k] = col[0]; d[k + 1] = col[1]; d[k + 2] = col[2]; d[k + 3] = 255;
      }
    }
    c.putImageData(img, 0, 0);
    // terre nue : ce que la vue en relief montre sous les murs, les maisons et les falaises, qu'elle dresse elle-même
    m.terre = document.createElement("canvas"); m.terre.width = W * T; m.terre.height = H * T; m.terre.getContext("2d").putImageData(img, 0, 0);

    // ---- détails peints par tuile
    const rnd = mulberry32(gs ^ 4242);
    const px1 = (x, y, col) => { c.fillStyle = col; c.fillRect(x, y, 1, 1); };
    const rect = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    const S = u.sol, P = u.pierre;
    const deco = (X, Y, v, tx, ty) => {
      const r = () => rnd(), sur2 = v === HERBE2;
      switch (u.deco) {
        case "herbe": case "gazon":
          for (let i = 0; i < 5; i++) { const x = X + (r() * 15 | 0), y = Y + (r() * 13 | 0); rect(x, y, 1, 2, i % 2 ? teinte(S[2], 0.12) : S[0]); }
          if (sur2) for (let i = 0; i < 3; i++) { const x = X + 4 + i * 3; rect(x, Y + 8 - (i % 2), 1, 4, teinte(S[2], 0.18)); }
          if (u.deco === "gazon" && ty % 2 === 0) { c.fillStyle = "rgba(255,255,255,.045)"; c.fillRect(X, Y, T, T); }
          break;
        case "mousse":
          for (let i = 0; i < 3; i++) rect(X + (r() * 13 | 0), Y + (r() * 13 | 0), 2, 2, teinte(S[2], 0.1));
          if (sur2) { const x = X + 4, y = Y + 5; rect(x + 3, y, 1, 7, "#2e5a2a"); for (let k = 0; k < 3; k++) { rect(x + 1 - k, y + 1 + k * 2, 3, 1, "#3a6e32"); rect(x + 4, y + 1 + k * 2, 3, 1, "#3a6e32"); } }
          break;
        case "gravier":
          for (let i = 0; i < 6; i++) px1(X + (r() * 16 | 0), Y + (r() * 16 | 0), i % 2 ? teinte(S[2], 0.2) : S[0]);
          if (sur2) for (let i = 0; i < 3; i++) rect(X + 5 + i * 2, Y + 7 - (i % 2), 1, 3, "#5a7a42");
          break;
        case "dallesMousse":
          if (sur2) { rect(X + 1, Y + 2, 7, 5, P[0]); rect(X + 9, Y + 6, 6, 5, P[0]); rect(X + 1, Y + 7, 7, 1, P[1]); rect(X + 9, Y + 11, 6, 1, P[1]); px1(X + 4, Y + 4, "#3e6a2a"); }
          for (let i = 0; i < 3; i++) rect(X + (r() * 14 | 0), Y + (r() * 14 | 0), 1, 2, "#4a6a32");
          break;
        case "boue":
          if (sur2) { rect(X + 3, Y + 6, 9, 4, "#1a1e12"); rect(X + 4, Y + 5, 7, 6, "#1a1e12"); rect(X + 5, Y + 6, 3, 1, "#4a5a3a"); }
          for (let i = 0; i < 3; i++) rect(X + (r() * 14 | 0), Y + (r() * 12 | 0), 1, 3, "#4a5a2a");
          break;
        case "neige":
          for (let i = 0; i < 3; i++) px1(X + (r() * 16 | 0), Y + (r() * 16 | 0), "#ffffff");
          if (sur2) { rect(X + 3, Y + 8, 10, 2, "#eef4fc"); rect(X + 4, Y + 10, 8, 1, "#9aaac0"); }
          break;
        case "herbeMorte":
          for (let i = 0; i < 4; i++) { const x = X + (r() * 14 | 0), y = Y + (r() * 12 | 0); rect(x, y, 1, 3, "#5a5638"); px1(x + 1, y + 1, "#4a4630"); }
          if (sur2 && r() < 0.25) { rect(X + 6, Y + 8, 4, 3, "#c8c0a8"); px1(X + 7, Y + 9, "#2a2620"); px1(X + 9, Y + 9, "#2a2620"); }
          break;
        case "mousseLumineuse":
          for (let i = 0; i < 3; i++) px1(X + (r() * 16 | 0), Y + (r() * 16 | 0), i ? "#4a3a8a" : (r() < 0.5 ? "#7af0ff" : "#d08aff"));
          if (sur2) for (let i = 0; i < 3; i++) rect(X + 3 + i * 4, Y + 9 - (i % 2) * 2, 1, 4, "#5a4ab0");
          break;
        case "sable": {
          const y0 = Y + 4 + ((tx * 7 + ty * 3) % 6);
          for (let x = 0; x < 16; x++) { const y = y0 + Math.round(Math.sin((X + x) / 6 + ty) * 1.2); px1(X + x, y, teinte(S[2], 0.12)); px1(X + x, y + 1, S[0]); }
          if (sur2 && r() < 0.5) { rect(X + 5, Y + 11, 3, 2, P[1]); px1(X + 5, Y + 11, P[0]); }
          break;
        }
        case "basalte":
          for (let i = 0, x = X + (r() * 16 | 0), y = Y + (r() * 16 | 0); i < 7; i++) { px1(x, y, "#0e0b0b"); x += r() < 0.5 ? 1 : -1; y += r() < 0.6 ? 1 : 0; }
          if (sur2 && r() < 0.35) { rect(X + 5, Y + 7, 5, 1, "#ff5a10"); px1(X + 7, Y + 8, "#ffb040"); }
          break;
        case "bruyere":
          for (let i = 0; i < 4; i++) { const x = X + (r() * 14 | 0), y = Y + (r() * 13 | 0); rect(x, y, 2, 2, i % 2 ? "#7a4a8a" : "#5a3a6a"); px1(x, y, "#a070b0"); }
          break;
        case "feuilles":
          for (let i = 0; i < 7; i++) rect(X + (r() * 15 | 0), Y + (r() * 15 | 0), 2, 1, ["#c05a1a", "#e08a2a", "#8a2a10", "#d0a030"][i % 4]);
          break;
        case "dalles":
          rect(X, Y, T, 1, teinte(S[0], -0.2)); rect(X + ((ty % 2) * 8), Y, 1, T, teinte(S[0], -0.2));
          break;
      }
    };
    const DIR4 = [[0, -1], [0, 1], [-1, 0], [1, 0]];
    for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
      const X = tx * T, Y = ty * T, v = get(tx, ty);
      switch (v) {
        case HERBE: case HERBE2: deco(X, Y, v, tx, ty); break;
        case FLEUR: deco(X, Y, HERBE, tx, ty);
          for (let i = 0; i < 4; i++) { const x = X + 2 + (rnd() * 11 | 0), y = Y + 3 + (rnd() * 10 | 0);
            const fl = u.nom === "jardin" ? ["#f0a0c0", "#f0e070", "#ffffff", "#c070f0"] : u.nom === "lande" ? ["#a060c0", "#c080d0"] : ["#c9a227", "#b04a6a", "#e0e0f0"];
            rect(x, y + 1, 1, 2, teinte(S[2], 0.1)); px1(x, y, fl[i % fl.length]); px1(x + 1, y, teinte(fl[i % fl.length], -0.2)); }
          break;
        case CHEMIN:
          if (u.tapis) {
            rect(X, Y, T, T, u.chemin[0]);
            for (let i = 0; i < 4; i++) rect(X + (rnd() * 14 | 0), Y + (rnd() * 14 | 0), 2, 1, u.chemin[1]);
            DIR4.forEach(([i, j]) => { const w = get(tx + i, ty + j); if (w !== CHEMIN && w !== -1) {
              if (j === -1) { rect(X, Y, T, 2, "#c9a227"); rect(X, Y + 2, T, 1, "#5a1010"); } if (j === 1) { rect(X, Y + 14, T, 2, "#c9a227"); }
              if (i === -1) { rect(X, Y, 2, T, "#c9a227"); } if (i === 1) { rect(X + 14, Y, 2, T, "#c9a227"); } } });
          } else if (u.planches) {
            const hor = get(tx - 1, ty) === CHEMIN || get(tx + 1, ty) === CHEMIN;
            for (let k = 0; k < 4; k++) { if (hor) { rect(X + k * 4, Y + 1, 3, 14, k % 2 ? "#6a5238" : "#5a4430"); rect(X + k * 4 + 3, Y + 1, 1, 14, "#2e2418"); }
              else { rect(X + 1, Y + k * 4, 14, 3, k % 2 ? "#6a5238" : "#5a4430"); rect(X + 1, Y + k * 4 + 3, 14, 1, "#2e2418"); } }
          } else for (let i = 0; i < 3; i++) px1(X + (rnd() * 16 | 0), Y + (rnd() * 16 | 0), i ? u.chemin[2] : u.chemin[1]);
          break;
        case PAVE: {
          const p0 = u.nom === "citadelle" ? S[1] : P[0], p1 = u.nom === "citadelle" ? S[0] : P[1];
          rect(X, Y, T, T, teinte(p1, -0.35));
          for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) {
            const x = X + i * 8 + (j % 2) * 4 - (j % 2 && i === 1 ? 0 : 0), w = 7;
            rect(x + 1, Y + j * 4 + 1, w - 1, 3, rnd() < 0.5 ? p0 : teinte(p0, -0.08)); rect(x + 1, Y + j * 4 + 1, w - 1, 1, teinte(p0, 0.1));
          }
          if (u.nom === "citadelle" && rnd() < 0.08) { c.fillStyle = "rgba(120,140,170,.35)"; c.fillRect(X + 3, Y + 6, 8, 4); }
          break;
        }
        case PONT: {
          const hor = get(tx - 1, ty) === PONT || get(tx + 1, ty) === PONT || (get(tx - 1, ty) !== EAU && get(tx + 1, ty) !== EAU && get(tx, ty - 1) === EAU);
          const bois = u.liq === "lave" ? ["#4a4240", "#3a3432", "#1e1a1a"] : u.liq === "glace" ? ["#8a7a6a", "#7a6a5a", "#4a3e32"] : ["#6a4a30", "#5a3e28", "#2e2018"];
          for (let k = 0; k < 4; k++) {
            if (hor) { rect(X + k * 4, Y + 1, 3, 14, bois[k % 2]); rect(X + k * 4 + 3, Y + 1, 1, 14, bois[2]); }
            else { rect(X + 1, Y + k * 4, 14, 3, bois[k % 2]); rect(X + 1, Y + k * 4 + 3, 14, 1, bois[2]); }
          }
          if (hor) { rect(X, Y, T, 1, bois[2]); rect(X, Y + 15, T, 1, bois[2]); } else { rect(X, Y, 1, T, bois[2]); rect(X + 15, Y, 1, T, bois[2]); }
          if (u.liq === "glace") for (let i = 0; i < 3; i++) rect(X + (rnd() * 13 | 0), Y + (rnd() * 13 | 0), 3, 1, "#eef4fc");
          break;
        }
        case EAU:
          if (u.liq === "glace") for (let i = 0, x = X + (rnd() * 16 | 0), y = Y + (rnd() * 16 | 0); i < 6; i++) { px1(x, y, "#6a90b0"); x += rnd() < 0.5 ? 1 : 0; y += rnd() < 0.5 ? 1 : -1; }
          if (u.liq === "marais" && rnd() < 0.2) { rect(X + 4, Y + 5, 6, 4, "#3a6a2a"); rect(X + 5, Y + 4, 4, 1, "#3a6a2a"); px1(X + 8, Y + 6, "#1a2614"); if (rnd() < 0.4) px1(X + 6, Y + 5, "#f0e0f0"); }
          break;
        case MARAIS:
          rect(X + 2, Y + 3, 12, 9, "#1e2a16"); rect(X + 1, Y + 5, 14, 5, "#1e2a16");
          for (let i = 0; i < 3; i++) rect(X + 2 + (rnd() * 10 | 0), Y + 4 + (rnd() * 6 | 0), 3, 1, "#3a4a24");
          px1(X + 8, Y + 6, "#5a6a30");
          break;
        case FALAISE: {
          const dessus = get(tx, ty - 1) !== FALAISE, dessous = get(tx, ty + 1) !== FALAISE;
          rect(X, Y, T, T, P[1]);
          for (let j = 2; j < 16; j += 4) rect(X, Y + j, T, 1, teinte(P[1], -0.25));
          for (let i = 0; i < 3; i++) rect(X + (rnd() * 13 | 0), Y + 2 + (rnd() * 12 | 0), 2, 2, P[0]);
          if (dessus) { rect(X, Y, T, 4, P[0]); rect(X, Y + 4, T, 1, teinte(P[0], 0.15)); if (u.nom === "neige") rect(X, Y, T, 3, "#eef4fc"); if (u.nom === "foret" || u.nom === "montagne") rect(X + 2, Y, 10, 2, "#3e6a2a"); }
          if (dessous) { c.fillStyle = "rgba(0,0,0,.35)"; c.fillRect(X, Y + 13, T, 3); }
          break;
        }
        case MUR: case FENETRE:
          if (u.nom === "citadelle") {
            const face = get(tx, ty + 1) !== MUR, cret = get(tx, ty - 1) !== MUR;
            if (face) {
              rect(X, Y, T, T, P[1]);
              for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) rect(X + i * 8 + (j % 2) * 4 + 1, Y + j * 4 + 1, 6, 3, rnd() < 0.5 ? P[0] : teinte(P[0], -0.08));
              if ((tx * 7 + ty) % 9 === 0) { rect(X + 6, Y + 3, 4, 7, "#0a0a10"); rect(X + 7, Y + 2, 2, 1, "#0a0a10"); }
              else if ((tx * 5 + ty * 3) % 6 === 2) {
                rect(X + 4, Y, 8, 13, "#8a1a1a"); rect(X + 4, Y, 8, 1, "#c9a227"); rect(X + 4, Y + 13, 3, 2, "#8a1a1a"); rect(X + 9, Y + 13, 3, 2, "#8a1a1a");
                rect(X + 7, Y + 4, 2, 5, "#e6c35c"); rect(X + 6, Y + 5, 4, 1, "#e6c35c"); rect(X + 11, Y + 1, 1, 12, "#5a1010");
              }
              c.fillStyle = "rgba(0,0,0,.3)"; c.fillRect(X, Y + 14, T, 2);
            } else {
              rect(X, Y, T, T, teinte(P[0], 0.06)); rect(X, Y + 7, T, 1, teinte(P[1], 0)); rect(X + (ty % 2) * 8, Y, 1, T, P[1]);
            }
            if (cret) { for (let i = 0; i < 4; i += 2) { rect(X + i * 4, Y, 4, 4, teinte(P[0], 0.15)); rect(X + i * 4, Y + 3, 4, 1, P[1]); } }
          } else {
            // colombages du village
            rect(X, Y, T, T, "#c8b48a"); rect(X, Y, T, 2, "#4a2e1a"); rect(X, Y + 14, T, 2, "#4a2e1a"); rect(X, Y, 2, T, "#4a2e1a"); rect(X + 14, Y, 2, T, "#4a2e1a");
            for (let i = 0; i < 12; i++) px1(X + 2 + i, Y + 2 + i, "#5a3a22");
            if (v === FENETRE) { rect(X + 3, Y + 3, 10, 9, "#2a1a10"); rect(X + 4, Y + 4, 8, 7, "#f0a83a"); rect(X + 7, Y + 4, 1, 7, "#7a4a1a"); rect(X + 4, Y + 7, 8, 1, "#7a4a1a"); }
            else if (get(tx - 1, ty) === FENETRE) { rect(X + 4, Y + 3, 8, 13, "#3a2414"); rect(X + 5, Y + 4, 6, 12, "#5a3a22"); px1(X + 9, Y + 10, "#e6c35c"); }
          }
          break;
        case TOIT: {
          const haut = get(tx, ty - 1) !== TOIT, bas = get(tx, ty + 1) !== TOIT;
          rect(X, Y, T, T, "#5a1e18");
          for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) { const x = X + i * 4 - (j % 2) * 2; rect(x, Y + j * 4, 3, 3, j % 2 ? "#6e2820" : "#7a2e24"); rect(x, Y + j * 4 + 3, 4, 1, "#3a120e"); }
          if (haut) { rect(X, Y, T, 2, "#8a3a2a"); rect(X, Y + 2, T, 1, "#3a120e"); }
          if (bas) { c.fillStyle = "rgba(0,0,0,.35)"; c.fillRect(X, Y + 14, T, 2); }
          if (haut && get(tx + 1, ty) !== TOIT) { rect(X + 9, Y - 4, 5, 8, "#4a4450"); rect(X + 9, Y - 4, 5, 1, "#6a6470"); rect(X + 10, Y - 4, 3, 1, "#1a1418"); m.fumees.push({ x: tx + 0.72, y: ty - 0.2, sol: ty + 3 }); }
          break;
        }
        case SCEAU:
          rect(X, Y, T, T, "#120a1e"); rect(X + 1, Y + 1, 14, 14, "#2a1650");
          rect(X + 7, Y + 2, 2, 12, "#c79bff"); rect(X + 3, Y + 7, 10, 2, "#c79bff"); px1(X + 4, Y + 4, "#e9d6ff"); px1(X + 11, Y + 11, "#e9d6ff");
          break;
        case CHAMPI:
          deco(X, Y, HERBE, tx, ty);
          [[4, 9], [9, 11], [11, 7]].forEach(([a, bb]) => { rect(X + a, Y + bb, 3, 2, u.nom === "enchante" ? "#c07cff" : "#3fe0c0"); rect(X + a + 1, Y + bb + 2, 1, 2, "#b8d8cc"); });
          break;
        default:
          if (OBJETS.has(v)) {
            deco(X, Y, HERBE, tx, ty);
            if (v !== ROSEAU && v !== BLE && v !== CLOTURE && v !== PANNEAU) { c.fillStyle = "rgba(0,0,0,.32)"; c.beginPath(); c.ellipse(X + 8, Y + 14, v === ARBRE || v === SAPIN ? 9 : 7, 3, 0, 0, Math.PI * 2); c.fill(); }
          }
      }
    }
    m.fond = fond;

    // ---- objets en relief, rangés par ligne pour le tri avec le héros
    m.objets = Array.from({ length: H }, () => []);
    for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
      const v = get(tx, ty); if (!OBJETS.has(v)) continue;
      const h = hash2(tx, ty, gs + 21);
      const genre = genreObjet(b, v, h, (v === ARBRE || v === SAPIN) && presEau(tx, ty, 3));
      if (!genre) continue;
      const o = objet(genre, u, (h * 6) | 0);
      m.objets[ty].push({ tx, ty, o, ph: h * 6.28, flamme: v === BRASERO });
    }
    // ---- liquides à animer
    m.liquides = [];
    for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) if (get(tx, ty) === EAU) {
      const rive = DIR4.some(([i, j]) => { const w = get(tx + i, ty + j); return w !== -1 && !liquide(w); });
      m.liquides.push({ tx, ty, h: hash2(tx, ty, gs + 7), rive });
    }
    // ---- mini-carte
    const mini = document.createElement("canvas"); mini.width = W; mini.height = H;
    const mc = mini.getContext("2d");
    const MC = { [CHEMIN]: u.chemin[1], [PAVE]: P[0], [PONT]: "#6a553f", [EAU]: L.fond[2], [MARAIS]: "#2f3d22", [ARBRE]: teinte(u.feuille[1], -0.2), [SAPIN]: teinte(u.feuille[1], -0.3),
      [HAIE]: u.feuille[0], [ROCHER]: P[1], [FALAISE]: teinte(P[1], -0.2), [TOIT]: "#7a2e24", [MUR]: P[1], [FENETRE]: "#7a2e24", [SCEAU]: "#b07cff",
      [TOMBE]: P[1], [RUINE]: P[0], [CRISTAL]: "#9cc2de", [BRASERO]: "#ff9a3c", [BLE]: "#c8a848", [CLOTURE]: "#5a4030", [PANNEAU]: "#7a5a3a" };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { mc.fillStyle = MC[get(x, y)] || u.sol[1]; mc.fillRect(x, y, 1, 1); }
    m.mini = mini;
  }

  /* Lumières propres au décor (à ajouter à celles des zones et des torches). */
  function lumieres(m, W, H) {
    const u = univers(m.def.biome), out = [], rnd = mulberry32(hash2(W, H, m.def.id.length) * 1e9);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const v = m.carte[y * W + x], r = rnd();
      if (v === EAU && u.liq === "lave" && r < 0.16) out.push({ x: x + 0.5, y: y + 0.5, r: 2.2, coul: "#ff6a1a", scint: 0.3 });
      else if (v === EAU && u.liq === "magie" && r < 0.08) out.push({ x: x + 0.5, y: y + 0.5, r: 1.8, coul: "#9a7aff", scint: 0.2 });
      else if (v === CRISTAL) out.push({ x: x + 0.5, y: y + 0.2, r: 2, coul: "#8ad0ff", scint: 0.1 });
      else if (v === BRASERO) out.push({ x: x + 0.5, y: y + 0.3, r: 3.2, coul: "#ff9a3c", scint: 0.4 });
      else if (v === ARBRE && u === U.enchante && r < 0.3) out.push({ x: x + 0.5, y: y - 0.6, r: 1.6, coul: "#c07cff", scint: 0.15 });
      else if (v === CHAMPI && r < 0.7) out.push({ x: x + 0.5, y: y + 0.5, r: 1.3, coul: u === U.enchante ? "#c07cff" : "#3fe0c0", scint: 0.05 });
      else if (v === MARAIS && r < 0.03) out.push({ x: x + 0.5, y: y + 0.5, r: 1.1, coul: "#a6ff4d", scint: 0.4 });
      else if (v === FENETRE) out.push({ x: x + 0.5, y: y + 1, r: 2.4, coul: "#ffb347", scint: 0.1 });
    }
    return out;
  }

  /* ------------------------------------------------------------------ animations dans le monde */
  // reflets sur l'eau, lave qui bouillonne, glace qui scintille, bulles du marais
  function animerLiquides(ctx, m, t, ecran, ech, vue) {
    const L = LIQ[m.u.liq] || LIQ.eau, tp = T * ech;
    for (const q of m.liquides) {
      if (q.tx < vue.x0 || q.tx > vue.x1 || q.ty < vue.y0 || q.ty > vue.y1) continue;
      const [sx, sy] = ecran(q.tx, q.ty);
      switch (m.u.liq) {
        case "lave": {
          const a = 0.35 + 0.3 * Math.sin(t * 2 + q.h * 20);
          ctx.globalAlpha = a; ctx.fillStyle = L.ecume;
          const x = ((q.h * 13 + t * 2) % 12), y = (q.h * 97) % 12;
          ctx.fillRect(sx + x * ech, sy + y * ech, 3 * ech, 2 * ech);
          ctx.fillStyle = L.bord; ctx.fillRect(sx + ((x + 6) % 13) * ech, sy + ((y + 7) % 13) * ech, 2 * ech, ech);
          break;
        }
        case "glace":
          if (Math.sin(t * 1.3 + q.h * 40) > 0.94) { ctx.globalAlpha = 0.9; ctx.fillStyle = "#ffffff"; const x = sx + (q.h * 11 % 13) * ech, y = sy + (q.h * 53 % 13) * ech; ctx.fillRect(x, y - ech, ech, 3 * ech); ctx.fillRect(x - ech, y, 3 * ech, ech); }
          break;
        case "marais": {
          const ph = (t * 0.4 + q.h * 7) % 3;
          if (ph < 0.6 && q.h < 0.4) { ctx.globalAlpha = 0.6 * (1 - ph / 0.6); ctx.strokeStyle = L.ecume; ctx.lineWidth = ech * 0.7;
            ctx.beginPath(); ctx.ellipse(sx + 8 * ech, sy + 8 * ech, (1 + ph * 6) * ech, (0.6 + ph * 3) * ech, 0, 0, Math.PI * 2); ctx.stroke(); }
          break;
        }
        default: {
          ctx.globalAlpha = m.u.liq === "mer" ? 0.45 : 0.3; ctx.fillStyle = L.ecume;
          for (let k = 0; k < 2; k++) {
            const y = ((q.h * 50 + k * 7) % 13) | 0, x = (q.h * 30 + t * (m.u.liq === "mer" ? 3 : 1.6) + k * 8) % 16;
            const w = 3 + (k % 2);
            if (x + w <= 16) ctx.fillRect(sx + x * ech, sy + y * ech, w * ech, ech);
          }
          if (q.rive && !vue.sansRive) { ctx.globalAlpha = 0.2 + 0.2 * Math.sin(t * 2.2 + q.h * 9); ctx.fillStyle = L.ecume; ctx.fillRect(sx + ech, sy + ech, tp - 2 * ech, tp - 2 * ech); ctx.globalAlpha = 0; }
        }
      }
      ctx.globalAlpha = 1;
    }
  }

  // flammes vivantes des braseros
  function flamme(ctx, x, y, t, ech, ph, cols) {
    const [bas, milieu, coeur] = cols || ["#ff5a10", "#ff9a2a", "#ffe07a"];
    const f = Math.sin(t * 13 + ph) > 0 ? 1 : 0, g = Math.sin(t * 7 + ph * 2) > 0.3 ? 1 : 0;
    ctx.fillStyle = bas; ctx.fillRect(x - 3 * ech, y - (4 + f) * ech, 6 * ech, (4 + f) * ech);
    ctx.fillStyle = milieu; ctx.fillRect(x - 2 * ech, y - (6 + g) * ech, 4 * ech, (5 + g) * ech);
    ctx.fillStyle = coeur; ctx.fillRect(x - ech, y - (4 + f) * ech, 2 * ech, 3 * ech);
  }

  /* ------------------------------------------------------------------ météo et particules (coordonnées écran) */
  const cacheLueur = {};
  function lueur(coul) {
    if (cacheLueur[coul]) return cacheLueur[coul];
    const cv = document.createElement("canvas"); cv.width = cv.height = 32;
    const c = cv.getContext("2d"), g = c.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, coul); g.addColorStop(0.25, coul + "aa"); g.addColorStop(1, coul + "00");
    c.fillStyle = g; c.fillRect(0, 0, 32, 32);
    return (cacheLueur[coul] = cv);
  }
  const METEO = {
    neige:   { n: 110, init: (p, r) => { p.vx = -12 + r() * 10; p.vy = 26 + r() * 40; p.s = 1 + (r() * 2.4 | 0); p.a = 0.5 + r() * 0.45; p.c = "#f2f6ff"; } },
    pluie:   { n: 170, init: (p, r) => { p.vx = -70; p.vy = 560 + r() * 160; p.s = 1; p.a = 0.45 + r() * 0.3; p.c = "#b8c8f0"; p.trait = 16; } },
    sable:   { n: 80, init: (p, r) => { p.vx = 240 + r() * 200; p.vy = -10 + r() * 20; p.s = 1 + (r() * 2 | 0); p.a = 0.35 + r() * 0.4; p.c = r() < 0.5 ? "#f0d49a" : "#d8b070"; p.onde = 1; } },
    braises: { n: 55, init: (p, r) => { p.vx = -8 + r() * 16; p.vy = -25 - r() * 45; p.s = 1 + (r() * 2 | 0); p.a = 0.9; p.c = r() < 0.5 ? "#ffb040" : "#ff6010"; p.lueur = 1; p.clign = 1; } },
    cendres: { n: 40, init: (p, r) => { p.vx = 8 + r() * 10; p.vy = 14 + r() * 18; p.s = 2; p.a = 0.4 + r() * 0.3; p.c = "#8a8080"; p.onde = 1; } },
    feuillesAutomne: { n: 30, init: (p, r) => { p.vx = 18 + r() * 20; p.vy = 30 + r() * 28; p.s = 3; p.a = 0.95; p.c = ["#e0782a", "#c0401a", "#f0b030", "#a02a10"][r() * 4 | 0]; p.feuille = 1; p.onde = 1; } },
    feuillesVertes:  { n: 10, init: (p, r) => { p.vx = 10 + r() * 12; p.vy = 24 + r() * 20; p.s = 3; p.a = 0.85; p.c = ["#4a8a3a", "#6aaa4a"][r() * 2 | 0]; p.feuille = 1; p.onde = 1; } },
    petales: { n: 34, init: (p, r) => { p.vx = 20 + r() * 20; p.vy = 14 + r() * 20; p.s = 2; p.a = 0.9; p.c = ["#ffb8d0", "#f090b0", "#ffffff"][r() * 3 | 0]; p.feuille = 1; p.onde = 1; } },
    lucioles:{ n: 26, init: (p, r) => { p.vx = 0; p.vy = 0; p.s = 2; p.a = 1; p.c = "#d8ff6a"; p.lueur = 1; p.erre = 1; } },
    spores:  { n: 44, init: (p, r) => { p.vx = -4 + r() * 8; p.vy = -10 - r() * 16; p.s = 2; p.a = 0.9; p.c = r() < 0.5 ? "#b07cff" : "#6af0ff"; p.lueur = 1; p.onde = 1; } },
    poussiere: { n: 40, init: (p, r) => { p.vx = 6 + r() * 6; p.vy = -3 + r() * 6; p.s = 1 + (r() * 2 | 0); p.a = 0.25 + r() * 0.25; p.c = "#e8d8b0"; p.erre = 1; } },
    feuxFollets: { n: 9, init: (p, r) => { p.vx = 0; p.vy = 0; p.s = 4; p.a = 0.9; p.c = r() < 0.5 ? "#6af0d0" : "#8ab0ff"; p.lueur = 2; p.erre = 1; } },
    vent:    { n: 16, init: (p, r) => { p.vx = 520 + r() * 300; p.vy = 0; p.s = 1; p.a = 0.12 + r() * 0.12; p.c = "#ffffff"; p.trait = -(30 + r() * 50); } },
    oiseaux: { n: 4, init: (p, r) => { p.vx = 50 + r() * 40; p.vy = -4 + r() * 8; p.s = 3; p.a = 0.85; p.c = "#1a1a22"; p.oiseau = 1; } },
  };
  /* Une météo : des particules en coordonnées écran ; le décalage de caméra les ancre au monde. */
  function creerMeteo(types, densite) {
    const r = Math.random, parts = [];
    let w = 800, h = 600;
    const placer = (p, partout) => {
      const def = METEO[p.type]; def.init(p, r);
      p.x = r() * w; p.y = r() * h; p.ph = r() * 100;
      if (!partout) {
        if (p.vy > 200 || (p.vy > 10 && Math.abs(p.vx) < p.vy)) p.y = -10;
        else if (p.vy < -5) p.y = h + 10;
        else if (p.vx > 100) p.x = -20 - r() * 80;
      }
    };
    (types || []).forEach(type => { const def = METEO[type]; if (!def) return;
      for (let i = 0; i < Math.round(def.n * (densite || 1)); i++) { const p = { type }; placer(p, true); parts.push(p); } });
    return {
      vide: !parts.length,
      maj(dt, dcx, dcy, W, H, t) {
        if (W !== w || H !== h) { parts.forEach(p => { p.x = p.x / w * W; p.y = p.y / h * H; }); w = W; h = H; }
        for (const p of parts) {
          p.x -= dcx; p.y -= dcy;
          if (p.erre) { p.x += Math.sin(t * 0.7 + p.ph) * 14 * dt + p.vx * dt; p.y += Math.cos(t * 0.53 + p.ph * 1.3) * 10 * dt + p.vy * dt; }
          else { p.x += (p.vx + (p.onde ? Math.sin(t * 1.6 + p.ph) * 18 : 0)) * dt; p.y += p.vy * dt; }
          if (p.oiseau && r() < dt * 0.02) p.vy = -6 + r() * 12;
          if (p.x < -120 || p.x > w + 120 || p.y < -40 || p.y > h + 40) placer(p, p.erre);
        }
      },
      dessiner(ctx, t, ech) {
        const k = Math.max(1, ech / 2);
        for (const p of parts) {
          const s = p.s * k;
          if (p.lueur) {
            const a = p.clign ? 0.5 + 0.5 * Math.sin(t * 9 + p.ph) : 0.55 + 0.45 * Math.sin(t * 2.2 + p.ph);
            ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = Math.max(0, a) * p.a;
            const L = s * (p.lueur === 2 ? 7 : 4.5); ctx.drawImage(lueur(p.c), p.x - L, p.y - L, 2 * L, 2 * L);
            ctx.globalCompositeOperation = "source-over";
            ctx.globalAlpha = Math.max(0, a); ctx.fillStyle = p.c; ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
          } else if (p.trait) {
            ctx.globalAlpha = p.a; ctx.strokeStyle = p.c; ctx.lineWidth = Math.max(1, k * 0.7);
            ctx.beginPath(); ctx.moveTo(p.x, p.y);
            if (p.trait > 0) ctx.lineTo(p.x + p.vx / p.vy * p.trait * k, p.y - p.trait * k); else ctx.lineTo(p.x + p.trait * k, p.y);
            ctx.stroke();
          } else if (p.oiseau) {
            const b = Math.sin(t * 10 + p.ph) > 0 ? 1 : 0; ctx.globalAlpha = p.a; ctx.fillStyle = p.c;
            ctx.fillRect(p.x - 3 * k, p.y - b * k, 2 * k, k); ctx.fillRect(p.x + k, p.y - b * k, 2 * k, k); ctx.fillRect(p.x - k, p.y, 2 * k, k);
          } else if (p.feuille) {
            const f = Math.sin(t * 5 + p.ph); ctx.globalAlpha = p.a; ctx.fillStyle = p.c;
            ctx.fillRect(p.x, p.y, Math.max(k, Math.abs(f) * s), k * (p.s > 2 ? 2 : 1));
          } else { ctx.globalAlpha = p.a; ctx.fillStyle = p.c; ctx.fillRect(p.x, p.y, s, s); }
        }
        ctx.globalAlpha = 1;
      },
    };
  }

  /* ------------------------------------------------------------------ fond d'arène (combat) */
  /* ------------------------------------------------------------------ décor de l'arène
     Scène vue de face, en perspective : ciel, horizon, sol qui fuit vers un point, éléments
     propres à la carte (arbres, piliers, pics, tombes…) qui encadrent l'arène, puis brume.
     Peinte en basse résolution puis agrandie sans lissage : même rendu « pixel » que les cartes. */
  const CIEL = { neige: ["#0e1a34", "#2a4a74"], desert: ["#2a1020", "#c0602a"], volcan: ["#1a0402", "#6a1406"], archipel: ["#0a1a3a", "#2a6a9a"],
    enchante: ["#10061e", "#3a1a5e"], jardin: ["#1e0e26", "#6a3a5a"], automne: ["#1a0a06", "#6a2e10"], cimetiere: ["#06050e", "#1e1a34"],
    citadelle: ["#08080e", "#22263a"], lande: ["#120e18", "#3a3046"], montagne: ["#0a1020", "#3a4a66"], marais: ["#060e08", "#1e2e1a"],
    lac: ["#06101e", "#1a3a4e"], ruines: ["#120a04", "#4a3018"], foret: ["#040a06", "#12261a"], village: ["#080c1e", "#22304e"] };
  // éléments qui bordent l'arène, du plus fréquent au plus rare
  const BORDS = { village: ["arbre", "arbre", "rocher"], foret: ["arbre"], montagne: ["pic", "pic", "rocher"], ruines: ["pilierCasse", "pilierCasse", "rocher"],
    marais: ["arbreMort", "arbre", "arbreMort"], neige: ["sapinNeige", "pic", "sapinNeige"], cimetiere: ["tombe", "croix", "arbreMort"],
    lac: ["arbre", "rocher"], enchante: ["arbre", "champignon", "arbre"], jardin: ["haie", "colonne", "haie"], desert: ["cactus", "rocher", "cactus"],
    archipel: ["palmier", "rocher"], volcan: ["pic", "pic", "rocher"], lande: ["menhir", "rocher", "menhir"], automne: ["arbre"], citadelle: ["pilier"] };
  const LIQ_ARENE = { archipel: "mer", lac: "eau", marais: "marais", volcan: "lave", neige: "glace" };

  function peindreArene(cv, biome, boss, opts) {
    const u = Object.assign({ nom: biome }, univers(biome)), w = cv.width, h = cv.height;
    const P = h >= 330 ? 3 : 2, W = Math.ceil(w / P), H = Math.ceil(h / P);
    const b = document.createElement("canvas"); b.width = W; b.height = H;
    const c = b.getContext("2d"); c.imageSmoothingEnabled = false;
    const rnd = mulberry32(biome.length * 999 + (boss ? 7 : 0));
    // cielSeul (vue en relief) : seulement le ciel et les silhouettes lointaines, avec l'horizon demandé en pixels
    const cielSeul = opts && opts.cielSeul !== undefined;
    const hz = cielSeul ? Math.max(4, Math.round(opts.cielSeul / P)) : Math.round(H * 0.4), vx = Math.round(W * ((opts && opts.fuite) || 0.5));
    const ciel = CIEL[biome] || CIEL.village, sombre = boss ? 0.82 : 1;
    const R = (x, y, l, ht, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(l)), Math.max(1, Math.round(ht))); };
    // triangle plein, rangée par rangée (bords nets)
    const tri = (x, yb, l, ht, col, col2) => {
      for (let r = 0; r < ht; r++) { const lr = l * (r + 1) / ht; R(x - lr / 2, yb - ht + r, lr, 1, col); if (col2) R(x, yb - ht + r, lr / 2, 1, col2); }
    };

    // ---- ciel
    let g = c.createLinearGradient(0, 0, 0, hz);
    g.addColorStop(0, boss ? teinte(ciel[0], -0.4) : ciel[0]); g.addColorStop(1, boss ? teinte(ciel[1], -0.2) : ciel[1]);
    c.fillStyle = g; c.fillRect(0, 0, W, hz + 1);
    for (let i = 0; i < 50; i++) R(rnd() * W, rnd() * hz * 0.7, 1, 1, "rgba(255,255,255," + (0.15 + rnd() * 0.5) + ")");
    c.fillStyle = biome === "desert" || biome === "volcan" ? "#ffb060" : "#e8ecff"; c.globalAlpha = 0.8;
    if (!opts || !opts.sansAstre) { c.beginPath(); c.arc(W * 0.8, hz * 0.3, Math.max(4, H * 0.05), 0, Math.PI * 2); c.fill(); } c.globalAlpha = 1;
    // silhouettes lointaines
    const forme = { montagne: "pics", neige: "pics", volcan: "pics", citadelle: "chateau", ruines: "chateau", archipel: "plat", lac: "plat" }[biome] || "collines";
    [[0.16, teinte(ciel[1], -0.45)], [0.08, teinte(ciel[0], 0.08)]].forEach(([amp, col], k) => {
      c.fillStyle = col; c.beginPath(); c.moveTo(0, hz);
      for (let x = 0; x <= W; x += 2) {
        let y;
        if (forme === "pics") y = Math.abs(((x * 0.025 + k * 0.7 + rnd() * 0.03) % 2) - 1) * H * amp * 1.3;
        else if (forme === "chateau") y = (Math.floor((x + k * 17) / 14) % 5 === 2 ? H * amp * 1.6 : H * amp * 0.5) + ((x % 6) < 3 ? 2 : 0);
        else if (forme === "plat") y = Math.max(0, Math.sin(x * 0.03 + k * 2)) * H * amp * 0.5;
        else y = (Math.sin(x * 0.02 + k * 3) * 0.5 + Math.sin(x * 0.053) * 0.3 + 0.6) * H * amp;
        c.lineTo(x, hz - y);
      }
      c.lineTo(W, hz); c.closePath(); c.fill();
    });
    if (biome === "volcan") { R(W * 0.2, hz - H * 0.2, 2, H * 0.1, "#ff5010"); R(W * 0.2 - 1, hz - H * 0.21, 4, 2, "#ffb040"); }

    if (cielSeul) {
      c.fillStyle = teinte(u.sol[0], -0.5); c.fillRect(0, hz, W, H - hz);
      const cc = cv.getContext("2d"); cc.imageSmoothingEnabled = false; cc.clearRect(0, 0, w, h); cc.drawImage(b, 0, 0, W * P, H * P);
      return { sol: hz * P, meteo: u.meteo, teinte: u.teinte, poussiere: u.poussiere };
    }

    // ---- sol en perspective : chemin au centre, liquide sur les côtés si la carte en a
    const S = u.sol.map(rgb), CH = (u.chemin || u.sol).map(rgb), liq = LIQ_ARENE[biome] && LIQ[LIQ_ARENE[biome]];
    const LQ = liq && liq.fond.map(rgb), pave = u.deco === "dalles" || u.deco === "dallesMousse";
    const img = c.getImageData(0, hz, W, H - hz), d = img.data;
    for (let y = 0; y < H - hz; y++) {
      const t = (y + 1) / (H - hz), z = 1 / (t + 0.03), f = (0.35 + 0.65 * t) * sombre;
      const demiChemin = W * (0.03 + 0.2 * t);
      for (let x = 0; x < W; x++) {
        const dx = x - vx, uu = dx / W * z * 5, vv = z * 1.6;
        let col;
        if (liq && Math.abs(dx) > (dx < 0 ? vx : W - vx) * (0.3 + 0.5 * t)) {
          const n = bruit(uu * 1.5, vv * 3 + (dx > 0 ? 40 : 0), 31);
          col = LQ[Math.max(0, Math.min(2, Math.floor(n * 2.8 + bayer(x, y) - 0.4)))];
        } else if (Math.abs(dx) < demiChemin) {
          if (pave) {   // dalles : joints sombres
            const gx = uu * 2.2, gy = vv * 2.2 + (Math.floor(uu * 2.2) & 1) * 0.5;
            const joint = (gx - Math.floor(gx)) < 0.08 || (gy - Math.floor(gy)) < 0.1;
            col = joint ? CH[2] : CH[hash2(Math.floor(gx), Math.floor(gy), 5) < 0.5 ? 0 : 1];
          } else { const n = bruit(uu * 3, vv * 3, 12); col = CH[Math.max(0, Math.min(2, Math.floor(n * 2.9 + bayer(x, y) - 0.45)))]; }
          if (Math.abs(dx) > demiChemin - 1) col = CH[2];
        } else {
          const n = bruit(uu * 2, vv * 2, 5) * 0.7 + bruit(uu * 7, vv * 7, 6) * 0.3;
          col = S[Math.max(0, Math.min(2, Math.floor(n * 2.9 + bayer(x, y) - 0.45)))];
        }
        const k = (y * W + x) * 4;
        d[k] = col[0] * f; d[k + 1] = col[1] * f; d[k + 2] = col[2] * f; d[k + 3] = 255;
      }
    }
    c.putImageData(img, 0, hz);
    if (liq) { c.globalAlpha = 0.5; for (let i = 0; i < 50; i++) { const t = rnd(), y = hz + t * (H - hz), s = rnd() < 0.5 ? -1 : 1, m = s < 0 ? vx : W - vx, x = vx + s * m * (0.34 + 0.5 * t + rnd() * 0.5); R(x, y, 2 + t * 6, 1, liq.ecume); } c.globalAlpha = 1; }

    // ---- éléments qui encadrent l'arène, du fond vers l'avant
    const F = u.feuille, PI = u.pierre, TR = u.tronc;
    const EL = {
      arbre(x, yb, s) {
        R(x - 1.5 * s, yb - 12 * s, 3 * s, 12 * s, teinte(TR, -0.2));
        [[22, 0], [17, 9], [12, 17]].forEach(([l, o], i) => tri(x, yb - 8 * s - o * s, l * s, 12 * s, F[i], F[i + 1]));
        if (biome === "enchante") for (let i = 0; i < 4; i++) R(x + (rnd() - 0.5) * 16 * s, yb - (10 + rnd() * 22) * s, Math.max(1, s), Math.max(1, s), "#d8b0ff");
        if (biome === "marais") for (let i = 0; i < 3; i++) R(x + (rnd() - 0.5) * 18 * s, yb - 18 * s, Math.max(1, s * 0.6), 8 * s, "#4a5a2a");
      },
      sapinNeige(x, yb, s) { EL.arbre(x, yb, s); tri(x, yb - 25 * s - 12 * s + 5 * s, 7 * s, 5 * s, "#e8f0f8"); R(x - 9 * s, yb - 8 * s - 1, 18 * s, Math.max(1, s), "#dfe8f4"); },
      arbreMort(x, yb, s) {
        const T = teinte(TR, -0.35); R(x - s, yb - 26 * s, 2.5 * s, 26 * s, T);
        [[-1, 18, 8], [1, 14, 9], [-1, 9, 6], [1, 22, 5]].forEach(([sg, y0, l]) => { for (let i = 0; i < l; i++) R(x + sg * i * s, yb - (y0 + i * 0.6) * s, Math.max(1, s), Math.max(1, s), T); });
      },
      pilier(x, yb, s) {
        const l = 9 * s, top = Math.min(yb - 50 * s, -2);
        R(x - l / 2, top, l, yb - top, PI[0]); R(x + l / 4, top, l / 4, yb - top, PI[1]);
        for (let y = yb - 4 * s; y > top; y -= 5 * s) R(x - l / 2, y, l, Math.max(1, s * 0.5), PI[1]);
        R(x - l * 0.7, yb - 3 * s, l * 1.4, 3 * s, PI[1]);
        // bannière et torche
        const ban = u.chemin ? u.chemin[1] : "#7a1a1a"; R(x - 3 * s, yb - 46 * s, 6 * s, 16 * s, ban); tri(x, yb - 26 * s, 6 * s, 4 * s, ban);
        R(x - 3 * s, yb - 44 * s, 6 * s, Math.max(1, s * 0.6), "#d8b040");
        torches.push([x + (x < vx ? 1 : -1) * l * 0.7, yb - 24 * s, s]);
      },
      pilierCasse(x, yb, s) {
        const l = 9 * s, ht = (22 + rnd() * 22) * s;
        R(x - l / 2, yb - ht, l, ht, PI[0]); R(x + l / 4, yb - ht, l / 4, ht, PI[1]);
        for (let i = 0; i < 4; i++) R(x - l / 2 + rnd() * l, yb - ht - rnd() * 3 * s, 2 * s, 3 * s, PI[0]);
        R(x - l * 0.7, yb - 3 * s, l * 1.4, 3 * s, PI[1]);
        for (let i = 0; i < 3; i++) R(x - l / 2 + rnd() * l, yb - rnd() * ht, 2 * s, Math.max(1, s), F[2]);
      },
      colonne(x, yb, s) { const l = 6 * s; R(x - l / 2, yb - 30 * s, l, 30 * s, "#d8d0c0"); R(x + l / 6, yb - 30 * s, l / 3, 30 * s, "#a8a090"); R(x - l * 0.8, yb - 33 * s, l * 1.6, 3 * s, "#e8e0d0"); },
      pic(x, yb, s) {
        const neige = biome === "neige", lave = biome === "volcan";
        tri(x, yb, 22 * s, 36 * s, neige ? "#8a9ab4" : PI[1], neige ? "#b8c8dc" : PI[0]);
        if (neige) tri(x, yb - 26 * s, 7 * s, 10 * s, "#f0f6ff");
        if (lave) for (let i = 0; i < 6; i++) R(x - 3 * s + rnd() * 6 * s, yb - rnd() * 28 * s, Math.max(1, s * 0.6), 3 * s, "#ff6010");
      },
      rocher(x, yb, s) { const l = (8 + rnd() * 6) * s; R(x - l / 2, yb - 6 * s, l, 6 * s, PI[1]); R(x - l / 2 + s, yb - 9 * s, l - 3 * s, 3 * s, PI[0]); R(x - l / 4, yb - 10 * s, l / 3, 2 * s, teinte(PI[0], 0.2)); },
      tombe(x, yb, s) { R(x - 4 * s, yb - 11 * s, 8 * s, 11 * s, PI[1]); R(x - 3 * s, yb - 13 * s, 6 * s, 2 * s, PI[1]); R(x - 3 * s, yb - 11 * s, 5 * s, 10 * s, PI[0]); R(x - 2 * s, yb - 8 * s, 3 * s, Math.max(1, s * 0.5), PI[1]); },
      croix(x, yb, s) { R(x - s, yb - 16 * s, 2 * s, 16 * s, PI[0]); R(x - 4 * s, yb - 12 * s, 8 * s, 2 * s, PI[0]); },
      champignon(x, yb, s) { R(x - s, yb - 8 * s, 2.5 * s, 8 * s, "#d8c8e8"); R(x - 6 * s, yb - 12 * s, 12 * s, 4 * s, "#8a3ac0"); R(x - 4 * s, yb - 14 * s, 8 * s, 2 * s, "#b05ae0"); R(x - 3 * s, yb - 11 * s, Math.max(1, s), Math.max(1, s), "#ffe0ff"); },
      haie(x, yb, s) { R(x - 9 * s, yb - 9 * s, 18 * s, 9 * s, F[1]); R(x - 8 * s, yb - 11 * s, 16 * s, 2 * s, F[2]); for (let i = 0; i < 5; i++) R(x - 8 * s + rnd() * 16 * s, yb - rnd() * 10 * s, Math.max(1, s), Math.max(1, s), rnd() < 0.5 ? "#f090b0" : "#fff0a0"); },
      cactus(x, yb, s) { const V = "#3a7a2a"; R(x - 2 * s, yb - 20 * s, 4 * s, 20 * s, V); R(x - 6 * s, yb - 13 * s, 2 * s, 6 * s, V); R(x - 6 * s, yb - 9 * s, 4 * s, 2 * s, V); R(x + 4 * s, yb - 16 * s, 2 * s, 6 * s, V); R(x + 2 * s, yb - 12 * s, 4 * s, 2 * s, V); R(x, yb - 20 * s, s, 20 * s, "#5a9a3a"); },
      palmier(x, yb, s) {
        for (let i = 0; i < 24; i++) R(x + Math.sin(i / 10) * 4 * s, yb - i * s, 2.5 * s, s + 1, TR);
        const cx = x + Math.sin(2.4) * 4 * s, cy = yb - 24 * s;
        [[-1, 0], [1, 0], [-1, 1], [1, 1], [0, -1]].forEach(([sx, sy]) => { for (let i = 0; i < 10; i++) R(cx + sx * i * s, cy + (sy * i * 0.3 + (i * i) * 0.06) * s, Math.max(1, s * 1.5), Math.max(1, s), F[2]); });
      },
      menhir(x, yb, s) { R(x - 3 * s, yb - 22 * s, 6 * s, 22 * s, PI[0]); R(x - 2 * s, yb - 25 * s, 4 * s, 3 * s, PI[0]); R(x + s, yb - 22 * s, 2 * s, 22 * s, PI[1]); },
    };
    const torches = [], types = BORDS[biome] || BORDS.village, N = 7;
    for (let i = 0; i < N; i++) {
      const t = 0.07 + i * 0.148, yb = hz + t * (H - hz), s = (0.22 + 1.5 * t) * H / 140;
      for (const cote of [-1, 1]) {
        const ecart = (cote < 0 ? vx : W - vx) * (0.16 + 0.8 * t) * (0.94 + rnd() * 0.1);
        const type = types[Math.floor(rnd() * types.length)];
        EL[type](vx + cote * ecart, yb, s);
      }
    }

    // ---- brume au ras du sol, plus épaisse sur les cartes brumeuses
    const fog = (u.brume || "150,150,170").split(",").map(Number), fa = (u.brumeA || 0.04) * 2.4 + 0.12 + (boss ? 0.05 : 0);
    const im2 = c.getImageData(0, 0, W, H), d2 = im2.data;
    for (let y = 0; y < H; y++) {
      const bande = Math.max(0, 1 - Math.abs(y - hz) / (H * 0.22)) + Math.max(0, (y - H * 0.7) / (H * 0.3)) * 0.6;
      if (bande <= 0) continue;
      for (let x = 0; x < W; x++) {
        const n = bruit(x / 34 + y * 0.01, y / 7, 77) * 0.65 + bruit(x / 11, y / 4, 78) * 0.35;
        let a = Math.max(0, n - 0.3) * bande * fa * 2.2;
        a = Math.round((a + (bayer(x, y) - 0.5) * 0.12) * 6) / 6;
        if (a <= 0) continue; a = Math.min(0.75, a);
        const k = (y * W + x) * 4;
        d2[k] += (fog[0] - d2[k]) * a; d2[k + 1] += (fog[1] - d2[k + 1]) * a; d2[k + 2] += (fog[2] - d2[k + 2]) * a;
      }
    }
    c.putImageData(im2, 0, 0);

    // ---- agrandissement, lumières et vignette (pleine résolution)
    const cc = cv.getContext("2d"); cc.imageSmoothingEnabled = false;
    cc.clearRect(0, 0, w, h); cc.drawImage(b, 0, 0, W * P, H * P);
    cc.globalCompositeOperation = "lighter";
    for (const [x, y, s] of torches) {
      const X = x * P, Y = y * P, rr = 40 * s * P / 2;
      const gt = cc.createRadialGradient(X, Y, 2, X, Y, rr); gt.addColorStop(0, "rgba(255,150,50,.45)"); gt.addColorStop(1, "rgba(255,150,50,0)");
      cc.fillStyle = gt; cc.fillRect(X - rr, Y - rr, 2 * rr, 2 * rr);
      cc.fillStyle = "#ffd070"; cc.fillRect(X - s * P, Y - 3 * s * P, 2 * s * P, 3 * s * P);
    }
    cc.globalCompositeOperation = "source-over";
    if (boss) { const bx = vx * P, by = hz * P + (h - hz * P) * 0.5; g = cc.createRadialGradient(bx, by, 10, bx, by, w * 0.45); g.addColorStop(0, "rgba(200,20,10,.2)"); g.addColorStop(1, "rgba(200,20,10,0)"); cc.fillStyle = g; cc.fillRect(0, 0, w, h); }
    g = cc.createRadialGradient(w / 2, h * 0.55, Math.min(w, h) * 0.35, w / 2, h * 0.55, Math.max(w, h) * 0.75);
    g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.6)"); cc.fillStyle = g; cc.fillRect(0, 0, w, h);
    return { sol: hz * P, meteo: u.meteo, teinte: u.teinte, poussiere: u.poussiere };
  }

  return { TUILES: TU, OBJETS, univers, peindre, lumieres, animerLiquides, flamme, creerMeteo, peindreArene, lueur, hash2, bruit, bayer, masse, hasard: mulberry32, LIQ };
})();
