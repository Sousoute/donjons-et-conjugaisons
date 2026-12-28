/* Donjons et Conjugaisons — monde ouvert : un village et une carte par point de grammaire,
   reliés par des passages (grille 4 × 4). Vue de dessus, tuiles 16 px, éclairage dynamique. */
"use strict";

const Monde = (function () {
  const T = 16;                 // taille d'une tuile (px source)
  const W = 48, H = 34;         // taille d'une carte en tuiles
  const VITESSE = 5.2;          // tuiles / seconde
  const RAYON_INTERACTION = 1.8;
  const PX0 = 20, PX1 = 27, PY0 = 13, PY1 = 20;   // place centrale
  const CX = 23, CY = 16;                          // couloirs : colonnes 23-24, lignes 16-17
  const SPAWN = { x: 24, y: 18.6 };

  // ---- types de tuiles (partagés avec decor.js)
  const { HERBE, HERBE2, CHEMIN, ARBRE, SAPIN, ROCHER, EAU, MARAIS, PAVE, MUR, TOIT, HAIE, TOMBE, CHAMPI, PONT, FALAISE,
    RUINE, ROSEAU, FENETRE, SCEAU, FLEUR, BLE, CRISTAL, BRASERO, CLOTURE, PANNEAU } = Decor.TUILES;
  const SOLIDES = new Set([ARBRE, SAPIN, ROCHER, EAU, MUR, TOIT, HAIE, TOMBE, FALAISE, RUINE, FENETRE, SCEAU, CRISTAL, BRASERO, CLOTURE, PANNEAU]);

  // ---- emplacements des zones (coin bas-gauche de l'entrée), hors couloirs et place
  const PETITS = [[7, 6], [38, 6], [7, 26], [38, 26], [14, 10], [32, 10], [14, 24], [31, 24]];
  const GRANDS = [[29, 29], [16, 3]];

  let cartes = [], parId = {}, mondes = {}, M = null;   // M : carte courante
  let canvas, ctx, lumCanvas, lumCtx, ECH = 3;
  let heros = { x: SPAWN.x, y: SPAWN.y, dir: 1, bouge: false, vue: "face", pas: 0, dist: 0 };
  let spriteHeros = null, touches = new Set(), manche = [0, 0], chemin = null, cibleAuto = null, proche = null, inter = {};
  let rafId = null, dernier = 0, actif = false, cb = {}, signature = "", idEleve = "", decouvertes = new Set();
  let reduit = false;   // effets visuels réduits (menu Pause)
  let autres = new Map(), palettesM = null, bulleMoi = null;   // camarades présents sur la carte ; ma dernière parole
  const cacheAvatars = {};
  let tele = null;      // téléportation en cours : { phase: "depart" | "arrivee", t0, ... }
  const DUREE_TELE = { depart: 0.9, arrivee: 0.8 };
  let banniere = null, fondu = 0, meteo = null, camPrec = null, empreintes = [], poussieres = [];

  /* ----------------------------------------------------------- utilitaires */
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const graine = s => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };
  const get = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? ARBRE : M.carte[y * W + x];
  const solide = (tx, ty) => SOLIDES.has(get(tx, ty)) || M.solEnt.has(tx + "," + ty);
  const voisin = (c, dx, dy) => cartes.find(v => v.gx === c.gx + dx && v.gy === c.gy + dy) || null;
  const estBoss = z => z.type === "boss" || z.type === "boss_lecon";

  /* ----------------------------------------------------------- génération d'une carte */
  function generer(def, zones, inter) {
    const rnd = mulberry32(graine(def.id) ^ 20261214);
    const carte = new Uint8Array(W * H);
    const m = { def, carte, entrees: [], pnjs: [], lumieres: [], decor: [], solEnt: new Set(), portes: [], brumes: [], fond: null, mini: null, maisons: [], habitants: [] };
    const get = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? ARBRE : carte[y * W + x];
    const set = (x, y, v) => { if (x >= 0 && y >= 0 && x < W && y < H) carte[y * W + x] = v; };
    const zone = (x0, y0, x1, y1, f) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) f(x, y, rnd()); };
    const parsemer = (tuile, dens, x0 = 3, y0 = 3, x1 = W - 4, y1 = H - 4) => zone(x0, y0, x1, y1, (x, y, r) => { if (r < dens) set(x, y, tuile); });
    const lac = (cx, cy, rx, ry) => zone(cx - rx, cy - ry, cx + rx, cy + ry, (x, y, r) => {
      const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2; if (d < 0.75 || (d < 1 && r < 0.5)) set(x, y, EAU);
    });
    const sg = graine(def.id) % 100000, village = def.id === "village";
    const bruit = (x, y, e, k) => Decor.bruit(x / e, y / e, sg + k);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) set(x, y, village ? (rnd() < 0.3 ? HERBE2 : HERBE) : (bruit(x, y, 3.2, 1) > 0.64 || rnd() < 0.04 ? HERBE2 : HERBE));
    // bosquets : des massifs d'arbres et des clairières, plutôt qu'un semis uniforme
    const bosquets = (tuiles, seuil, ech, disp, k = 2) => zone(3, 3, W - 4, H - 4, (x, y, r) => {
      if (bruit(x, y, ech, k * 7) > seuil || r < disp) set(x, y, tuiles[Math.floor(Decor.hash2(x, y, sg + k) * tuiles.length)]);
    });

    // ---- relief propre au biome
    const b = def.biome;
    switch (b) {
      case "village":
        parsemer(ARBRE, 0.04); parsemer(SAPIN, 0.025); parsemer(FLEUR, 0.03);
        break;
      case "foret":
        bosquets([SAPIN, SAPIN, ARBRE], 0.5, 4.5, 0.04); parsemer(ROCHER, 0.015);
        zone(3, 3, W - 4, H - 4, (x, y, r) => { if (r < 0.01) set(x, y, CHAMPI); else if (r < 0.02) set(x, y, FLEUR); });
        break;
      case "montagne":
        bosquets([ROCHER, ROCHER, SAPIN], 0.6, 3.5, 0.03); bosquets([SAPIN, SAPIN, ARBRE], 0.62, 5, 0.02, 3); lac(36, 5, 3, 1);
        for (let x = 3; x < W - 3; x++) {
          const y1 = 8 + Math.round(Math.sin(x / 4) * 1.2), y2 = 27 + Math.round(Math.sin(x / 5 + 2));
          if (rnd() < 0.88) { set(x, y1, FALAISE); set(x, y1 + 1, FALAISE); } if (rnd() < 0.88) { set(x, y2, FALAISE); set(x, y2 + 1, FALAISE); }
        }
        break;
      case "ruines":
        bosquets([ARBRE, ARBRE, SAPIN], 0.62, 4.5, 0.02);
        for (let i = 0; i < 6; i++) { const x0 = 4 + (rnd() * 36 | 0), y0 = 4 + (rnd() * 24 | 0); zone(x0, y0, x0 + 3 + (rnd() * 4 | 0), y0 + 2 + (rnd() * 3 | 0), (x, y) => set(x, y, PAVE)); }
        [[6, 4, 16, 4], [31, 4, 42, 4], [6, 29, 16, 29], [31, 29, 42, 29]].forEach(([x0, y0, x1]) => { for (let x = x0; x <= x1; x += 2) if (rnd() < 0.8) set(x, y0, RUINE); });
        parsemer(RUINE, 0.02);
        break;
      case "marais":
        bosquets([MARAIS, MARAIS, ROSEAU], 0.5, 3, 0.05, 4); parsemer(EAU, 0.03); bosquets([ARBRE, ARBRE, SAPIN], 0.64, 4.5, 0.02);
        lac(10, 7, 4, 2); lac(39, 28, 4, 2);
        break;
      case "neige":
        bosquets([SAPIN, SAPIN, SAPIN, ARBRE], 0.56, 4.5, 0.025); parsemer(ROCHER, 0.02); parsemer(CRISTAL, 0.01); lac(10, 17, 4, 3); lac(38, 18, 4, 3);
        break;
      case "cimetiere":
        zone(4, 4, W - 5, H - 5, (x, y, r) => { if (x % 3 === 1 && y % 3 === 0 && r < 0.6) set(x, y, TOMBE); });
        bosquets([SAPIN, ARBRE], 0.66, 4, 0.02);
        break;
      case "lac":
        lac(10, 7, 6, 3); lac(38, 8, 5, 3); lac(9, 28, 5, 3); lac(39, 27, 5, 3); parsemer(ROSEAU, 0.04); bosquets([ARBRE, ARBRE, SAPIN], 0.62, 4.5, 0.02); parsemer(FLEUR, 0.03);
        break;
      case "enchante":
        bosquets([ARBRE, ARBRE, SAPIN], 0.54, 4.5, 0.03); parsemer(FLEUR, 0.02); lac(36, 8, 2, 2); lac(11, 28, 3, 2);
        zone(3, 3, W - 4, H - 4, (x, y, r) => { if (r < 0.04) set(x, y, CHAMPI); });
        break;
      case "jardin":
        for (let y = 5; y < H - 4; y += 4) for (let x = 4; x < W - 4; x++) if (rnd() < 0.82 && x % 9 !== 4) set(x, y, HAIE);
        parsemer(FLEUR, 0.1); parsemer(ARBRE, 0.03); parsemer(RUINE, 0.008); lac(36, 30, 2, 1); lac(11, 3, 2, 1);
        break;
      case "desert":
        parsemer(ROCHER, 0.025); parsemer(ARBRE, 0.025);
        for (let i = 0; i < 5; i++) { const x0 = 4 + (rnd() * 38 | 0), y0 = 4 + (rnd() * 25 | 0); zone(x0, y0, x0 + 2 + (rnd() * 3 | 0), y0 + 1 + (rnd() * 2 | 0), (x, y) => set(x, y, FALAISE)); }
        lac(36, 8, 3, 2); zone(32, 5, 40, 11, (x, y, r) => { if (get(x, y) !== EAU && r < 0.3) set(x, y, ARBRE); });
        break;
      case "archipel":
        zone(0, 0, W - 1, H - 1, (x, y) => set(x, y, EAU));
        for (let i = 0; i < 7; i++) { const cx = 4 + (rnd() * 40 | 0), cy = 4 + (rnd() * 26 | 0); zone(cx - 1, cy - 1, cx + 1, cy + 1, (x, y, r) => { if (r < 0.8) set(x, y, HERBE); }); }
        break;
      case "volcan": {
        for (let x = 0; x < W; x++) { const y = 9 + Math.round(2.5 * Math.sin(x / 5) + Math.sin(x / 2.3)); set(x, y, EAU); set(x, y + 1, EAU); }
        for (let y = 0; y < H; y++) { const x = 36 + Math.round(2 * Math.sin(y / 4 + 1)); set(x, y, EAU); set(x + 1, y, EAU); }
        for (let i = 0; i < 5; i++) { const x0 = 4 + (rnd() * 40 | 0), y0 = 14 + (rnd() * 16 | 0); for (let k = 0; k < 10; k++) set(x0 + (rnd() * 5 | 0) - 2, y0 + (rnd() * 3 | 0) - 1, EAU); }
        parsemer(ROCHER, 0.07); parsemer(ARBRE, 0.03); parsemer(SAPIN, 0.03);
        break;
      }
      case "lande":
        bosquets([ROCHER, ROCHER, ARBRE], 0.66, 3.5, 0.015); bosquets([FLEUR], 0.55, 3, 0.03, 5);
        [[12, 17], [36, 17]].forEach(([cx, cy]) => { for (let a = 0; a < 8; a++) set(cx + Math.round(3 * Math.cos(a * Math.PI / 4)), cy + Math.round(2.5 * Math.sin(a * Math.PI / 4)), RUINE); });
        break;
      case "automne":
        bosquets([ARBRE, ARBRE, ARBRE, SAPIN], 0.5, 4.5, 0.04); parsemer(ROCHER, 0.01);
        break;
      case "citadelle":
        zone(3, 3, W - 4, H - 4, (x, y) => set(x, y, PAVE));
        // tours d'angle et murailles intérieures qui dessinent des cours
        [[4, 4], [W - 7, 4], [4, H - 7], [W - 7, H - 7]].forEach(([x0, y0]) => zone(x0, y0, x0 + 2, y0 + 2, (x, y) => set(x, y, MUR)));
        for (let x = 4; x < W - 4; x++) if (x < 18 || x > 29) { set(x, 11, MUR); set(x, 22, MUR); }
        [[9, 7], [37, 7], [9, 26], [37, 26]].forEach(([cx, cy]) => { zone(cx - 2, cy - 1, cx + 2, cy + 1, (x, y) => set(x, y, HERBE)); set(cx, cy, ARBRE); });
        parsemer(RUINE, 0.015);
        break;
    }
    // ---- bordure : forêt, roche, eau ou rempart selon l'univers
    const BORD = {
      archipel: () => EAU, citadelle: () => MUR, jardin: () => HAIE,
      desert: r => r < 0.6 ? FALAISE : ROCHER, volcan: r => r < 0.55 ? FALAISE : ROCHER, lande: r => r < 0.5 ? ROCHER : FALAISE,
      montagne: r => r < 0.45 ? FALAISE : r < 0.75 ? ROCHER : SAPIN,
    }[b] || (r => r < 0.5 ? SAPIN : ARBRE);
    const epais = (x, y) => village ? 3 : 3 + (bruit(x + y * 0.37, x * 0.29 + y, 4, 9) > 0.62 ? 1 : 0);
    zone(0, 0, W - 1, H - 1, (x, y, r) => {
      const dd = Math.min(x, y, W - 1 - x, H - 1 - y);
      if (dd < epais(x, y)) set(x, y, b === "cimetiere" && dd === 2 ? CLOTURE : BORD(r));
    });
    // place centrale
    zone(PX0, PY0, PX1, PY1, (x, y) => set(x, y, PAVE));

    // ---- chemins
    // au château, les allées pavées deviennent des tapis rouges (sauf sur la place)
    const surPlace = (x, y) => x >= PX0 && x <= PX1 && y >= PY0 && y <= PY1;
    const pose = (x, y) => { const v = get(x, y); if ((v === PAVE && (def.biome !== "citadelle" || surPlace(x, y))) || v === PONT || v === SCEAU) return; set(x, y, v === EAU ? PONT : CHEMIN); };
    const route = (x0, y0, x1, y1) => {
      const sy = Math.sign(y1 - y0) || 1, sx = Math.sign(x1 - x0) || 1;
      for (let y = y0; y !== y1 + sy; y += sy) { pose(x0, y); pose(x0 + 1, y); }
      for (let x = x0; x !== x1 + sx; x += sx) { pose(x, y1); pose(x, y1 + 1); }
    };

    // ---- passages vers les cartes voisines
    if (village || !amenager()) [["N", 0, -1], ["S", 0, 1], ["O", -1, 0], ["E", 1, 0]].forEach(([dir, dx, dy]) => {
      const v = voisin(def, dx, dy); if (!v) return;
      if (dir === "N") for (let y = 0; y < PY0; y++) { pose(CX, y); pose(CX + 1, y); }
      if (dir === "S") for (let y = PY1 + 1; y < H; y++) { pose(CX, y); pose(CX + 1, y); }
      if (dir === "O") for (let x = 0; x < PX0; x++) { pose(x, CY); pose(x, CY + 1); }
      if (dir === "E") for (let x = PX1 + 1; x < W; x++) { pose(x, CY); pose(x, CY + 1); }
      const p = { dir, vers: v, x: dir === "O" ? 1.2 : dir === "E" ? W - 1.2 : CX + 1, y: dir === "N" ? 1.6 : dir === "S" ? H - 1 : CY + 1.5 };
      if (!v.ouverte) {   // passage scellé : barrière de runes
        const cases = dir === "N" || dir === "S" ? [[CX, 0], [CX + 1, 0], [CX, 1], [CX + 1, 1]].map(([x, y]) => [x, dir === "S" ? H - 1 - y : y])
          : [[0, CY], [0, CY + 1], [1, CY], [1, CY + 1]].map(([x, y]) => [dir === "E" ? W - 1 - x : x, y]);
        cases.forEach(([x, y]) => set(x, y, SCEAU));
        const [lx, ly] = cases[2]; m.lumieres.push({ x: lx + 0.5, y: ly + 0.5, r: 2.6, coul: "#b07cff", scint: 0.4 });
        p.x = dir === "O" ? 2.6 : dir === "E" ? W - 2.6 : p.x; p.y = dir === "N" ? 3 : dir === "S" ? H - 2.4 : p.y;
      }
      m.portes.push(p);
    });

    // ---- emplacements des zones (village : emplacements fixes)
    const utilises = new Set();
    if (!m.proteg) {
    const libre = liste => liste.find(p => !utilises.has(p.join(",")));
    const [PET, GRA] = def.id === "village" ? [[[7, 29], [39, 29], [22, 4]], [[22, 4]]] : [PETITS, GRANDS];
    zones.forEach(z => {
      const p = estBoss(z) ? (libre(GRA) || libre(PET)) : (libre(PET) || libre(GRA));
      if (!p) return;   // plus de place : la zone reste accessible par la table des cartes
      utilises.add(p.join(","));
      m.entrees.push({ zone: z, tx: p[0], ty: p[1], x: p[0] + 1, y: p[1] + 1.2 });
    });
    m.entrees.forEach(e => {
      const fx = e.tx, fy = e.ty + 1;
      const sx = Math.min(Math.max(fx, PX0), PX1 - 1), sy = fy < PY0 ? PY0 : fy > PY1 ? PY1 - 1 : fy;
      route(sx, sy, fx, fy);
    });
    m.entrees.forEach(e => {
      for (let y = e.ty - 2; y <= e.ty + 2; y++) for (let x = e.tx - 2; x <= e.tx + 3; x++) { const v = get(x, y); if ((SOLIDES.has(v) || v === BLE) && v !== EAU && v !== SCEAU) set(x, y, HERBE); }
      for (let y = e.ty - 2; y <= e.ty + 2; y++) for (let x = e.tx - 2; x <= e.tx + 3; x++) if (get(x, y) === EAU) set(x, y, b === "archipel" ? HERBE : PONT);
      m.solEnt.add(e.tx + "," + e.ty); m.solEnt.add((e.tx + 1) + "," + e.ty);
      const coul = e.zone.type === "gardien" ? "#5fb4ff" : estBoss(e.zone) ? "#ff3b2f" : "#b07cff";
      m.lumieres.push({ x: e.tx + 1, y: e.ty, r: estBoss(e.zone) ? 3.4 : 2.6, coul, scint: 0.15 });
      m.decor.push({ type: "torche", x: e.tx - 0.6, y: e.ty + 0.9 }, { type: "torche", x: e.tx + 2.6, y: e.ty + 0.9 });
      m.lumieres.push({ x: e.tx - 0.6, y: e.ty + 0.4, r: 2.4, coul: "#ff9a3c", scint: 0.35 }, { x: e.tx + 2.6, y: e.ty + 0.4, r: 2.4, coul: "#ff9a3c", scint: 0.35 });
    });
    }


    /* ======================================================= cartes des points : un hameau organisé
       Chaque lieu est un bâtiment dans son enclos (clôture, portillon, allée, panneau, le gardien devant
       la porte). Les chemins suivent le terrain (le plus court en évitant arbres, rochers et eau),
       les grandes allées mènent des passages à la place. Tout est déterminé par l'identifiant de la carte :
       le même plan pour tous les élèves. */
    function amenager() {
      const proteg = new Int16Array(W * H);    // 0 : libre ; n : enclos du lot n
      const k = (x, y) => y * W + x;
      // ---- 1. les lots : un quart de carte pour le boss, les donjons dans les trois autres
      const QUARTS = [{ x0: 4, y0: 4, x1: 21, y1: 14 }, { x0: 26, y0: 4, x1: 43, y1: 14 }, { x0: 4, y0: 19, x1: 21, y1: 30 }, { x0: 26, y0: 19, x1: 43, y1: 30 }];
      const dims = z => estBoss(z) ? { bw: 6, bh: 3, toit: 3, marge: 2 } : { bw: 4, bh: 2, toit: 2, marge: 1 };
      const rect = (z, bx, by) => { const d = dims(z); return { bx, by, ...d, lx0: bx - d.marge, lx1: bx + d.bw - 1 + d.marge, ly0: by - d.toit - 1, ly1: by + d.bh + 2 }; };
      const gene = L => L.lx1 >= 22 && L.lx0 <= 25 || L.ly1 + 1 >= 15 && L.ly0 <= 18 || (L.lx1 >= PX0 - 1 && L.lx0 <= PX1 + 1 && L.ly1 + 1 >= PY0 - 1 && L.ly0 <= PY1 + 1);
      const melange = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
      const bossZ = zones.filter(estBoss), autres = zones.filter(z => !estBoss(z));
      let lots = null;
      for (let essai = 0; essai < 80 && !lots; essai++) {
        const ordre = melange([0, 1, 2, 3]), parQuart = [[], [], [], []];
        bossZ.forEach((z, i) => parQuart[ordre[i % 4]].push(z));
        const restants = ordre.slice(bossZ.length ? 1 : 0);
        autres.forEach((z, i) => parQuart[restants[i % restants.length]].push(z));
        const poses = [];
        let ok = true;
        for (let q = 0; q < 4 && ok; q++) for (const z of parQuart[q]) {
          const Q = QUARTS[q], d = dims(z); let pose = null;
          for (let t = 0; t < 60 && !pose; t++) {
            const bx = Q.x0 + d.marge + (rnd() * Math.max(1, Q.x1 - Q.x0 - d.bw - 2 * d.marge + 2) | 0), by = Q.y0 + d.toit + 1 + (rnd() * Math.max(1, Q.y1 - Q.y0 - d.bh - d.toit - 3) | 0);
            const L = rect(z, bx, by);
            if (L.lx0 < Q.x0 || L.lx1 > Q.x1 || L.ly0 < Q.y0 || L.ly1 + 1 > Q.y1 || gene(L)) continue;
            if (poses.some(o => L.lx0 <= o.lx1 + 1 && L.lx1 >= o.lx0 - 1 && L.ly0 <= o.ly1 + 1 && L.ly1 + 1 >= o.ly0 - 1)) continue;
            pose = L;
          }
          if (!pose) { ok = false; break; }
          pose.zone = z; poses.push(pose);
        }
        if (ok) lots = poses;
      }
      if (!lots) { console.warn("carte " + def.id + " : plan de secours (lieux trop nombreux)"); return false; }
      m.proteg = proteg;

      // ---- 2. on bâtit chaque lot
      const CLOS = { foret: CLOTURE, marais: CLOTURE, neige: CLOTURE, lac: CLOTURE, automne: CLOTURE, cimetiere: CLOTURE, jardin: HAIE, enchante: HAIE };
      const COINS = { ruines: RUINE, lande: RUINE, montagne: ROCHER, desert: ROCHER, volcan: ROCHER, citadelle: BRASERO, archipel: ARBRE };
      lots.forEach((L, i) => {
        const id = i + 1, z = L.zone, boss = estBoss(z);
        for (let y = L.ly0; y <= L.ly1; y++) for (let x = L.lx0; x <= L.lx1; x++) { set(x, y, b === "citadelle" ? PAVE : HERBE); proteg[k(x, y)] = id; }
        const px0 = L.bx + (L.bw >> 1) - 1;               // colonnes de la porte : px0, px0 + 1
        const clos = CLOS[b], coin = COINS[b];
        for (let y = L.ly0; y <= L.ly1; y++) for (let x = L.lx0; x <= L.lx1; x++) {
          const bord = x === L.lx0 || x === L.lx1 || y === L.ly0 || y === L.ly1, portillon = y === L.ly1 && (x === px0 || x === px0 + 1);
          if (clos && bord && !portillon) set(x, y, clos);
          if (!clos && coin && (x === L.lx0 || x === L.lx1) && (y === L.ly0 || y === L.ly1)) set(x, y, coin);
        }
        for (let y = L.by + L.bh; y <= L.ly1; y++) { set(px0, y, CHEMIN); set(px0 + 1, y, CHEMIN); }   // allée jusqu'à la porte
        if (b !== "citadelle" && b !== "volcan" && b !== "desert") { set(L.lx0 + 1, L.ly1 - 1, FLEUR); set(L.lx1 - 1, L.ly1 - 1, FLEUR); set(L.lx0 + 1, L.ly0 + 1, FLEUR); }
        set(L.bx + L.bw - 1, L.by + L.bh, PANNEAU);
        const spr = Batisses.sprite(b, boss, false);
        for (let y = L.by; y < L.by + L.bh; y++) for (let x = L.bx; x < L.bx + L.bw; x++) m.solEnt.add(x + "," + y);
        const gx = boss ? L.bx + 1 : L.bx;                // le gardien se tient à gauche de la porte
        m.solEnt.add(gx + "," + (L.by + L.bh)); if (boss) m.solEnt.add((gx - 1) + "," + (L.by + L.bh));
        const e = { zone: z, tx: px0, ty: L.by + L.bh - 1, x: px0 + 1, y: L.by + L.bh + 0.2, lot: L, haut: spr.hTuiles + 0.6, garde: { x: gx + (boss ? 0 : 0.5), y: L.by + L.bh + 0.95 } };
        m.entrees.push(e);
        const coul = estBoss(z) ? "#ff3b2f" : "#b07cff", dp = (boss ? 16 : 12) / 32 + 0.4;
        m.lumieres.push({ x: e.x, y: e.ty + 0.7, r: boss ? 3.4 : 2.6, coul, scint: 0.15 });
        [e.x - dp, e.x + dp].forEach(x => { m.decor.push({ type: "torche", x, y: e.ty + 1.02 }); m.lumieres.push({ x, y: e.ty + 0.5, r: 2.4, coul: "#ff9a3c", scint: 0.35 }); });
      });
      // les zones en trop (contenu ajouté par l'enseignant) restent accessibles par la table des cartes

      // ---- 3. chemins : le plus court en suivant le terrain (Dijkstra, tas binaire)
      const COUT = v => v === CHEMIN || v === PAVE || v === PONT ? 0.35 : v === EAU ? (b === "archipel" ? 2.2 : 6) : v === SCEAU ? Infinity
        : (v === ARBRE || v === SAPIN || v === HAIE || v === ROSEAU || v === CRISTAL || v === MARAIS) ? 4
        : (v === ROCHER || v === RUINE || v === TOMBE || v === FALAISE || v === BRASERO || v === CLOTURE || v === MUR || v === PANNEAU) ? 7 : 1;
      function trajet(departs, cible, permis) {
        const dist = new Float64Array(W * H).fill(Infinity), prec = new Int32Array(W * H).fill(-1), tas = [];
        const pousser = (d, n) => { tas.push([d, n]); let i = tas.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (tas[p][0] <= tas[i][0]) break; [tas[p], tas[i]] = [tas[i], tas[p]]; i = p; } };
        const tirer = () => { const h = tas[0], f = tas.pop(); if (tas.length) { tas[0] = f; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let s = i; if (l < tas.length && tas[l][0] < tas[s][0]) s = l; if (r < tas.length && tas[r][0] < tas[s][0]) s = r; if (s === i) break; [tas[s], tas[i]] = [tas[i], tas[s]]; i = s; } } return h; };
        departs.forEach(([x, y]) => { dist[k(x, y)] = 0; pousser(0, k(x, y)); });
        while (tas.length) {
          const [d, n] = tirer(); if (d > dist[n]) continue;
          const x = n % W, y = (n / W) | 0;
          if (cible(x, y) && d > 0) { const res = []; let c = n; while (c !== -1) { res.push([c % W, (c / W) | 0]); c = prec[c]; } return res.reverse(); }
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx, ny = y + dy; if (nx < 1 || ny < 1 || nx >= W - 1 || ny >= H - 1) continue;
            const nn = k(nx, ny); if (proteg[nn] && !(permis && permis(nx, ny))) continue;
            if (m.solEnt.has(nx + "," + ny)) continue;
            const c = COUT(carte[nn]) + bruit(nx, ny, 3, 11) * 0.9; if (!isFinite(c)) continue;
            if (d + c < dist[nn]) { dist[nn] = d + c; prec[nn] = n; pousser(d + c, nn); }
          }
        }
        return null;
      }
      const surPlaceP = (x, y) => x >= PX0 && x <= PX1 && y >= PY0 && y <= PY1;
      const degage = (x, y) => { const v = get(x, y); if (!proteg[k(x, y)] && x > 0 && y > 0 && x < W - 1 && y < H - 1 && SOLIDES.has(v) && v !== EAU && v !== PANNEAU && v !== SCEAU) set(x, y, HERBE); };
      const routes = [];
      // grandes allées : des passages vers la place (deux tuiles de large)
      [["N", 0, -1], ["S", 0, 1], ["O", -1, 0], ["E", 1, 0]].forEach(([dir, dx, dy]) => {
        const v = voisin(def, dx, dy); if (!v) return;
        const pts = [];
        for (let i = 0; i < 6; i++) pts.push(dir === "N" ? [CX, i] : dir === "S" ? [CX, H - 1 - i] : dir === "O" ? [i, CY] : [W - 1 - i, CY]);
        pts.forEach(([x, y]) => { pose(x, y); pose(x + (dir === "N" || dir === "S" ? 1 : 0), y + (dir === "O" || dir === "E" ? 1 : 0)); });
        const t = trajet([pts[pts.length - 1]], surPlaceP);
        if (t) { t.forEach(([x, y]) => { pose(x, y); pose(x + 1, y); pose(x, y + 1); pose(x + 1, y + 1); }); routes.push(t); }
        const p = { dir, vers: v, x: dir === "O" ? 1.2 : dir === "E" ? W - 1.2 : CX + 1, y: dir === "N" ? 1.6 : dir === "S" ? H - 1 : CY + 1.5 };
        if (!v.ouverte) {
          const cases = dir === "N" || dir === "S" ? [[CX, 0], [CX + 1, 0], [CX, 1], [CX + 1, 1]].map(([x, y]) => [x, dir === "S" ? H - 1 - y : y])
            : [[0, CY], [0, CY + 1], [1, CY], [1, CY + 1]].map(([x, y]) => [dir === "E" ? W - 1 - x : x, y]);
          cases.forEach(([x, y]) => set(x, y, SCEAU));
          const [lx, ly] = cases[2]; m.lumieres.push({ x: lx + 0.5, y: ly + 0.5, r: 2.6, coul: "#b07cff", scint: 0.4 });
          p.x = dir === "O" ? 2.6 : dir === "E" ? W - 2.6 : p.x; p.y = dir === "N" ? 3 : dir === "S" ? H - 2.4 : p.y;
        }
        m.portes.push(p);
      });
      // sentiers : du portillon de chaque lot jusqu'au réseau existant
      const reseau = (x, y) => { const v = get(x, y); return (v === CHEMIN || v === PAVE || v === PONT) && !proteg[k(x, y)]; };
      lots.forEach(L => {
        const px0 = L.bx + (L.bw >> 1) - 1, y = L.ly1 + 1;
        const t = trajet([[px0, y], [px0 + 1, y]], reseau);
        pose(px0, y); pose(px0 + 1, y);
        if (t) { t.forEach(([x, yy]) => { pose(x, yy); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([i, j]) => degage(x + i, yy + j)); }); routes.push(t); }
      });
      // ---- 4. réverbères le long des allées, plates-bandes autour de la place
      const lampes = [];
      routes.forEach(t => t.forEach(([x, y], i) => {
        if (i % 7 !== 3 || surPlaceP(x, y)) return;
        for (const [dx, dy] of [[2, 0], [-1, 0], [0, 2], [0, -1]]) {
          const lx = x + dx, ly = y + dy, v = get(lx, ly);
          if ((v === HERBE || v === HERBE2 || v === FLEUR) && !proteg[k(lx, ly)] && lampes.every(([a, c]) => Math.abs(a - lx) + Math.abs(c - ly) > 4)) {
            lampes.push([lx, ly]); m.solEnt.add(lx + "," + ly);
            m.decor.push({ type: "lampe", x: lx + 0.5, y: ly + 0.85 }); m.lumieres.push({ x: lx + 0.5, y: ly - 0.6, r: 2.8, coul: "#ffcf7a", scint: 0.08 });
            break;
          }
        }
      }));
      for (let y = PY0 - 1; y <= PY1 + 1; y++) for (let x = PX0 - 1; x <= PX1 + 1; x++) {
        if (surPlaceP(x, y)) continue;
        const v = get(x, y); if ((v === HERBE || v === HERBE2) && Decor.hash2(x, y, sg) < 0.55 && b !== "citadelle" && b !== "volcan") set(x, y, FLEUR);
      }
      // ---- 5. vérification : tout lieu, tout passage et la place se rejoignent à pied ; sinon on taille un chemin
      const atteint = () => {
        const vu = new Uint8Array(W * H), f = [k(Math.floor(SPAWN.x), Math.floor(SPAWN.y))]; vu[f[0]] = 1;
        for (let i = 0; i < f.length; i++) { const x = f[i] % W, y = (f[i] / W) | 0;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const nn = k(nx, ny);
            if (vu[nn] || SOLIDES.has(carte[nn]) || m.solEnt.has(nx + "," + ny)) continue; vu[nn] = 1; f.push(nn); } }
        return vu;
      };
      const buts = () => m.entrees.map(e => [e.tx, e.ty + 1]).concat(m.portes.filter(p => p.vers.ouverte).map(p => [Math.floor(p.x), Math.floor(p.y)]));
      for (let passe = 0; passe < 3; passe++) {
        const vu = atteint(), manquants = buts().filter(([x, y]) => !vu[k(x, y)]);
        if (!manquants.length) break;
        manquants.forEach(([x, y]) => {
          const t = trajet([[x, y]], (a, c) => vu[k(a, c)], () => true);
          if (t) t.forEach(([a, c]) => { if (!proteg[k(a, c)] || get(a, c) !== CLOTURE) { if (!m.solEnt.has(a + "," + c)) { const v = get(a, c); if (SOLIDES.has(v)) set(a, c, v === EAU ? PONT : HERBE); } } });
        });
      }
      return true;
    }

    // ---- village de l'Encrier : ruelles, huit maisons, habitants et objets (interactions modifiables par l'enseignant)
    if (def.id === "village") {
      const degager = (x, y) => { const v = get(x, y); if (SOLIDES.has(v) && v !== EAU || v === BLE) set(x, y, HERBE); };
      // ruelles : celle des maisons du nord, celle du sud, celle de l'ouest, et la montée vers le nord
      for (let x = 4; x <= 43; x++) { pose(x, 9); pose(x, 10); pose(x, 26); pose(x, 27); }
      for (let x = 3; x < PX0; x++) { pose(x, CY); pose(x, CY + 1); }
      for (let y = 9; y < PY0; y++) { pose(CX, y); pose(CX + 1, y); }
      const parPlace = {}; (inter || []).forEach(it => parPlace[it.place] = it);
      Village.MAISONS.forEach(mh => {
        const hx = mh.x, hy = mh.y;
        for (let y = hy - 1; y <= hy + 2; y++) for (let x = hx - 1; x <= hx + 5; x++) degager(x, y);
        for (let x = hx; x < hx + 5; x++) { set(x, hy, TOIT); set(x, hy + 1, TOIT); set(x, hy + 2, MUR); }
        set(hx + 1, hy + 2, FENETRE); set(hx + 4, hy + 2, FENETRE);   // decor.js pose la porte juste à droite d'une fenêtre : au centre
        const it = parPlace[mh.id];
        m.maisons.push({ place: mh.id, x: hx, y: hy, id: it ? it.id : null });
        if (it) m.lumieres.push({ x: hx + 2.5, y: hy + 2.6, r: 2.2, coul: "#ffc36b", scint: 0.25 });
      });
      Village.EXTERIEURS.forEach(p => {
        const it = parPlace[p.id]; if (!it) return;
        for (let y = p.y - 1; y <= p.y + 1; y++) for (let x = p.x - 1; x <= p.x + 1; x++) degager(x, y);
        // un sentier d'herbe rejoint toujours la ruelle la plus proche : rien n'est jamais enfermé
        const ruelle = [9, 10, CY, CY + 1, 26, 27].reduce((a, r) => Math.abs(r - p.y) < Math.abs(a - p.y) ? r : a, 9);
        const sens = Math.sign(ruelle - p.y) || 1;
        for (let y = p.y + sens; y !== ruelle + sens; y += sens) degager(p.x, y);
        m.solEnt.add(p.x + "," + p.y);
        m.habitants.push({ id: it.id, x: p.x, y: p.y });
        if (it.apparence === "feu") m.lumieres.push({ x: p.x + 0.5, y: p.y + 0.2, r: 3, coul: "#ff9a3c", scint: 0.5 });
      });
      m.pnjs = [
        { id: "boutique", nom: "Magicien Berbra (boutique)", x: 21, y: 14.6, type: "marchand" },
        { id: "vestiaire", nom: "Miroir enchanté (vestiaire)", x: 26, y: 14.6, type: "miroir" },
        { id: "grimoire", nom: "Stèle du Grimoire (ta progression)", x: 21, y: 19.4, type: "stele" },
        { id: "carte", nom: "Table des cartes (voyage rapide)", x: 26, y: 19.4, type: "table" },
      ];
    } else {
      m.pnjs = [
        { id: "memo", nom: "Stèle du savoir (la leçon) : " + (def.lecon || def.nom), x: 21, y: 14.6, type: "stele" },
        { id: "carte", nom: "Table des cartes (voyage rapide)", x: 26, y: 19.4, type: "table" },
      ];
    }
    m.pnjs.forEach(p => m.solEnt.add(Math.floor(p.x) + "," + Math.floor(p.y)));
    [[PX0 + 0.2, PY0 + 0.2], [PX1 + 0.8, PY0 + 0.2], [PX0 + 0.2, PY1 + 0.6], [PX1 + 0.8, PY1 + 0.6]].forEach(([x, y]) => {
      m.decor.push({ type: "torche", x, y }); m.lumieres.push({ x, y: y - 0.5, r: 3, coul: "#ff9a3c", scint: 0.35 });
    });
    // ---- finitions posées après les chemins (elles ne bouchent jamais un passage)
    const loin = (x, y, dd) => m.entrees.every(e => Math.abs(e.tx + 0.5 - x) > dd + 1 || Math.abs(e.ty - y) > dd)
      && m.habitants.every(h => Math.abs(h.x - x) > 1 || Math.abs(h.y - y) > 1)
      && !(x >= PX0 - 2 && x <= PX1 + 2 && y >= PY0 - 2 && y <= PY1 + 2) && !(m.proteg && m.proteg[y * W + x]);
    const libreSol = (x, y) => { const v = get(x, y); return v === HERBE || v === HERBE2 || v === FLEUR; };
    const pres = (x, y, t) => get(x - 1, y) === t || get(x + 1, y) === t || get(x, y - 1) === t || get(x, y + 1) === t;
    if (b === "village") {
      // la plaine : champs de blé clôturés, au sud du village
      [[4, 28, 15, 30], [32, 28, 43, 30]].forEach(([x0, y0, x1, y1]) => {
        zone(x0, y0, x1, y1, (x, y) => { if (libreSol(x, y) && loin(x, y, 2)) set(x, y, (x === x0 || x === x1 || y === y0 || y === y1) ? CLOTURE : BLE); });
      });
    }
    if (b === "citadelle" || b === "ruines") {
      zone(3, 3, W - 4, H - 4, (x, y, r) => {
        const v = get(x, y);
        if ((v === PAVE || libreSol(x, y)) && pres(x, y, CHEMIN) && loin(x, y, 2) && (x + 2 * y) % 7 === 0 && r < (b === "citadelle" ? 0.7 : 0.25)) set(x, y, BRASERO);
      });
    }
    if (b === "archipel") {
      // des îles aux contours arrondis, reliées par des pontons
      for (let k = 0; k < 2; k++) {
        const copie = carte.slice();
        zone(3, 3, W - 4, H - 4, (x, y, r) => {
          if (copie[y * W + x] !== EAU) return;
          let n = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const w = copie[(y + j) * W + x + i]; if (w !== EAU && w !== PONT) n++; }
          if (n >= 3 && r < 0.65) set(x, y, HERBE);
        });
      }
      zone(3, 3, W - 4, H - 4, (x, y, r) => { if (libreSol(x, y) && loin(x, y, 1) && r < 0.1) set(x, y, ARBRE); });
    }
    if (["village", "foret", "lac", "marais"].includes(b)) zone(3, 3, W - 4, H - 4, (x, y, r) => { if (libreSol(x, y) && r < 0.005) set(x, y, CHAMPI); });
    m.lumieres.push(...Decor.lumieres(m, W, H));
    const u = Decor.univers(b);
    m.brumes = u.brume ? Array.from({ length: 10 }, () => ({ x: rnd() * W, y: rnd() * H, r: 3 + rnd() * 5, v: 0.15 + rnd() * 0.25 })) : [];
    m.nuages = u.nuages ? Array.from({ length: 5 }, () => ({ x: rnd() * W, y: rnd() * H, rx: 4 + rnd() * 5, ry: 2 + rnd() * 2, v: 0.4 + rnd() * 0.4 })) : [];
    return m;
  }

  /* ----------------------------------------------------------- dessin des tuiles (decor.js) */
  function rendreFond(m) { Decor.peindre(m, W, H); }

  /* ----------------------------------------------------------- sprites */
  const cacheStruct = {};
  function structure(type, verrou, biome) {
    const cle = type + verrou + biome;
    if (cacheStruct[cle]) return cacheStruct[cle];
    const cv = document.createElement("canvas"); cv.width = 32; cv.height = 32;
    const c = cv.getContext("2d");
    const r = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    if (type === "gardien") {
      r(11, 2, 10, 28, "#3a3744"); r(17, 2, 4, 28, "#2a2833"); r(13, 0, 6, 2, "#3a3744"); r(8, 28, 16, 4, "#2a2833");
      [6, 11, 16, 21].forEach(y => r(14, y, 4, 2, "#5fb4ff")); r(15, 8, 2, 1, "#bfe3ff");
    } else if (type === "boss") {
      r(2, 4, 28, 28, "#2a1616"); r(4, 6, 24, 26, "#3b1a1a"); r(6, 10, 20, 22, "#0a0405"); r(15, 10, 2, 22, "#2a1616");
      r(12, 0, 8, 7, "#d9d2c3"); r(13, 2, 2, 2, "#ff2a1a"); r(17, 2, 2, 2, "#ff2a1a"); r(14, 5, 4, 1, "#0a0405");
      r(2, 4, 3, 28, "#4a2020"); r(27, 4, 3, 28, "#4a2020"); for (let y = 12; y < 30; y += 6) { r(7, y, 18, 1, "#4a1d1d"); }
    } else {
      const P = Decor.univers(biome).pierre, p0 = Sprites.teinte(P[0], -0.2), p1 = Sprites.teinte(P[1], -0.15);
      r(2, 6, 28, 26, p0); r(24, 6, 6, 26, p1); r(8, 12, 16, 20, "#050308"); r(10, 10, 12, 2, "#050308");
      r(1, 4, 30, 3, Sprites.teinte(P[0], -0.05)); r(14, 3, 4, 4, "#6a5a8a"); r(15, 4, 2, 2, "#c79bff");
      for (let y = 9; y < 32; y += 5) { r(2, y, 6, 1, Sprites.teinte(p0, -0.25)); r(24, y + 2, 6, 1, Sprites.teinte(p1, -0.25)); }
      r(10, 26, 12, 6, "#120c1c");
      if (biome === "neige") { r(1, 2, 30, 3, "#eef4fc"); r(3, 1, 10, 1, "#ffffff"); }
      if (biome === "foret" || biome === "ruines" || biome === "marais" || biome === "jardin") { r(2, 8, 2, 9, "#2e5a26"); r(26, 12, 2, 7, "#2e5a26"); r(4, 4, 5, 1, "#3e6a2a"); }
      if (biome === "volcan") { r(10, 30, 12, 2, "#ff5a10"); r(12, 29, 8, 1, "#ffb040"); }
    }
    if (verrou) {
      c.strokeStyle = "#8d8d99"; c.lineWidth = 2; c.beginPath(); c.moveTo(4, 10); c.lineTo(28, 30); c.moveTo(28, 10); c.lineTo(4, 30); c.stroke();
      r(12, 16, 8, 7, "#c9a227"); r(13, 13, 6, 3, "#8d8d99"); r(15, 18, 2, 3, "#3b2a08");
    }
    cacheStruct[cle] = cv;
    return cv;
  }
  const cacheMonstre = {};
  function monstre(z) {
    const cle = z.image ? "img" + z.id + z.image.v : z.monstre.type + z.monstre.couleur;
    if (!cacheMonstre[cle]) { const cv = document.createElement("canvas"); Sprites.peindreMonstreZone(cv, z, z.image ? 3 : 1); cacheMonstre[cle] = cv; }
    return cacheMonstre[cle];
  }
  const cachePnj = {};
  function spritePnj(type) {
    if (cachePnj[type]) return cachePnj[type];
    const cv = document.createElement("canvas"); cv.width = 16; cv.height = 24;
    const c = cv.getContext("2d"); const r = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    if (type === "marchand") {   // le Magicien Berbra, réduit à 16 × 24
      Sprites.dessinerBerbra(0).peindre(cv, 1);   // 24 × 32 : il est plus grand que les autres PNJ
    } else if (type === "ancien-marchand") {
      r(4, 9, 8, 12, "#4a2a5a"); r(3, 12, 10, 9, "#4a2a5a"); r(5, 4, 6, 6, "#e0b48a"); r(4, 2, 8, 3, "#2a1a3a"); r(2, 4, 12, 1, "#2a1a3a");
      r(6, 6, 1, 1, "#111"); r(9, 6, 1, 1, "#111"); r(5, 9, 6, 3, "#ddd"); r(11, 13, 4, 5, "#8a5a2a"); r(12, 14, 2, 2, "#f1c40f"); r(4, 21, 3, 2, "#221"); r(9, 21, 3, 2, "#221");
    } else if (type === "miroir") {
      r(3, 1, 10, 20, "#6b4a1a"); r(4, 2, 8, 18, "#9fb8d8"); r(5, 3, 3, 10, "#d8e8ff"); r(2, 21, 12, 3, "#4a3010");
    } else if (type === "stele") {
      r(3, 4, 10, 18, "#3a3744"); r(4, 2, 8, 2, "#3a3744"); r(10, 4, 3, 18, "#2a2833"); r(5, 7, 5, 1, "#e6c35c"); r(5, 10, 5, 1, "#e6c35c"); r(5, 13, 4, 1, "#e6c35c"); r(1, 21, 14, 3, "#2a2833");
    } else {
      r(1, 10, 14, 4, "#5a3d27"); r(2, 14, 2, 9, "#3a2717"); r(12, 14, 2, 9, "#3a2717"); r(2, 7, 12, 4, "#d8c9a0"); r(4, 8, 3, 2, "#7a5a3a"); r(9, 8, 3, 1, "#3a6a3a"); r(8, 9, 1, 1, "#a33");
    }
    cachePnj[type] = cv;
    return cv;
  }
  /* Les poses d'un héros : 3 vues × (4 pas de marche + 1 respiration), dessinées à la première demande, en double taille
     (l'écran les réduit ou les agrandit en douceur : les pixels restent réguliers quelle que soit la distance). */
  function poses(avatar, palettes) {
    const p = {};
    ["face", "dos", "profil"].forEach(vue => {
      const l = p[vue] = [];
      [0, 1, 2, 3, 4].forEach(pas => Object.defineProperty(l, pas, { configurable: true, get() {
        const cv = document.createElement("canvas"); Sprites.dessinerAvatar(avatar, palettes, { vue, pas }).peindre(cv, 2);
        Object.defineProperty(l, pas, { value: cv }); return cv;
      } }));
    });
    return p;
  }
  // un héros posé au sol, origine aux pieds ; sa toile de 64 × 80 couvre 22 × 27,5 unités d'écran
  const LH = 22, HH = 27.5, PIEDS = 0.96;
  function poserHeros(img) { ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high"; ctx.drawImage(img, -LH / 2 * ECH, -HH * PIEDS * ECH, LH * ECH, HH * ECH); ctx.imageSmoothingEnabled = false; }
  const ombreHeros = (img, sx, sy, a, miroir) => Relief.ombre(ctx, img, sx, sy, img.width / 2, img.height * PIEDS, LH * ECH / img.width, a, miroir);
  function posesAvatar(avatar) {
    const cle = JSON.stringify(avatar);
    return cacheAvatars[cle] || (cacheAvatars[cle] = poses(avatar, palettesM));
  }
  /* Camarades : ils glissent vers leur dernière position connue ; ils ne bloquent jamais le passage. */
  function majAutres(liste) {
    const vus = new Set();
    for (const l of liste || []) {
      vus.add(l.id);
      let a = autres.get(l.id);
      if (!a) { a = { x: l.x, y: l.y, dist: 0, pas: 0, alpha: 0 }; autres.set(l.id, a); }
      Object.assign(a, { pseudo: l.pseudo, prof: l.prof, avatar: l.avatar, tx: l.x, ty: l.y, vue: l.vue, dir: l.dir, bouge: l.bouge, combat: l.combat, bulle: l.bulle });
    }
    for (const id of Array.from(autres.keys())) if (!vus.has(id)) autres.delete(id);
  }
  function bougerAutres(dt) {
    for (const a of autres.values()) {
      const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy);
      if (d > 6) { a.x = a.tx; a.y = a.ty; }                       // trop loin (téléportation) : il apparaît directement
      else if (d > 0.01) { const k = Math.min(1, dt * 7); a.x += dx * k; a.y += dy * k; a.dist += d * k; }
      a.pas = d > 0.03 || a.bouge ? Math.floor(a.dist / 0.42) % 4 : 4;
      a.alpha = Math.min(1, a.alpha + dt * 2);
    }
  }
  function dessinerBulle(x, y, texte) {
    ctx.font = "bold 13px 'DejaVu Sans', sans-serif";
    const l = Math.min(360, ctx.measureText(texte).width + 16), h = 24, bx = Math.round(x - l / 2), by = Math.round(y - h - 8);
    ctx.fillStyle = "rgba(250,244,228,.95)"; ctx.strokeStyle = "#3a2a1a"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(bx + 4, by); ctx.lineTo(bx + l - 4, by); ctx.quadraticCurveTo(bx + l, by, bx + l, by + 4); ctx.lineTo(bx + l, by + h - 4);
    ctx.quadraticCurveTo(bx + l, by + h, bx + l - 4, by + h); ctx.lineTo(x + 6, by + h); ctx.lineTo(x, by + h + 7); ctx.lineTo(x - 4, by + h);
    ctx.lineTo(bx + 4, by + h); ctx.quadraticCurveTo(bx, by + h, bx, by + h - 4); ctx.lineTo(bx, by + 4); ctx.quadraticCurveTo(bx, by, bx + 4, by); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#2a1a10"; ctx.textAlign = "center"; ctx.fillText(texte, x, by + 17, l - 10); ctx.textAlign = "left";
  }
  function majSpriteHeros(avatar, palettes) {
    palettesM = palettes;
    const cle = JSON.stringify(avatar);
    if (spriteHeros && spriteHeros.cle === cle) return;
    spriteHeros = Object.assign(poses(avatar, palettes), { cle });
  }

  // police des titres dessinés : pixel, sauf option « police classique » ou texte aéré
  function policePixel() {
    const cl = document.body.classList;
    return cl.contains("police-classique") || cl.contains("aere") ? "'DejaVu Serif', serif" : "'Pixelify Sans', 'DejaVu Sans', sans-serif";
  }
  /* ----------------------------------------------------------- changement de carte */
  function musique() { if (typeof Son !== "undefined" && M) Son.musiqueMonde(parId[M.def.id] || M.def); }
  function entrer(cid, x, y) {
    const m = mondes[cid]; if (!m) return false;
    if (!m.fond) rendreFond(m);
    const change = M !== m;
    M = m; heros.x = x; heros.y = y; chemin = null; cibleAuto = null; proche = null;
    cb.onProche && cb.onProche(null);
    if (change || !meteo) { meteo = Decor.creerMeteo(m.u.meteo, 1); empreintes = []; poussieres = []; autres.clear(); }
    fondu = performance.now() / 1000; camPrec = null;
    const d = m.def;
    banniere = { t0: performance.now() / 1000, titre: d.nom, sous: d.point ? "Point " + d.point + " — " + d.lecon : "Point de départ" };
    if (change) musique();
    sauverPosition();
    return true;
  }
  function passer(p) {
    if (!p.vers.ouverte) return;
    const arrivee = { N: [CX + 1, H - 1.7], S: [CX + 1, 1.7], O: [W - 1.7, CY + 1.05], E: [1.7, CY + 1.05] }[p.dir];
    // à pied, on passe simplement d'une carte à l'autre (fondu) : la téléportation est réservée à la Table des cartes
    if (tele) return;
    entrer(p.vers.id, arrivee[0], arrivee[1]);
  }

  /* Téléportation : le héros tourne sur lui-même dans une colonne de lumière, éclair blanc, puis se matérialise
     sur la nouvelle carte. Effets réduits : simple fondu. Le son est le MP3 « teleportation » (ou un son synthétisé). */
  function sonTele() { if (typeof Son !== "undefined" && Son.teleportation) Son.teleportation(); }
  function teleport(cid, x, y, placer) {
    if (!mondes[cid]) return false;
    if (tele && tele.t0 !== null) return true;   // déjà en route
    chemin = null; cibleAuto = null; touches.clear();
    if (proche) { proche = null; cb.onProche && cb.onProche(null); }
    const arriver = () => { entrer(cid, x, y); if (placer) placer(); sauverPosition(); };
    if (reduit) { sonTele(); arriver(); return true; }
    if (actif) { tele = { phase: "depart", t0: null, arriver }; return true; }
    // carte non affichée (table des cartes) : on change tout de suite, l'apparition se jouera au retour sur la carte
    arriver(); fondu = -99;
    tele = { phase: "arrivee", t0: null, cree: performance.now() / 1000 };
    return true;
  }
  function progTele() { return Math.min(1, (performance.now() / 1000 - tele.t0) / DUREE_TELE[tele.phase]); }
  function majTele() {
    const now = performance.now() / 1000;
    if (tele.t0 === null) {
      if (tele.cree && now - tele.cree > 30) { tele = null; return; }
      tele.t0 = now; sonTele();
      if (tele.phase === "arrivee" && banniere) banniere.t0 = now + 0.35;
    }
    if (progTele() < 1) return;
    if (tele.phase === "depart") {
      tele.arriver(); fondu = -99;
      if (banniere) banniere.t0 = now + 0.35;
      tele = { phase: "arrivee", t0: now };
    } else tele = null;
  }
  // pose du héros pendant la téléportation : vue, échelle, transparence
  function poseTele() {
    const p = progTele(), vues = ["face", "profil", "dos", "profil"];
    if (tele.phase === "depart") {
      const q = Math.floor(p * p * 28) % 4, fin = Math.max(0, (p - 0.55) / 0.45);
      return { vue: vues[q], dir: q === 3 ? -1 : 1, sx: 1 - fin * 0.85, sy: 1 + fin * 0.9, a: 1 - Math.max(0, (p - 0.8) / 0.2), lev: fin * 5 };
    }
    const d = Math.min(1, p / 0.7), q = Math.floor((1 - d) * (1 - d) * 20) % 4;
    return { vue: vues[q], dir: q === 3 ? -1 : 1, sx: 0.15 + 0.85 * d, sy: 1.9 - 0.9 * d, a: Math.min(1, p / 0.35), lev: (1 - d) * 5 };
  }
  // colonne de lumière, anneau runique et particules
  function dessinerTele(ecran, tp) {
    const p = progTele(), dep = tele.phase === "depart", [hx, hy] = ecran(heros.x, heros.y);
    const force = dep ? Math.min(1, p * 1.6) : Math.max(0, 1 - p * 1.15);
    if (force <= 0) return;
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    const larg = tp * (dep ? 0.25 + 0.75 * p : 0.15 + 0.9 * (1 - p));
    const g = ctx.createLinearGradient(hx - larg, 0, hx + larg, 0);
    g.addColorStop(0, "rgba(110,150,255,0)"); g.addColorStop(0.5, "rgba(200,225,255," + (0.7 * force).toFixed(3) + ")"); g.addColorStop(1, "rgba(110,150,255,0)");
    ctx.fillStyle = g; ctx.fillRect(hx - larg, 0, 2 * larg, hy + tp * 0.25);
    const r = tp * (1.1 + (dep ? p : 1 - p) * 0.9), gs = ctx.createRadialGradient(hx, hy, 0, hx, hy, r);
    gs.addColorStop(0, "rgba(170,200,255," + (0.6 * force).toFixed(3) + ")"); gs.addColorStop(1, "rgba(170,200,255,0)");
    ctx.fillStyle = gs; ctx.beginPath(); ctx.ellipse(hx, hy, r, r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(190,215,255," + (0.85 * force).toFixed(3) + ")"; ctx.lineWidth = ECH;
    ctx.setLineDash([3 * ECH, 4 * ECH]); ctx.lineDashOffset = -p * 50 * ECH;
    ctx.beginPath(); ctx.ellipse(hx, hy, tp * 0.95, tp * 0.4, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    for (let i = 0; i < 24; i++) {
      const ang = i * 2.399 + (dep ? p * 4 : -p * 3);
      let x, y, a;
      if (dep) { const f = (p * 1.8 + i / 24) % 1, rr = (1 - f) * 2.4 * tp; x = hx + Math.cos(ang) * rr; y = hy - tp * 0.7 + Math.sin(ang) * rr * 0.5 - f * tp * 0.5; a = f * force; }
      else { const f = (p * 1.4 + i / 24) % 1, rr = (0.3 + f) * 1.3 * tp; x = hx + Math.cos(ang) * rr; y = hy - tp * 0.3 + Math.sin(ang) * rr * 0.4 - f * 2 * tp; a = (1 - f) * force; }
      const t = ECH * (1 + (i % 3) * 0.6);
      ctx.fillStyle = "rgba(" + (i % 4 ? "205,225,255," : "255,240,200,") + a.toFixed(3) + ")"; ctx.fillRect(x - t / 2, y - t / 2, t, t);
    }
    ctx.restore();
  }

  /* ----------------------------------------------------------- déplacement */
  function libre(x, y) {
    const demi = 0.28;
    for (const [dx, dy] of [[-demi, -0.12], [demi, -0.12], [-demi, 0.18], [demi, 0.18]]) if (solide(Math.floor(x + dx), Math.floor(y + dy))) return false;
    return true;
  }
  function bfs(cx, cy) {
    const sx = Math.floor(heros.x), sy = Math.floor(heros.y);
    if (solide(cx, cy)) {
      let best = null, bd = 99;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (!solide(cx + dx, cy + dy)) { const d = Math.abs(dx) + Math.abs(dy) + (dy > 0 ? -0.5 : 0); if (d < bd) { bd = d; best = [cx + dx, cy + dy]; } }
      if (!best) return null; [cx, cy] = best;
    }
    const prec = new Int32Array(W * H).fill(-1), file = [sy * W + sx]; prec[sy * W + sx] = sy * W + sx;
    let tete = 0;
    while (tete < file.length) {
      const k = file[tete++], x = k % W, y = (k / W) | 0;
      if (x === cx && y === cy) break;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, nk = ny * W + nx;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || prec[nk] !== -1 || solide(nx, ny)) continue;
        prec[nk] = k; file.push(nk);
      }
    }
    const fin = cy * W + cx; if (prec[fin] === -1) return null;
    const res = []; let k = fin;
    while (k !== sy * W + sx) { res.unshift({ x: k % W + 0.5, y: ((k / W) | 0) + 0.5 }); k = prec[k]; }
    return res;
  }

  function interactifs() {
    const vil = [];
    M.habitants.forEach(h => { const it = inter[h.id]; if (it) vil.push({ genre: "village", obj: it, x: h.x + 0.5, y: h.y + 0.6, nom: it.nom }); });
    M.maisons.forEach(mh => { const it = mh.id && inter[mh.id]; if (it) vil.push({ genre: "village", obj: it, x: mh.x + 2.5, y: mh.y + 3.2, nom: "🚪 " + it.nom }); });
    return M.entrees.map(e => ({ genre: "zone", obj: e, x: e.x, y: e.y, nom: e.zone.nom })).concat(vil)
      .concat(M.pnjs.map(p => ({ genre: "pnj", obj: p, x: p.x + 0.5, y: p.y + 0.6, nom: p.nom })))
      .concat(M.portes.map(p => ({ genre: "porte", obj: p, x: p.x, y: p.y,
        nom: (p.vers.ouverte ? "➜ " : p.vers.verrou ? "🔒 Verrouillé — " : "🔒 Scellé — ") + (p.vers.point ? "Point " + p.vers.point + " : " : "") + p.vers.nom })));
  }

  function maj(dt) {
    bougerAutres(dt);
    if (tele) { majTele(); if (tele) return; }
    let vx = 0, vy = 0;
    if (touches.has("haut")) vy -= 1; if (touches.has("bas")) vy += 1;
    if (touches.has("gauche")) vx -= 1; if (touches.has("droite")) vx += 1;
    if (!vx && !vy) [vx, vy] = manche;            // stick de la manette : toutes les directions
    if (vx || vy) { chemin = null; cibleAuto = null; }
    else if (chemin && chemin.length) {
      const c = chemin[0], dx = c.x - heros.x, dy = c.y - heros.y, d = Math.hypot(dx, dy);
      if (d < 0.12) chemin.shift(); else { vx = dx / d; vy = dy / d; }
    }
    const n = Math.hypot(vx, vy), x0 = heros.x, y0 = heros.y;
    if (n) {
      vx /= n; vy /= n;
      const pas = VITESSE * dt;
      if (libre(heros.x + vx * pas, heros.y)) heros.x += vx * pas;
      if (libre(heros.x, heros.y + vy * pas)) heros.y += vy * pas;
      // orientation : profil, dos ou face (les diagonales gardent la vue en cours)
      const ax = Math.abs(vx), ay = Math.abs(vy);
      if (ax > ay + 0.15) { heros.vue = "profil"; heros.dir = vx > 0 ? 1 : -1; }
      else if (ay > ax + 0.15) heros.vue = vy < 0 ? "dos" : "face";
      else if (heros.vue === "profil") heros.dir = vx > 0 ? 1 : -1;
      else heros.vue = vy < 0 ? "dos" : "face";
    }
    const dep = Math.hypot(heros.x - x0, heros.y - y0);
    heros.bouge = dep > 0.0004;
    if (heros.bouge) {
      // la foulée suit la distance parcourue : les pieds ne glissent pas
      heros.dist += dep;
      const p = Math.floor(heros.dist / 0.42) % 4;
      if (p !== heros.pas) { heros.pas = p; if (p % 2 === 1) pied(); }
    } else { heros.pas = 0; }
    for (const p of poussieres) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 0.6 * dt; }
    poussieres = poussieres.filter(p => p.age < p.vie);
    // franchir un passage
    const bord = heros.y < 1 ? "N" : heros.y > H - 1 ? "S" : heros.x < 1 ? "O" : heros.x > W - 1 ? "E" : null;
    if (bord) { const p = M.portes.find(p => p.dir === bord); if (p) { passer(p); return; } }
    // objet le plus proche
    let p = null, pd = RAYON_INTERACTION;
    for (const o of interactifs()) { const d = Math.hypot(o.x - heros.x, o.y - heros.y); if (d < pd) { pd = d; p = o; } }
    const cleP = p ? p.genre + p.nom : null, cleA = proche ? proche.genre + proche.nom : null;
    if (cleP !== cleA) { proche = p; cb.onProche && cb.onProche(p); }
    if (p && p.genre === "zone" && !decouvertes.has(p.obj.zone.id)) { decouvertes.add(p.obj.zone.id); sauverPosition(); }
    if (cibleAuto && p && p.nom === cibleAuto.nom && (!chemin || !chemin.length)) { const c = cibleAuto; cibleAuto = null; interagir(c); }
  }

  /* Un pas posé : empreinte dans la neige, le sable ou la boue, et un nuage de poussière. */
  function pied() {
    const v = get(Math.floor(heros.x), Math.floor(heros.y)), u = M.u || {};
    const tendre = v === HERBE || v === HERBE2 || v === FLEUR || v === CHEMIN || v === MARAIS;
    const cote = heros.pas === 1 ? 1 : -1;
    if (u.empreintes && tendre && (M.def.biome !== "archipel" || v === CHEMIN)) {
      empreintes.push({ x: heros.x + (heros.vue === "profil" ? 0 : cote * 0.09), y: heros.y + (heros.vue === "profil" ? cote * 0.06 : 0), t0: performance.now() / 1000, pr: heros.vue === "profil" });
      if (empreintes.length > 90) empreintes.shift();
    }
    const eau = v === MARAIS || v === PONT;
    for (let i = 0; i < (eau ? 1 : 3); i++) poussieres.push({ x: heros.x + (Math.random() - 0.5) * 0.3, y: heros.y + 0.02, vx: (Math.random() - 0.5) * 0.6, vy: -0.15 - Math.random() * 0.3,
      age: 0, vie: eau ? 0.7 : 0.45 + Math.random() * 0.25, coul: u.poussiere || "#8a7458", rond: eau });
    if (poussieres.length > 60) poussieres.splice(0, poussieres.length - 60);
  }

  function interagir(o) {
    if (tele) return;
    o = o || proche; if (!o) return;
    if (o.genre === "zone") cb.onZone && cb.onZone(o.obj.zone);
    else if (o.genre === "porte") { if (o.obj.vers.ouverte) { chemin = bfs(Math.floor(o.obj.x), Math.floor(o.obj.y)); } else cb.onScelle && cb.onScelle(o.obj.vers); }
    else if (o.genre === "village") cb.onVillage && cb.onVillage(o.obj);
    else cb.onPnj && cb.onPnj(o.obj.id);
  }

  /* ----------------------------------------------------------- vue en relief (relief.js)
     Le même code dessine les deux vues : « ecran(x, y, hauteur) » donne la place à l'écran d'un point de la carte,
     et ECH (pixels d'écran par pixel de dessin) suit la profondeur de chaque figurine. */
  let vueRelief = false, cam = null, foyer = null, scene = null;
  const CLE_VUE = "grimoire-graphismes";         // réglage propre au poste : il dépend de la machine, pas de l'élève
  let prefVue = localStorage.getItem(CLE_VUE) || "auto";                 // auto | relief | plat
  // paliers du relief : 4 tout, 3 sans halos ni flou, 2 et 1 image réduite. 0 : ancienne vue à plat, sur demande seulement
  // (mesuré sans carte graphique : elle coûte autant que le palier 4, et bien plus que le palier 2)
  const TAILLE_IMAGE = { 2: 0.62, 1: 0.45 };
  let niveauAuto = Math.max(1, Math.min(4, Number(localStorage.getItem(CLE_VUE + "-niveau")) || 4));
  let mesure = { n: 0, s: 0 }, lentes = 0;
  function niveauVue() { return prefVue === "relief" ? 4 : prefVue === "plat" ? 0 : niveauAuto; }
  // poste trop lent (moins de 30 images par seconde) : on retire des effets, puis on réduit l'image. Mesure sur 2 s environ.
  function surveiller(dt) {
    if (prefVue !== "auto" || niveauAuto === 1 || document.hidden || tele) { mesure = { n: 0, s: 0 }; return; }
    mesure.n++; mesure.s += dt;
    if (mesure.n < 20 || mesure.s < 2) return;
    // deux mesures lentes de suite : un chargement ou un à-coup isolé ne dégrade pas le poste
    lentes = mesure.s / mesure.n > 0.033 ? lentes + 1 : 0; mesure = { n: 0, s: 0 };
    if (lentes >= 2) { lentes = 0; niveauAuto--; localStorage.setItem(CLE_VUE + "-niveau", niveauAuto); }
  }
  // figurines immobiles : leurs ombres sont peintes dans le sol, et le décor des combats les reprend
  const cacheDecor = {};
  function figurineDecor(type) {
    if (cacheDecor[type]) return cacheDecor[type];
    const lampe = type === "lampe", cv = document.createElement("canvas"); cv.width = lampe ? 10 : 6; cv.height = lampe ? 30 : 12;
    const c = cv.getContext("2d"), r = (x, y, w, h, k) => { c.fillStyle = k; c.fillRect(x, y, w, h); };
    if (lampe) { r(4, 8, 2, 22, "#1e1c24"); r(2, 28, 6, 2, "#1e1c24"); r(1, 1, 8, 2, "#1e1c24"); r(2, 8, 6, 1, "#1e1c24"); r(2, 3, 6, 5, "#ffd27a"); r(4, 4, 2, 3, "#fff2c0"); r(2, 3, 1, 5, "#1e1c24"); r(7, 3, 1, 5, "#1e1c24"); }
    else r(2, 2, 2, 10, "#2b1d12");
    return (cacheDecor[type] = cv);
  }
  function fixes(m) {
    const f = [], B = m.def.biome, pied = (img, x, y, o) => f.push(Object.assign({ x, y, img, ax: img.width / 2, ay: img.height }, o));
    m.entrees.forEach(e => {
      if (e.lot) pied(Batisses.sprite(B, estBoss(e.zone), e.zone.statut.verrouillee).cv, e.lot.bx + e.lot.bw / 2, e.lot.by + e.lot.bh, { zone: e.zone.id });
      else pied(structure(e.zone.type === "boss_lecon" ? "boss" : e.zone.type, e.zone.statut.verrouillee, B), e.tx + 1, e.ty + 1, { zone: e.zone.id });
    });
    m.maisons.forEach((h, i) => pied(Batisses.facade(i), h.x + 2.5, h.y + 3));
    m.decor.forEach(d => pied(figurineDecor(d.type), d.x, d.y, { flamme: d.type === "lampe" ? 0 : 0.6 }));
    return f;
  }
  function relief(m) {
    if (!m.fond) rendreFond(m);
    if (!m.relief) {
      Object.values(mondes).forEach(x => { if (x !== m && x !== M) x.relief = null; });   // une grande image par carte : on ne garde que les utiles
      m.relief = Relief.preparer(m, W, H, fixes(m).concat(m.pnjs.map(p => { const s = spritePnj(p.type); return { x: p.x + 0.5, y: p.y + 0.6, img: s, ax: s.width / 2, ay: s.height }; })));
    }
    return m.relief;
  }
  // eau, lave, marais : animés dans l'image du sol, douze fois par seconde, puis projetés avec lui
  function solVivant(r, t, y0, y1) {
    if (!M.liquides.length || reduit) return r.sol;
    if (!r.vivant) { r.vivant = Object.assign({}, r.sol, { cv: document.createElement("canvas") }); r.vivant.cv.width = r.base.width; r.vivant.cv.height = r.base.height; r.vivant.ctx = r.vivant.cv.getContext("2d"); r.vivant.ctx.drawImage(r.base, 0, 0); }
    if (Math.abs(t - r.tVivant) < 1 / 12) return r.vivant;
    r.tVivant = t;
    const c = r.vivant.ctx, a = Math.max(0, Math.floor(y0)), b = Math.min(H, Math.ceil(y1) + 1), X = -r.sol.ox * T, Y = (a - r.sol.oy) * T;
    if (b <= a) return r.vivant;
    c.drawImage(r.base, X, Y, W * T, (b - a) * T, X, Y, W * T, (b - a) * T);
    Decor.animerLiquides(c, M, t, (x, y) => [(x - r.sol.ox) * T, (y - r.sol.oy) * T], 1, { x0: 0, x1: W, y0: a, y1: b - 1, sansRive: true });
    return r.vivant;
  }
  // le regard devance un peu le héros quand il descend : de ce côté, l'écran montre moins de chemin
  function majFoyer(dt) {
    const avance = heros.bouge && heros.vue === "face" ? 1.5 : heros.bouge && heros.vue === "dos" ? -0.6 : 0.3;
    if (!foyer || foyer.m !== M) foyer = { m: M, a: 0.3 };
    foyer.a += (avance - foyer.a) * Math.min(1, (dt || 0) * 2.2);
    foyer.x = Math.max(11, Math.min(W - 11, heros.x)); foyer.y = Math.max(6, Math.min(H - 2.5, heros.y + foyer.a));
  }
  // ce qui se dresse entre l'œil et la scène s'efface au bas de l'écran
  function effacement(by) { return vueRelief ? Math.max(0, Math.min(1, 1 - (by / cam.ch - 1.03) / 0.2)) : 1; }

  /* ----------------------------------------------------------- rendu */
  function dessinerObjet(ob, t, ecran) {
    const o = ob.o, cv = o.cv, w = cv.width, h = cv.height;
    const [bx, by] = ecran(ob.tx + 0.5, ob.ty + 1);
    const x = bx - Math.round(o.ax * ECH), y = by - (o.ay + 1) * ECH;
    if (x > canvas.width || x + w * ECH < 0 || y > canvas.height) return;
    // le héros caché derrière un grand objet le voit devenir translucide
    const cache = o.haut && heros.y < ob.ty + 1 && heros.y > ob.ty + 1 - h / T / (vueRelief ? Relief.PENTE : 1) && Math.abs(heros.x - (ob.tx + 0.5)) < w / T / 2;
    ctx.globalAlpha = (cache ? 0.5 : 1) * effacement(by);
    if (o.balance) {
      const dx = Math.round(Math.sin(t * 1.15 + ob.ph) * o.balance * 1.25), coupe = Math.floor(h * 0.55);
      ctx.drawImage(cv, 0, coupe, w, h - coupe, x, y + coupe * ECH, w * ECH, (h - coupe) * ECH);
      const j = vueRelief ? 1 : 0;   // une rangée de recouvrement : aux tailles non entières, pas de couture entre les deux moitiés
      ctx.drawImage(cv, 0, 0, w, coupe + j, x + dx * ECH, y, w * ECH, (coupe + j) * ECH);
    } else ctx.drawImage(cv, x, y, w * ECH, h * ECH);
    ctx.globalAlpha = 1;
    if (ob.flamme) Decor.flamme(ctx, bx, y + 4 * ECH, t, ECH, ob.ph);
  }

  function rendre(t, dt) {
    const ecranCtx = ctx, CW = canvas.width, CH = canvas.height, niveau = niveauVue(), ECH0 = ECH, u = M.u;
    vueRelief = niveau > 0;
    // image réduite (paliers 2 et 1, ou très grand écran) : la scène est dessinée à part puis agrandie ; les textes restent nets
    const res = !vueRelief ? 1 : Math.min(1, 1920 / CW, 1080 / CH) * (TAILLE_IMAGE[niveau] || 1);
    const cw = Math.round(CW * res), ch = Math.round(CH * res);
    if (res < 1) {
      if (!scene) scene = document.createElement("canvas");
      if (scene.width !== cw || scene.height !== ch) { scene.width = cw; scene.height = ch; }
      ctx = scene.getContext("2d");
    }
    ECH = ECH0 * res;
    const ECHB = ECH, tp = T * ECH;
    let ecran, vue, camX, camY, rel = null;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#050308"; ctx.fillRect(0, 0, cw, ch);
    if (vueRelief) {
      rel = relief(M); majFoyer(dt);
      cam = Relief.camera(foyer.x, foyer.y, tp, cw, ch); ecran = cam.ecran;
      camX = foyer.x * tp; camY = foyer.y * tp;
      vue = { x0: 0, y0: Math.max(rel.y0, Math.floor(cam.sol(0, 0)[1])), x1: W, y1: Math.min(rel.y1, Math.ceil(cam.sol(0, ch)[1]) + 4) };
      Relief.sol(ctx, cam, solVivant(rel, t, vue.y0, vue.y1));
    } else {
      camX = heros.x * tp - cw / 2; camY = heros.y * tp - ch / 2;
      camX = Math.max(0, Math.min(W * tp - cw, camX)); camY = Math.max(0, Math.min(H * tp - ch, camY));
      if (W * tp < cw) camX = (W * tp - cw) / 2; if (H * tp < ch) camY = (H * tp - ch) / 2;
      camX = Math.round(camX); camY = Math.round(camY);
      ctx.drawImage(M.fond, 0, 0, W * T, H * T, -camX, -camY, W * tp, H * tp);
      ecran = (x, y, z) => [Math.round(x * tp - camX), Math.round((y - (z || 0)) * tp - camY)];
      vue = { x0: Math.floor(camX / tp) - 1, y0: Math.floor(camY / tp) - 1, x1: Math.ceil((camX + cw) / tp) + 1, y1: Math.ceil((camY + ch) / tp) + 1 };
      Decor.animerLiquides(ctx, M, t, ecran, ECH, vue);
    }
    // échelle à la profondeur y ; « sur » : textes et repères dessinés après la lumière et le flou, donc toujours lisibles
    const echelle = y => vueRelief ? cam.echelle(y) / T : ECHB;
    const sur = [], dessus = (y, f) => { if (vueRelief) sur.push([y, f]); else f(); };
    let cacheHeros = false;

    // empreintes qui s'effacent
    empreintes = empreintes.filter(e => t - e.t0 < 9);
    ctx.fillStyle = u.nom === "neige" ? "#5a6a8a" : u.nom === "marais" ? "#141a0c" : "#6a4a26";
    for (const e of empreintes) {
      ctx.globalAlpha = 0.45 * (1 - (t - e.t0) / 9);
      ECH = echelle(e.y); const [sx, sy] = ecran(e.x, e.y); ctx.fillRect(sx - ECH, sy - ECH, (e.pr ? 3 : 2) * ECH, (e.pr ? 1 : 2) * ECH);
    }
    ctx.globalAlpha = 1;
    // ombres des nuages qui passent
    if (M.nuages.length) {
      for (const n of M.nuages) {
        const x = ((n.x + t * n.v) % (W + 16)) - 8, [sx, sy] = ecran(x, n.y), r = n.rx * echelle(n.y) * T;
        if (sx < -r || sx > cw + r || sy < -r || sy > ch + r) continue;
        const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
        g.addColorStop(0, "rgba(0,0,0,.13)"); g.addColorStop(0.6, "rgba(0,0,0,.08)"); g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.save(); ctx.translate(sx, sy); ctx.scale(1, n.ry / n.rx); ctx.translate(-sx, -sy);
        ctx.fillStyle = g; ctx.fillRect(sx - r, sy - r, 2 * r, 2 * r); ctx.restore();
      }
    }
    // poussière soulevée par les pas
    for (const p of poussieres) {
      const a = 1 - p.age / p.vie, [sx, sy] = ecran(p.x, p.y); ECH = echelle(p.y);
      if (p.rond) { ctx.globalAlpha = 0.6 * a; ctx.strokeStyle = "#a8c0a0"; ctx.lineWidth = ECH * 0.6; ctx.beginPath(); ctx.ellipse(sx, sy, (2 + p.age * 14) * ECH, (1 + p.age * 6) * ECH, 0, 0, Math.PI * 2); ctx.stroke(); }
      else { ctx.globalAlpha = 0.55 * a; ctx.fillStyle = p.coul; const r = (1.5 + p.age * 5) * ECH; ctx.fillRect(sx - r / 2, sy - r / 2, r, r); }
    }
    ctx.globalAlpha = 1;

    const ents = [];
    if (vueRelief) {
      for (let ty = vue.y0; ty <= vue.y1; ty++) {
        const demi = cw / 2 / cam.echelle(ty + 1) + 1.5;
        for (const ob of rel.objets[ty] || []) if (Math.abs(ob.tx + 0.5 - foyer.x) < demi) ents.push({ y: ty + 0.999, f: () => dessinerObjet(ob, t, ecran) });
        for (const bl of rel.rangs[ty] || []) ents.push({ y: ty + 0.998, f: () => {
          const by = ecran(0, bl.y + 1)[1]; ctx.globalAlpha = effacement(by);
          if (ctx.globalAlpha > 0) Relief.dessinerBloc(ctx, cam, rel, bl);
          ctx.globalAlpha = 1;
          if (heros.y < bl.y && heros.y > bl.y - bl.h / Relief.PENTE && heros.x > bl.x0 - 0.5 && heros.x < bl.x1 + 0.5) cacheHeros = true;
        } });
      }
      // façades des maisons du village, sceaux dressés en travers des passages
      M.maisons.forEach((mh, i) => ents.push({ y: mh.y + 3, f: () => {
        const [sx, sy] = ecran(mh.x + 2.5, mh.y + 3), im = Batisses.facade(i), derriere = heros.y < mh.y + 3 && heros.y > mh.y - 0.6 && Math.abs(heros.x - mh.x - 2.5) < 2.8;
        ctx.globalAlpha = (derriere ? 0.55 : 1) * effacement(sy); ctx.drawImage(im, sx - 40 * ECH, sy - 62 * ECH, 80 * ECH, 62 * ECH); ctx.globalAlpha = 1;
      } }));
      for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) if (get(tx, ty) === SCEAU) ents.push({ y: ty + 0.9, f: () => {
        const [sx, sy] = ecran(tx, ty + 0.9), p = 0.75 + (reduit ? 0 : 0.2 * Math.sin(t * 2.4 + tx + ty));
        ctx.globalAlpha = p; ctx.drawImage(M.fond, tx * T, ty * T, T, T, sx, sy - 20 * ECH, T * ECH + 1, 20 * ECH); ctx.globalAlpha = 1;
      } });
    } else for (let ty = Math.max(0, vue.y0); ty <= Math.min(H - 1, vue.y1 + 3); ty++) for (const ob of M.objets[ty]) {
      if (ob.tx < vue.x0 - 2 || ob.tx > vue.x1 + 2) continue;
      ents.push({ y: ty + 0.999, f: () => dessinerObjet(ob, t, ecran) });
    }
    M.entrees.filter(e => e.lot).forEach(e => {
      const L = e.lot, st = e.zone.statut, verrou = st.verrouillee, boss = estBoss(e.zone), sp = Batisses.sprite(M.def.biome, boss, verrou);
      ents.push({ y: L.by + L.bh, f: () => {
        const [sx, sy] = ecran(L.bx, L.by + L.bh, sp.hTuiles);
        // le héros passé derrière le toit le voit devenir translucide
        const derriere = heros.y < L.by + L.bh && heros.y > L.by + L.bh - sp.hTuiles && heros.x > L.bx - 0.3 && heros.x < L.bx + L.bw + 0.3;
        ctx.globalAlpha = (derriere ? 0.55 : 1) * effacement(sy + sp.cv.height * ECH);
        ctx.drawImage(sp.cv, sx, sy, sp.cv.width * ECH, sp.cv.height * ECH);
        ctx.globalAlpha = 1;
        if (st.victoires > 0) { const [vx, vy] = ecran(L.bx + L.bw - 0.5, L.by + L.bh, 0.2); ctx.fillStyle = "#e6c35c"; ctx.font = "bold " + (6 * ECH) + "px monospace"; ctx.textAlign = "center"; ctx.fillText("✦", vx, vy); ctx.textAlign = "left"; }
      } });
      if (!verrou) ents.push({ y: e.garde.y, f: () => {
        // le gardien des lieux attend devant la porte, il respire
        const mo = monstre(e.zone), ph = t * 2.2 + L.bx, taille = (boss ? 24 : 16) * ECH, souffle = reduit ? 0 : Math.sin(ph * 1.5) * 0.05;
        const mw = taille * (1 - souffle * 0.6), mh = taille * (1 + souffle), [gx, gy] = ecran(e.garde.x, e.garde.y);
        if (vueRelief) Relief.ombre(ctx, mo, gx, gy, mo.width / 2, mo.height, mw / mo.width, 1);
        ctx.fillStyle = "rgba(0,0,0,.4)"; ctx.beginPath(); ctx.ellipse(gx, gy, taille * 0.36, 1.6 * ECH, 0, 0, Math.PI * 2); ctx.fill();
        ctx.drawImage(mo, gx - mw / 2, gy - mh + ECH, mw, mh);
      } });
    });
    M.entrees.filter(e => !e.lot).forEach(e => ents.push({ y: e.ty + 1, f: () => {
      const st = e.zone.statut, verrou = st.verrouillee, typ = e.zone.type === "boss_lecon" ? "boss" : e.zone.type;
      const [sx, sy] = ecran(e.tx, e.ty + 1, 2);
      ctx.drawImage(structure(typ, verrou, M.def.biome), sx, sy, 32 * ECH, 32 * ECH);
      if (!verrou) {
        // le gardien des lieux flotte et respire au-dessus de l'entrée
        const mo = monstre(e.zone), ph = t * 2.2 + e.tx, bob = Math.sin(ph) * 4, souffle = Math.sin(ph * 1.5) * 0.05;
        const mw = 16 * ECH * (1 - souffle * 0.6), mh = 16 * ECH * (1 + souffle);
        ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.beginPath(); ctx.ellipse(sx + 16 * ECH, sy - 3 * ECH, 6 * ECH * (1 - bob / 30), 1.5 * ECH, 0, 0, Math.PI * 2); ctx.fill();
        ctx.drawImage(mo, sx + 16 * ECH - mw / 2, sy - 4 * ECH + bob - mh, mw, mh);
      }
      if (st.victoires > 0) { ctx.fillStyle = "#e6c35c"; ctx.font = "bold " + (6 * ECH) + "px monospace"; ctx.fillText("✦", sx + 26 * ECH, sy + 4 * ECH); }
    } }));
    M.pnjs.forEach(p => ents.push({ y: p.y + 0.5, f: () => {
      const [sx, sy] = ecran(p.x, p.y + 0.6, 1.5);
      if (p.type === "marchand") ctx.drawImage(spritePnj(p.type), sx - 4 * ECH, sy - 8 * ECH + Math.sin(t * 1.6 + p.x) * 2, 24 * ECH, 32 * ECH);
      else ctx.drawImage(spritePnj(p.type), sx, sy, 16 * ECH, 24 * ECH);
    } }));
    const marque = (x, y, z, ph) => dessus(y, () => {   // « ! » doré : découverte pas encore faite
      const [sx, sy] = ecran(x, y, z), b = reduit ? 0 : Math.round(Math.sin(t * 4 + ph) * 2) * ECH;
      ctx.fillStyle = "rgba(10,6,14,.8)"; ctx.fillRect(sx - 3 * ECH, sy - 9 * ECH + b, 6 * ECH, 9 * ECH);
      ctx.fillStyle = "#ffd75e"; ctx.fillRect(sx - ECH, sy - 8 * ECH + b, 2 * ECH, 5 * ECH); ctx.fillRect(sx - ECH, sy - 2 * ECH + b, 2 * ECH, ECH);
    });
    M.maisons.forEach(mh => ents.push({ y: mh.y + 2.99, f: () => {
      const it = mh.id && inter[mh.id];
      if (it && !it.fait) marque(mh.x + 2.5, mh.y + 3, vueRelief ? 1.9 : 1.4, mh.x);
    } }));
    M.habitants.forEach(h => { const it = inter[h.id]; if (!it) return; ents.push({ y: h.y + 0.5, f: () => {
      const objet = it.type === "objet", sp = objet ? Village.objet(it.apparence) : Village.personnage(it.apparence);
      const [sx, sy] = ecran(h.x, h.y + 0.6, 1.5), souffle = !objet && !reduit && (t + h.x * 0.37) % 1.8 < 0.9 ? ECH : 0;
      const animal = !objet && Village.PERSONNAGES[it.apparence] && Village.PERSONNAGES[it.apparence].animal;
      if (vueRelief) Relief.ombre(ctx, sp, sx + 8 * ECH, sy + 23.5 * ECH, sp.width / 2, sp.height, 16 / sp.width * ECH, 1);
      ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.beginPath(); ctx.ellipse(sx + 8 * ECH, sy + 23 * ECH, 6 * ECH, 1.5 * ECH, 0, 0, Math.PI * 2); ctx.fill();
      if (animal && Math.sin(t * 0.7 + h.x) < 0) { ctx.save(); ctx.translate(sx + 16 * ECH, 0); ctx.scale(-1, 1); ctx.drawImage(sp, 0, sy + souffle, 16 * ECH, 24 * ECH - souffle); ctx.restore(); }
      else ctx.drawImage(sp, sx, sy + souffle, 16 * ECH, 24 * ECH - souffle);
      if (it.apparence === "feu") Decor.flamme(ctx, sx + 8 * ECH, sy + 16 * ECH, t, ECH * 0.8, h.x);
      if (it.apparence === "fontaine" && !reduit) { ctx.fillStyle = "#dff9fb"; ctx.fillRect(sx + (7 + Math.round(Math.sin(t * 6) )) * ECH, sy + (3 + (t * 8 | 0) % 4) * ECH, ECH, ECH); }
      if (!it.fait) marque(h.x + 0.5, h.y + 0.6, 1.7, h.x);
    } }); });
    M.decor.forEach(d => ents.push({ y: d.y, f: () => {
      const [sx, sy] = ecran(d.x, d.y);
      if (d.type === "lampe") {   // réverbère : poteau de fer, lanterne allumée
        ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.beginPath(); ctx.ellipse(sx, sy, 4 * ECH, 1.3 * ECH, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#1e1c24"; ctx.fillRect(sx - ECH, sy - 22 * ECH, 2 * ECH, 22 * ECH); ctx.fillRect(sx - 3 * ECH, sy - 2 * ECH, 6 * ECH, 2 * ECH);
        ctx.fillRect(sx - 4 * ECH, sy - 29 * ECH, 8 * ECH, 2 * ECH); ctx.fillRect(sx - 3 * ECH, sy - 22 * ECH, 6 * ECH, ECH);
        ctx.fillStyle = "#ffd27a"; ctx.fillRect(sx - 3 * ECH, sy - 27 * ECH, 6 * ECH, 5 * ECH);
        ctx.fillStyle = "#fff2c0"; ctx.fillRect(sx - ECH, sy - 26 * ECH, 2 * ECH, 3 * ECH);
        ctx.fillStyle = "#1e1c24"; ctx.fillRect(sx - 3 * ECH, sy - 27 * ECH, ECH, 5 * ECH); ctx.fillRect(sx + 2 * ECH, sy - 27 * ECH, ECH, 5 * ECH);
        return;
      }
      ctx.fillStyle = "#2b1d12"; ctx.fillRect(sx - ECH, sy - 10 * ECH, 2 * ECH, 10 * ECH);
      Decor.flamme(ctx, sx, sy - 9 * ECH, t, ECH * 0.7, d.x * 3);
    } }));
    // camarades : translucides, avec leur pseudo (⚔ s'ils sont en combat) et leur parole
    if (palettesM) for (const a of autres.values()) ents.push({ y: a.y - 0.001, f: () => {
      const poses = posesAvatar(a.avatar), w = 16 * ECH, h = 20 * ECH, [sx, sy] = ecran(a.x, a.y);
      if (vueRelief) ombreHeros(poses[a.vue || "face"][4], sx, sy, 0.6 * a.alpha, a.vue === "profil" && a.dir < 0);
      ctx.globalAlpha = 0.3 * a.alpha; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(sx, sy + 2, w * 0.26, h * 0.065, 0, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.translate(sx, sy); if (a.vue === "profil" && a.dir < 0) ctx.scale(-1, 1);
      ctx.globalAlpha = (a.combat ? 0.4 : 0.62) * a.alpha; if (a.combat) ctx.filter = "grayscale(.7)";
      poserHeros(poses[a.vue || "face"][a.combat ? 4 : a.pas]); ctx.restore(); ctx.globalAlpha = 1;
      dessus(a.y, () => {
      const [sx, sy] = ecran(a.x, a.y), h = 20 * ECH;
      ctx.globalAlpha = a.alpha; ctx.font = "bold 12px 'DejaVu Sans', sans-serif"; ctx.textAlign = "center";
      const ico = a.combat && typeof Icones !== "undefined" ? 14 : 0, l = ctx.measureText(a.pseudo).width + 10 + ico;
      ctx.fillStyle = "rgba(0,0,0,.6)"; ctx.fillRect(sx - l / 2, sy - h - 16, l, 16);
      if (ico) ctx.drawImage(Icones.image("epees"), sx - l / 2 + 4, sy - h - 13, 10, 10);
      ctx.fillStyle = a.prof ? "#8ad0ff" : a.combat ? "#ffb070" : "#e8dcc0"; ctx.fillText(a.pseudo, sx + ico / 2, sy - h - 4); ctx.textAlign = "left";
      if (a.bulle) dessinerBulle(sx, sy - h - 16, a.bulle);
      ctx.globalAlpha = 1;
      });
    } });
    const dessinerHeros = () => {
      if (!spriteHeros) return;
      const w = 16 * ECH, h = 20 * ECH;
      const [sx, sy] = ecran(heros.x, heros.y);
      // au repos, le héros respire ; en marche, il suit son cycle de pas
      const k = heros.bouge ? heros.pas : ((t % 1.6) < 1.0 ? 0 : 4);
      const air = heros.bouge && heros.pas % 2 === 0 ? 0.85 : 1;
      const po = tele && tele.t0 !== null ? poseTele() : null;
      if (vueRelief) ombreHeros(spriteHeros[(po || heros).vue][po ? 0 : k], sx, sy, po ? po.a : 1, (po || heros).vue === "profil" && (po || heros).dir < 0);
      ctx.fillStyle = "rgba(0,0,0," + (0.45 * (po ? po.a : 1)).toFixed(3) + ")"; ctx.beginPath(); ctx.ellipse(sx, sy + 2, w * 0.26 * air, h * 0.065 * air, 0, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.translate(sx, sy);
      if (po) {
        ctx.globalAlpha = Math.max(0, po.a); ctx.translate(0, -po.lev * ECH); ctx.scale(po.sx * (po.vue === "profil" && po.dir < 0 ? -1 : 1), po.sy);
        poserHeros(spriteHeros[po.vue][0]);
      } else {
        if (heros.vue === "profil" && heros.dir < 0) ctx.scale(-1, 1);
        poserHeros(spriteHeros[heros.vue][k]);
      }
      ctx.restore();
      if (bulleMoi && performance.now() / 1000 - bulleMoi.t0 < 5 && !tele) dessus(heros.y, () => { const [sx, sy] = ecran(heros.x, heros.y); dessinerBulle(sx, sy - 20 * ECH - 4, bulleMoi.texte); });
    };
    ents.push({ y: heros.y, f: dessinerHeros });
    ents.sort((a, b) => a.y - b.y).forEach(e => { ECH = echelle(e.y); e.f(); });
    if (cacheHeros) { ctx.save(); ECH = echelle(heros.y); const [sx, sy] = ecran(heros.x, heros.y); ctx.globalAlpha = 0.45; ctx.translate(sx, sy); if (heros.vue === "profil" && heros.dir < 0) ctx.scale(-1, 1); if (spriteHeros) poserHeros(spriteHeros[heros.vue][heros.bouge ? heros.pas : 0]); ctx.restore(); }   // derrière un mur : le héros reste visible par transparence

    // fumée des cheminées
    for (const f of M.fumees) for (let i = 0; i < 6; i++) {
      const ph = (t * 0.3 + i / 6) % 1, base = f.sol || f.y, [sx, sy] = ecran(f.x - (vueRelief ? 0.6 : 0) + Math.sin(ph * 4 + i) * 0.15 + ph * 0.5, base, base - f.y + (vueRelief ? 0.6 : 0) + ph * 2.4);
      ECH = echelle(base);
      ctx.globalAlpha = 0.32 * (1 - ph); ctx.fillStyle = "#9a98a6"; ctx.beginPath(); ctx.arc(sx, sy, (1.5 + ph * 5) * ECH, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // brume colorée de l'univers
    if (M.brumes.length) {
      M.brumes.forEach(bm => {
        const x = ((bm.x + t * bm.v) % (W + 10)) - 5, [sx, sy] = ecran(x, bm.y), r = bm.r * echelle(bm.y) * T;
        if (sx < -r || sx > cw + r || sy < -r || sy > ch + r) return;
        const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
        g.addColorStop(0, "rgba(" + u.brume + "," + u.brumeA + ")"); g.addColorStop(1, "rgba(" + u.brume + ",0)");
        ctx.fillStyle = g; ctx.fillRect(sx - r, sy - r, 2 * r, 2 * r);
      });
    }
    ECH = ECHB;
    if (vueRelief) {
      const [hx, hy] = ecran(heros.x, heros.y, 0.6), kh = cam.echelle(heros.y);
      Relief.eclairer(ctx, { cam, u, biome: M.def.biome, t: reduit ? 0 : t, fin: niveau === 4, trous: [[hx, hy, 7.5 * kh, 1]],
        lumieres: M.lumieres.map(l => ({ x: l.x, y: l.y + 0.4, z: 0.5, r: l.r * 1.1, coul: l.coul, f: 1 + (reduit ? 0 : Math.sin(t * 9 + l.x * 7) * l.scint * 0.12) })) });
    } else {
    // teinte de l'univers (étalonnage)
    ctx.globalCompositeOperation = "soft-light"; ctx.globalAlpha = 0.45; ctx.fillStyle = u.teinte; ctx.fillRect(0, 0, cw, ch);
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;

    // obscurité et lumières
    if (lumCanvas.width !== cw || lumCanvas.height !== ch) { lumCanvas.width = cw; lumCanvas.height = ch; }
    lumCtx.globalCompositeOperation = "source-over";
    lumCtx.clearRect(0, 0, cw, ch);
    lumCtx.fillStyle = "rgba(" + u.nuit + "," + u.sombre + ")"; lumCtx.fillRect(0, 0, cw, ch);
    lumCtx.globalCompositeOperation = "destination-out";
    const trou = (x, y, r, a) => {
      const g = lumCtx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, "rgba(0,0,0," + a + ")"); g.addColorStop(0.55, "rgba(0,0,0," + (a * 0.6) + ")"); g.addColorStop(1, "rgba(0,0,0,0)");
      lumCtx.fillStyle = g; lumCtx.fillRect(x - r, y - r, 2 * r, 2 * r);
    };
    const [hx, hy] = ecran(heros.x, heros.y - 0.6);
    trou(hx, hy, 6.5 * tp, 1);
    const visibles = M.lumieres.filter(l => { const [sx, sy] = ecran(l.x, l.y); return sx > -300 && sy > -300 && sx < cw + 300 && sy < ch + 300; });
    visibles.forEach(l => { const [sx, sy] = ecran(l.x, l.y); const f = 1 + Math.sin(t * 9 + l.x * 7) * l.scint * 0.15; trou(sx, sy, l.r * tp * f, 0.9); });
    ctx.drawImage(lumCanvas, 0, 0);
    ctx.globalCompositeOperation = "lighter";
    visibles.forEach(l => {
      const [sx, sy] = ecran(l.x, l.y), r = l.r * tp * 0.8 * (1 + Math.sin(t * 9 + l.x * 7) * l.scint * 0.1);
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
      g.addColorStop(0, l.coul + "38"); g.addColorStop(1, l.coul + "00");
      ctx.fillStyle = g; ctx.fillRect(sx - r, sy - r, 2 * r, 2 * r);
    });
    ctx.globalCompositeOperation = "source-over";
    }
    // météo : neige, pluie, sable, braises, feuilles, lucioles…
    if (meteo && !reduit) {
      const dcx = camPrec ? camX - camPrec[0] : 0, dcy = camPrec ? camY - camPrec[1] : 0; camPrec = [camX, camY];
      meteo.maj(dt || 0.016, dcx, dcy, cw, ch, t);
      meteo.dessiner(ctx, t, ECH);
    } else camPrec = null;
    if (!vueRelief) {
      const v = ctx.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.35, cw / 2, ch / 2, Math.max(cw, ch) * 0.75);
      v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,0.6)");
      ctx.fillStyle = v; ctx.fillRect(0, 0, cw, ch);
    }
    if (tele && tele.t0 !== null) { ECH = echelle(heros.y); dessinerTele(ecran, tp); }
    // la scène est finie ; textes et repères se dessinent à la taille réelle de l'écran
    ctx = ecranCtx; ECH = ECH0;
    if (res < 1) { ctx.imageSmoothingEnabled = true; ctx.drawImage(scene, 0, 0, CW, CH); ctx.imageSmoothingEnabled = false; }
    rendreReperes(t, sur, vueRelief ? Relief.camera(foyer.x, foyer.y, T * ECH0, CW, CH) : null, ecran, CW, CH);
  }

  // textes, repères, bannière et mini-carte, par-dessus la scène
  function rendreReperes(t, sur, camE, ecranPlat, cw, ch) {
    const ECH0 = ECH, ecran = camE ? camE.ecran : ecranPlat;
    if (camE) {
      cam = camE;                                   // le clic et les repères utilisent la caméra à la taille de l'écran
      sur.sort((a, b) => a[0] - b[0]).forEach(([y, f]) => { ECH = camE.echelle(y) / T; f(); });
      ECH = ECH0;
    }

    // nom des lieux proches
    if (proche) {
      const [sx, sy] = ecran(proche.x, proche.y, proche.genre === "zone" ? (proche.obj.haut || 3.4) : proche.genre === "porte" ? (camE ? 2 : 1.2) : proche.genre === "village" ? (camE && proche.nom.startsWith("🚪") ? 4.4 : 2.6) : 2.2);
      ctx.font = "bold 17px " + policePixel(); ctx.textAlign = "center";
      const w = ctx.measureText(proche.nom).width + 20, x = Math.max(w / 2 + 6, Math.min(cw - w / 2 - 6, sx)), y = Math.max(30, sy);
      ctx.fillStyle = "rgba(10,6,14,.85)"; ctx.fillRect(x - w / 2, y - 20, w, 28);
      ctx.strokeStyle = "#7a5a2a"; ctx.strokeRect(x - w / 2 + 0.5, y - 19.5, w - 1, 27);
      ctx.fillStyle = "#e8dcc0"; ctx.fillText(proche.nom, x, y);
      ctx.textAlign = "left";
    }
    // bannière d'arrivée sur une carte
    if (banniere) {
      const age = t - banniere.t0;
      if (age > 3.5) banniere = null;
      else {
        const a = Math.max(0, Math.min(1, age * 3, (3.5 - age) * 2));
        ctx.globalAlpha = a; ctx.textAlign = "center";
        // sous le bandeau du haut ; cadre pixel (noir, bronze clair en haut à gauche, sombre en bas à droite)
        const bx = Math.round(cw / 2 - 300), by = 116, bw = 600, bh = 74;
        ctx.fillStyle = "#050307"; ctx.fillRect(bx + 1, by, bw - 2, bh); ctx.fillRect(bx, by + 1, bw, bh - 2);
        ctx.fillStyle = "#4a3420"; ctx.fillRect(bx + 1, by + 1, bw - 2, bh - 2);
        ctx.fillStyle = "#b08a52"; ctx.fillRect(bx + 1, by + 1, bw - 3, 2); ctx.fillRect(bx + 1, by + 1, 2, bh - 3);
        ctx.fillStyle = "rgba(10,7,14,.96)"; ctx.fillRect(bx + 3, by + 3, bw - 6, bh - 6);
        ctx.fillStyle = "#f0c776"; ctx.font = "bold 28px " + policePixel(); ctx.fillText(banniere.titre, cw / 2, by + 36);
        ctx.fillStyle = "#c9bfae"; ctx.font = "15px 'DejaVu Sans', sans-serif"; ctx.fillText(banniere.sous, cw / 2, by + 60);
        ctx.textAlign = "left"; ctx.globalAlpha = 1;
      }
    }
    // mini-carte de la carte courante
    const ms = 3.2, mw = W * ms, mh = H * ms, mx = cw - mw - 14, my = ch - mh - 14;
    ctx.globalAlpha = 0.85; ctx.fillStyle = "#000"; ctx.fillRect(mx - 3, my - 3, mw + 6, mh + 6);
    ctx.drawImage(M.mini, mx, my, mw, mh); ctx.globalAlpha = 1;
    ctx.strokeStyle = "#7a5a2a"; ctx.lineWidth = 2; ctx.strokeRect(mx - 3, my - 3, mw + 6, mh + 6); ctx.lineWidth = 1;
    ctx.fillStyle = "#3a2a20";
    M.entrees.forEach(e => { if (e.lot) ctx.fillRect(mx + e.lot.bx * ms, my + e.lot.by * ms, e.lot.bw * ms, e.lot.bh * ms); });
    M.entrees.forEach(e => {
      const st = e.zone.statut;
      ctx.fillStyle = st.verrouillee ? "#555" : estBoss(e.zone) ? "#ff3b2f" : e.zone.type === "gardien" ? "#5fb4ff" : "#c79bff";
      ctx.fillRect(mx + (e.tx + 0.5) * ms - 3, my + e.ty * ms - 3, 6, 6);
    });
    ctx.fillStyle = "#ffd75e";
    M.habitants.forEach(h => { const it = inter[h.id]; if (it && !it.fait) ctx.fillRect(mx + (h.x + 0.5) * ms - 2, my + h.y * ms - 2, 4, 4); });
    M.maisons.forEach(mh => { const it = mh.id && inter[mh.id]; if (it && !it.fait) ctx.fillRect(mx + (mh.x + 2.5) * ms - 2, my + (mh.y + 2) * ms - 2, 4, 4); });
    if (Math.sin(t * 8) > -0.3) { ctx.fillStyle = "#fff"; ctx.fillRect(mx + heros.x * ms - 3, my + heros.y * ms - 3, 6, 6); }
    // position dans le monde (grille des cartes)
    const gs = 12, gx0 = mx + mw - 4 * gs, gy0 = my - 4 * gs - 12;
    ctx.fillStyle = "rgba(0,0,0,.7)"; ctx.fillRect(gx0 - 3, gy0 - 3, 4 * gs + 6, 4 * gs + 6);
    cartes.forEach(c => {
      ctx.fillStyle = c.id === M.def.id ? "#f0c776" : c.ouverte ? "#5a4a7a" : "#2a2630";
      ctx.fillRect(gx0 + c.gx * gs + 1, gy0 + c.gy * gs + 1, gs - 2, gs - 2);
    });
    ctx.font = "12px 'DejaVu Sans', sans-serif"; const l2 = M.def.point ? ctx.measureText("Point " + M.def.point + " — " + M.def.lecon).width : 0;
    ctx.font = "bold 14px " + policePixel(); const lt = Math.max(l2, ctx.measureText(M.def.nom).width);
    ctx.fillStyle = "rgba(0,0,0,.55)"; ctx.fillRect(gx0 - 18 - lt, gy0 + 2 * gs - 16, lt + 14, M.def.point ? 40 : 24);
    ctx.fillStyle = "#e8dcc0"; ctx.textAlign = "right";
    ctx.fillText(M.def.nom, gx0 - 10, gy0 + 2 * gs); if (M.def.point) { ctx.fillStyle = "#c9bfae"; ctx.font = "12px 'DejaVu Sans', sans-serif"; ctx.fillText("Point " + M.def.point + " — " + M.def.lecon, gx0 - 10, gy0 + 2 * gs + 16); }
    ctx.textAlign = "left";
    // fondu au noir quand on change de carte
    const f = t - fondu;
    if (f >= 0 && f < 0.5) { ctx.fillStyle = "rgba(0,0,0," + (1 - f / 0.5).toFixed(3) + ")"; ctx.fillRect(0, 0, cw, ch); }
    // éclair blanc de la téléportation
    if (tele && tele.t0 !== null) {
      const p = progTele(), a = tele.phase === "depart" ? Math.max(0, (p - 0.72) / 0.28) : Math.max(0, 1 - p / 0.4);
      if (a > 0) { ctx.fillStyle = "rgba(235,242,255," + a.toFixed(3) + ")"; ctx.fillRect(0, 0, cw, ch); }
    }
  }

  function boucle(ts) {
    if (!actif) return;
    const dt = Math.min(0.05, (ts - dernier) / 1000 || 0); dernier = ts;
    maj(dt); rendre(ts / 1000, dt); surveiller(dt);
    rafId = requestAnimationFrame(boucle);
  }

  function redimensionner() {
    if (!canvas) return;
    const r = canvas.getBoundingClientRect();
    canvas.width = Math.max(320, Math.floor(r.width)); canvas.height = Math.max(240, Math.floor(r.height));
    ECH = canvas.height >= 1250 ? 5 : canvas.height >= 860 ? 4 : 3;
  }

  /* ----------------------------------------------------------- persistance de la position */
  function sauverPosition() {
    if (!idEleve || !M) return;
    localStorage.setItem("grimoire-pos-" + idEleve, JSON.stringify({ c: M.def.id, x: heros.x, y: heros.y, d: Array.from(decouvertes) }));
  }
  setInterval(() => { if (actif) sauverPosition(); }, 3000);

  /* ----------------------------------------------------------- clavier & souris */
  const DIRS = { ArrowUp: "haut", z: "haut", w: "haut", ArrowDown: "bas", s: "bas", ArrowLeft: "gauche", q: "gauche", a: "gauche", ArrowRight: "droite", d: "droite" };
  document.addEventListener("keydown", ev => {
    if (!actif || ["INPUT", "TEXTAREA"].includes(ev.target.tagName)) return;
    const k = DIRS[ev.key] || DIRS[ev.key.toLowerCase()];
    if (k) { touches.add(k); ev.preventDefault(); }
    else if (["e", "E", "Enter", " "].includes(ev.key)) { ev.preventDefault(); interagir(); }
    else if (ev.key === "m" || ev.key === "M") cb.onPnj && cb.onPnj("carte");
    else if (ev.key === "Escape") cb.onPause && cb.onPause();
  });
  document.addEventListener("keyup", ev => { const k = DIRS[ev.key] || DIRS[ev.key.toLowerCase()]; if (k) touches.delete(k); });
  window.addEventListener("blur", () => touches.clear());
  window.addEventListener("resize", redimensionner);

  function clic(ev) {
    if (!actif || tele) return;
    const r = canvas.getBoundingClientRect(), tp = T * ECH, px = ev.clientX - r.left, py = ev.clientY - r.top;
    let wx, wy, touche;   // point du sol visé, et test « ce lieu est-il sous la souris ? »
    if (vueRelief && cam) {
      [wx, wy] = cam.sol(px, py);
      touche = (o, demi, haut) => { const k = cam.echelle(o.y), [x, y] = cam.ecran(o.x, o.y); return Math.abs(px - x) < demi * k && py > y - haut * k && py < y + 0.8 * k; };
    } else {
      let camX = Math.max(0, Math.min(W * tp - canvas.width, heros.x * tp - canvas.width / 2));
      let camY = Math.max(0, Math.min(H * tp - canvas.height, heros.y * tp - canvas.height / 2));
      if (W * tp < canvas.width) camX = (W * tp - canvas.width) / 2; if (H * tp < canvas.height) camY = (H * tp - canvas.height) / 2;
      wx = (px + camX) / tp; wy = (py + camY) / tp;
      touche = (o, demi, haut) => Math.abs(o.x - wx) < demi && wy > o.y - haut && wy < o.y + 0.8;
    }
    let cible = null, cy = -1;
    for (const o of interactifs()) { const L = o.genre === "zone" && o.obj.lot, demi = L ? L.bw / 2 + 0.3 : 1.3, haut = L ? o.obj.haut : 3;
      if (o.genre !== "porte" && touche(o, demi, haut) && o.y > cy) { cible = o; cy = o.y; } }   // le plus proche de l'œil l'emporte
    if (cible) {
      if (Math.hypot(cible.x - heros.x, cible.y - heros.y) < RAYON_INTERACTION) { interagir(cible); return; }
      chemin = bfs(Math.floor(cible.x), Math.floor(cible.y + 0.6)); cibleAuto = cible;
    } else { chemin = bfs(Math.floor(wx), Math.floor(wy)); cibleAuto = null; }
  }

  /* ----------------------------------------------------------- API */
  return {
    init(cv, callbacks) {
      canvas = cv; ctx = cv.getContext("2d"); cb = callbacks;
      lumCanvas = document.createElement("canvas"); lumCtx = lumCanvas.getContext("2d");
      canvas.addEventListener("click", clic);
    },
    charger(etat) {
      const vil = (etat.village && etat.village.interactions) || [];
      inter = {}; vil.forEach(it => inter[it.id] = it);
      const sig = etat.zones.map(z => z.id + z.carte + z.type).join("|") + "#" + etat.cartes.map(c => c.id + c.ouverte).join("|")
        + "#" + vil.map(it => it.id + it.place + it.apparence).join("|");
      cartes = etat.cartes; parId = {}; cartes.forEach(c => parId[c.id] = c);
      const courante = M ? M.def.id : null;
      if (sig !== signature) {
        mondes = {};
        cartes.forEach(c => { mondes[c.id] = generer(c, etat.zones.filter(z => (z.carte || "village") === c.id), c.id === "village" ? vil : null); });
        signature = sig;
        if (courante && mondes[courante]) { const x = heros.x, y = heros.y; M = mondes[courante]; rendreFond(M); if (!libre(x, y)) { heros.x = SPAWN.x; heros.y = SPAWN.y; } }
      }
      Object.values(mondes).forEach(m => m.entrees.forEach(e => { const z = etat.zones.find(z => z.id === e.zone.id); if (z) e.zone = z; }));
      majSpriteHeros(etat.eleve.heros.avatar, etat.palettes);
      if (idEleve !== etat.eleve.id || !M) {
        idEleve = etat.eleve.id;
        const s = JSON.parse(localStorage.getItem("grimoire-pos-" + idEleve) || "null");
        decouvertes = new Set((s && s.d) || []);
        const cid = s && s.c && parId[s.c] && parId[s.c].ouverte !== false ? s.c : "village";
        entrer(cid, SPAWN.x, SPAWN.y);
        if (s && s.c === cid && libre(s.x, s.y)) { heros.x = s.x; heros.y = s.y; }
      }
      proche = null;   // l'invite se met à jour (une découverte vient peut-être d'être faite)
      // carte courante scellée entre-temps : retour au village
      if (M && parId[M.def.id] && !parId[M.def.id].ouverte && M.def.id !== "village") entrer("village", SPAWN.x, SPAWN.y);
    },
    demarrer() {
      musique();      // reprend la musique de la carte (après un combat, par exemple)
      if (actif) return;
      actif = true; touches.clear(); redimensionner(); dernier = performance.now();
      rafId = requestAnimationFrame(boucle);
    },
    arreter() { actif = false; touches.clear(); manche = [0, 0]; chemin = null; if (rafId) cancelAnimationFrame(rafId); sauverPosition(); },
    decouverte(id) { return decouvertes.has(id); },
    // réglage du poste : « auto » (relief, allégé si la machine peine), « relief » (tous les effets), « plat » (ancienne vue)
    graphismes(v) {
      if (v) { prefVue = v; localStorage.setItem(CLE_VUE, v); niveauAuto = 4; localStorage.removeItem(CLE_VUE + "-niveau"); mesure = { n: 0, s: 0 }; }
      return { choix: prefVue, niveau: niveauVue() };
    },
    // décor d'un combat de donjon : la vraie carte, vue depuis l'entrée du lieu (null : arène peinte ; les boss ont leur arène)
    sceneCombat(zid) {
      if (prefVue === "plat") return null;
      for (const m of Object.values(mondes)) {
        const e = m.entrees.find(e => e.zone.id === zid); if (!e) continue;
        relief(m);
        const L = e.lot;
        return { m, x: L ? L.bx + L.bw / 2 : e.tx + 1, y: L ? L.by + L.bh + 1.1 : e.ty + 2.1, vide: 1.6,
          fixes: fixes(m).map(f => Object.assign(f, { repaire: f.zone === zid })) };
      }
      return null;
    },
    effetsReduits(on) { reduit = !!on || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches); },
    estSurCarte(id) { return Object.values(mondes).some(m => m.entrees.some(e => e.zone.id === id)); },
    carteCourante() { return M ? M.def : null; },
    allerCarte(cid) { const c = parId[cid]; if (!c || (!c.ouverte && cid !== "village")) return false; return teleport(cid, SPAWN.x, SPAWN.y); },
    teleporter(id) {
      for (const m of Object.values(mondes)) {
        const e = m.entrees.find(e => e.zone.id === id); if (!e) continue;
        if (m.def.id !== "village" && parId[m.def.id] && !parId[m.def.id].ouverte) return false;   // carte scellée ou verrouillée
        return teleport(m.def.id, SPAWN.x, SPAWN.y, () => {
          for (const [dx, dy] of [[0, 1.6], [0.5, 1.8], [-0.5, 1.8], [0, 2.5], [1.5, 1.6]]) if (libre(e.x + dx, e.y + dy - 1)) { heros.x = e.x + dx; heros.y = e.y + dy - 1; break; }
        });
      }
      return false;
    },
    retourVillage() { return teleport("village", SPAWN.x, SPAWN.y); },
    enTeleportation() { return !!tele; },
    // présence des camarades
    position() { return M && actif ? { carte: M.def.id, x: heros.x, y: heros.y, vue: heros.vue, dir: heros.dir, bouge: !!heros.bouge } : null; },
    majAutres,
    nbAutres() { return autres.size; },
    bulle(texte) { bulleMoi = { texte, t0: performance.now() / 1000 }; },
    // contrôle (tests) : depuis la place, chaque porte de lieu et chaque passage ouvert est-il accessible à pied ?
    diagnostic() {
      return Object.values(mondes).map(m => {
        const bloque = (x, y) => x < 0 || y < 0 || x >= W || y >= H || SOLIDES.has(m.carte[y * W + x]) || m.solEnt.has(x + "," + y);
        const vu = new Uint8Array(W * H), f = [Math.floor(SPAWN.y) * W + Math.floor(SPAWN.x)]; vu[f[0]] = 1;
        for (let i = 0; i < f.length; i++) { const x = f[i] % W, y = (f[i] / W) | 0;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (bloque(nx, ny) || vu[ny * W + nx]) continue; vu[ny * W + nx] = 1; f.push(ny * W + nx); } }
        const manque = m.entrees.filter(e => !vu[(e.ty + 1) * W + e.tx] && !vu[(e.ty + 1) * W + e.tx + 1]).map(e => e.zone.id)
          .concat(m.portes.filter(p => p.vers.ouverte && !vu[Math.floor(p.y) * W + Math.floor(p.x)]).map(p => "passage " + p.dir));
        return { carte: m.def.id, lieux: m.entrees.length, batis: m.entrees.filter(e => e.lot).length, manque };
      });
    },
    interagir,
    diriger(x, y) { manche = [x, y]; },     // manette ; (0, 0) : le héros s'arrête
  };
})();
