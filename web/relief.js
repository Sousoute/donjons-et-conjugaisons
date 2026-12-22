/* Donjons et Conjugaisons — rendu « plan incliné » : la carte vue comme une maquette éclairée.
   Le sol est projeté ligne par ligne en perspective, les arbres, bâtisses et personnages se dressent dessus,
   puis viennent la nuit, les lumières, les halos et le flou de profondeur.
   Tout reste en canvas 2D : le jeu tourne aussi sans carte graphique récente. Les couches douces (nuit, halos, flou)
   sont calculées au quart de la taille puis étirées ; les ombres des décors fixes sont peintes une fois pour toutes dans le sol.
   Sert à l'exploration (monde.js) et au décor des combats (arene.js). Dépend de decor.js. */
"use strict";

const Relief = (function () {
  const T = 16, TU = Decor.TUILES;
  const MARGE = { x: 16, n: 18, s: 7 };   // tuiles peintes au-delà de la carte : le regard ne tombe jamais dans le vide
  const DEHORS = 4;                       // au-delà du bord, les arbres se répètent sur quelques rangs, puis tout s'éteint
  const toile = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

  /* ------------------------------------------------------------------ caméra
     x, y : position au sol en tuiles ; z : hauteur en tuiles ; k : pixels par tuile à cette profondeur. */
  function camera(o) {
    o.echelle = y => o.F / Math.max(0.5, o.camY - y);
    o.ecran = (x, y, z) => { const k = o.echelle(y); return [o.cw / 2 + (x - o.cx) * k, o.horizon + k * (o.Hc - (z || 0))]; };
    o.sol = (sx, sy) => { const d = o.F * o.Hc / Math.max(1, sy - o.horizon); return [o.cx + (sx - o.cw / 2) * d / o.F, o.camY - d]; };
    return o;
  }
  // caméra d'exploration : le héros un peu sous le milieu, une tuile y mesure tp pixels
  const RECUL = 16, PENTE = 1.2, HAUTEUR_HEROS = 0.58;
  function cameraMonde(cx, cy, tp, cw, ch) {
    return camera({ cx, camY: cy + RECUL, F: tp * RECUL, Hc: PENTE * RECUL, horizon: ch * HAUTEUR_HEROS - PENTE * RECUL * tp, cw, ch });
  }

  /* ------------------------------------------------------------------ préparation d'une carte (une fois, à l'arrivée) */
  const HAUTS = new Set([TU.MUR, TU.FENETRE, TU.TOIT, TU.FALAISE, TU.SCEAU]);
  const silhouettes = new WeakMap();
  function silhouette(img) {
    if (!silhouettes.has(img)) {
      const s = toile(img.width, img.height), x = s.getContext("2d");
      x.drawImage(img, 0, 0); x.globalCompositeOperation = "source-in"; x.fillStyle = "#000"; x.fillRect(0, 0, s.width, s.height);
      silhouettes.set(img, s);
    }
    return silhouettes.get(img);
  }

  /* m : la carte peinte par Decor ; fixes : figurines immobiles { x, y, img, ax, ay } (pied au sol, ancrage dans l'image). */
  function preparer(m, W, H, fixes) {
    const village = m.def.biome === "village", P = m.u.pierre;
    const ext = (v, n) => v < 0 ? ((v % 2) + 2) % 2 : v >= n ? n - 2 + ((v - n) % 2) : v;   // hors carte : on répète la bordure
    const tuile = (x, y) => m.carte[ext(y, H) * W + ext(x, W)];
    const bloc = v => v === TU.FALAISE || (v === TU.MUR && !village);
    const lw = W + 2 * MARGE.x, lh = H + MARGE.n + MARGE.s, ox = -MARGE.x, oy = -MARGE.n;
    // --- sol : la peinture de la carte, sans ce qui doit se dresser
    const cv = toile(lw * T, lh * T), c = cv.getContext("2d");
    c.imageSmoothingEnabled = false;
    c.drawImage(m.fond, MARGE.x * T, MARGE.n * T);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (HAUTS.has(m.carte[y * W + x])) {
      const haut = m.carte[y * W + x] === TU.TOIT ? 4 : 0;   // la cheminée dépasse de quatre pixels
      c.drawImage(m.terre, x * T, y * T - haut, T, T + haut, (x + MARGE.x) * T, (y + MARGE.n) * T - haut, T, T + haut);
    }
    for (let i = 2; i <= MARGE.x; i += 2) {
      c.drawImage(cv, MARGE.x * T, 0, 2 * T, lh * T, (MARGE.x - i) * T, 0, 2 * T, lh * T);
      c.drawImage(cv, (MARGE.x + W - 2) * T, 0, 2 * T, lh * T, (MARGE.x + W - 2 + i) * T, 0, 2 * T, lh * T);
    }
    for (let i = 2; i <= MARGE.n; i += 2) c.drawImage(cv, 0, MARGE.n * T, lw * T, 2 * T, 0, (MARGE.n - i) * T, lw * T, 2 * T);
    for (let i = 2; i <= MARGE.s + 1; i += 2) c.drawImage(cv, 0, (MARGE.n + H - 2) * T, lw * T, 2 * T, 0, (MARGE.n + H - 2 + i) * T, lw * T, 2 * T);
    // --- objets, bordure répétée comprise
    const objets = {}, fig = fixes.slice();
    for (let y = -DEHORS; y < H + DEHORS; y++) {
      const rang = objets[y] = (y >= 0 && y < H ? m.objets[y].slice() : []);
      const src = m.objets[ext(y, H)];
      for (let x = -DEHORS; x < W + DEHORS; x++) {
        if (x >= 0 && x < W && y >= 0 && y < H) continue;
        const o = src.find(ob => ob.tx === ext(x, W)); if (o) rang.push(Object.assign({}, o, { tx: x, ty: y, flamme: false }));
      }
      for (const ob of rang) fig.push({ x: ob.tx + 0.5, y: ob.ty + 1, img: ob.o.cv, ax: ob.o.ax, ay: ob.o.ay + 1 });
    }
    // --- ombres portées, couchées au sol (la lumière vient de l'avant droit)
    const om = toile(cv.width, cv.height), o = om.getContext("2d");
    for (const f of fig) {
      o.setTransform(1, 0, 0.75, 0.42, (f.x - ox) * T, (f.y - oy) * T);
      o.drawImage(silhouette(f.img), -f.ax, -f.ay);
    }
    o.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 0.36; c.drawImage(om, 0, 0); c.globalAlpha = 1;
    // --- murs et falaises : de vrais blocs, avec une face, un dessus et des côtés
    const rangs = {}; let faces = null, dessus = null;
    for (let y = -DEHORS; y < H + DEHORS; y++) for (let x = -DEHORS; x < W + DEHORS; x++) {
      const v = tuile(x, y); if (!bloc(v)) continue;
      if (!faces) { faces = toile(cv.width, cv.height); dessus = toile(cv.width, cv.height); faces.c = faces.getContext("2d"); dessus.c = dessus.getContext("2d"); }
      const X = (x - ox) * T, Y = (y - oy) * T, mur = v === TU.MUR, face = tuile(x, y + 1) !== v;
      if (face) faces.c.drawImage(m.fond, ext(x, W) * T, ext(y, H) * T, T, T, X, Y, T, T);
      peindreDessus(dessus.c, X, Y, x, y, mur, m.u, P, { n: tuile(x, y - 1) !== v, s: face, o: tuile(x - 1, y) !== v, e: tuile(x + 1, y) !== v });
      const r = rangs[y] || (rangs[y] = []), d = r[r.length - 1];
      if (d && d.x1 === x && d.face === face && d.mur === mur) d.x1 = x + 1;
      else r.push({ y, x0: x, x1: x + 1, face, mur, h: mur ? 1.5 : 1.05, cote: couleur(P[1], 0.55) });
    }
    for (const y in rangs) for (const b of rangs[y]) { b.libreG = !bloc(tuile(b.x0 - 1, +y)); b.libreD = !bloc(tuile(b.x1, +y)); }
    // --- au-delà des bords, la carte s'éteint
    const noircir = ctx => {
      const bande = (x0, y0, x1, y1, X, Y, L, HT) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, "rgba(4,3,8,0)"); g.addColorStop(1, "rgba(4,3,8,.94)"); ctx.fillStyle = g; ctx.fillRect(X, Y, L, HT); };
      const X0 = MARGE.x * T, Y0 = MARGE.n * T, X1 = X0 + W * T, Y1 = Y0 + H * T, d = 6 * T;
      ctx.globalCompositeOperation = "source-atop";
      bande(X0, 0, X0 - d, 0, 0, 0, X0, cv.height); bande(X1, 0, X1 + d, 0, X1, 0, cv.width - X1, cv.height);
      bande(0, Y0, 0, Y0 - d, 0, 0, cv.width, Y0); bande(0, Y1, 0, Y1 + d, 0, Y1, cv.width, cv.height - Y1);
      ctx.globalCompositeOperation = "source-over";
    };
    noircir(c); if (dessus) { noircir(dessus.c); noircir(faces.c); }
    const tex = k => ({ cv: k, ox, oy, y1: oy + lh });
    return { sol: tex(cv), base: cv, faces: faces && tex(faces), dessus: dessus && tex(dessus), objets, rangs, y0: -DEHORS, y1: H + DEHORS - 1, vivant: null, tVivant: -1 };
  }
  const couleur = (hex, f) => { const n = parseInt(hex.slice(1), 16); return "rgb(" + [n >> 16, n >> 8 & 255, n & 255].map(v => Math.round(v * f)).join(",") + ")"; };
  function peindreDessus(c, X, Y, x, y, mur, u, P, bord) {
    const r = (a, b, w, h, col) => { c.fillStyle = col; c.fillRect(X + a, Y + b, w, h); }, h = k => Decor.hash2(x * 7 + k, y * 13 + k, 5);
    r(0, 0, T, T, couleur(P[0], mur ? 0.95 : 0.88));
    if (mur) { r(0, 7, T, 1, couleur(P[1], 1)); r((((y % 2) + 2) % 2) * 8, 0, 1, T, couleur(P[1], 1)); }
    else {
      for (let i = 0; i < 7; i++) r(h(i) * 14 | 0, h(i + 9) * 14 | 0, 2 + (i % 2), 1, i % 2 ? couleur(P[0], 1.1) : couleur(P[1], 1.05));
      if (u.nom === "neige") { r(0, 0, T, T, "#dfe8f4"); for (let i = 0; i < 4; i++) r(h(i) * 13 | 0, h(i + 5) * 14 | 0, 3, 1, "#f6faff"); }
      if (u.nom === "foret" || u.nom === "montagne") for (let i = 0; i < 5; i++) r(h(i + 2) * 12 | 0, h(i + 7) * 13 | 0, 4, 2, i % 2 ? "#3e6a2a" : "#4a7a34");
      if (u.nom === "volcan") for (let i = 0; i < 2; i++) r(h(i + 3) * 13 | 0, h(i + 8) * 14 | 0, 3, 1, "#a83a10");
    }
    const clair = couleur(P[0], 1.25);
    if (bord.s) r(0, 15, T, 1, clair); if (bord.o) r(0, 0, 1, T, clair); if (bord.e) r(15, 0, 1, T, couleur(P[1], 0.9)); if (bord.n) r(0, 0, T, 1, couleur(P[1], 0.9));
  }

  /* ------------------------------------------------------------------ dessin du sol et des blocs */
  // une nappe horizontale à la hauteur h : une ligne d'écran = une ligne de la texture
  function nappe(ctx, cam, tex, h, x0, x1, y0, y1) {
    const Hc = cam.Hc - h, ligne = y => cam.camY - y <= 0.2 ? cam.ch : cam.horizon + cam.F * Hc / (cam.camY - y);
    const a = Math.max(0, Math.round(ligne(y0))), b = Math.min(cam.ch, Math.round(ligne(y1)));
    for (let sy = a; sy < b; sy++) {
      const d = cam.F * Hc / (sy + 0.5 - cam.horizon), y = Math.min(y1 - 0.001, Math.max(y0, cam.camY - d)), k = cam.F / d;
      const g = Math.max(x0, cam.cx - cam.cw / 2 / k), dr = Math.min(x1, cam.cx + cam.cw / 2 / k);
      if (dr > g) ctx.drawImage(tex.cv, (g - tex.ox) * T, Math.floor((y - tex.oy) * T), (dr - g) * T, 1, cam.cw / 2 + (g - cam.cx) * k, sy, (dr - g) * k, 1);
    }
  }
  function sol(ctx, cam, tex) { nappe(ctx, cam, tex, 0, tex.ox, tex.ox + tex.cv.width / T, Math.max(tex.oy, cam.camY - 60), tex.y1); }
  function dessinerBloc(ctx, cam, r, b) {
    const k1 = cam.echelle(b.y + 1), demi = cam.cw / 2;
    const [gx, gy] = cam.ecran(b.x0, b.y + 1), dx = demi + (b.x1 - cam.cx) * k1;
    const [fx, fy] = cam.ecran(b.x0, b.y), k0 = cam.echelle(b.y), fdx = demi + (b.x1 - cam.cx) * k0;
    if (Math.max(dx, fdx) < 0 || Math.min(gx, fx) > cam.cw || gy - b.h * k1 > cam.ch) return;
    // côté visible : celui qui regarde le milieu de l'écran
    const cote = (xa, xb) => { ctx.fillStyle = b.cote; ctx.beginPath(); ctx.moveTo(xa, gy); ctx.lineTo(xa, gy - b.h * k1); ctx.lineTo(xb, fy - b.h * k0); ctx.lineTo(xb, fy); ctx.closePath(); ctx.fill(); };
    if (b.libreG && fx < gx) cote(gx, fx); if (b.libreD && fdx > dx) cote(dx, fdx);
    nappe(ctx, cam, r.dessus, b.h, b.x0, b.x1, b.y, b.y + 1);
    if (!b.face) return;
    const X = (b.x0 - r.faces.ox) * T, Y = (b.y - r.faces.oy) * T, l = (b.x1 - b.x0) * T, w = dx - gx, ht = b.h * k1, y0 = Math.round(gy - ht);
    if (b.mur) {   // mur : une tuile de façade, et un soubassement
      const ym = Math.round(gy - ht / 3);
      ctx.drawImage(r.faces.cv, X, Y, l, T, gx, y0, w, ym - y0); ctx.drawImage(r.faces.cv, X, Y + 8, l, 8, gx, ym, w, Math.round(gy) - ym);
      ctx.fillStyle = couleurCache(b.cote);   // créneaux
      for (let x = b.x0; x < b.x1; x += 0.5) { const s = gx + (x - b.x0) * k1; if (s > -k1 && s < cam.cw) ctx.fillRect(s, y0 - k1 * 0.24, k1 * 0.26, k1 * 0.26); }
    } else ctx.drawImage(r.faces.cv, X, Y, l, T, gx, y0, w, Math.round(gy) - y0);
  }
  const couleurCache = c => c.replace(/\d+/g, v => Math.min(255, Math.round(v * 2)));

  // ombre couchée d'un personnage (les décors fixes ont la leur dans le sol)
  function ombre(ctx, img, x, y, ax, ay, e, a, miroir) {
    ctx.save(); ctx.globalAlpha = 0.3 * a; ctx.translate(x, y); ctx.transform(1, 0, 0.75, 0.42 * PENTE, 0, 0); if (miroir) ctx.scale(-1, 1);
    ctx.drawImage(silhouette(img), -ax * e, -ay * e, img.width * e, img.height * e); ctx.restore();
  }

  /* ------------------------------------------------------------------ lumière */
  const ronds = {};
  function rond(coul) {   // disque dégradé prêt à l'emploi
    if (ronds[coul]) return ronds[coul];
    const c = toile(64, 64), x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    if (coul === "trou") { g.addColorStop(0, "rgba(0,0,0,1)"); g.addColorStop(0.5, "rgba(0,0,0,.6)"); g.addColorStop(1, "rgba(0,0,0,0)"); }
    else { g.addColorStop(0, coul); g.addColorStop(0.4, coul + "66"); g.addColorStop(1, coul + "00"); }
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); return (ronds[coul] = c);
  }
  const RAIS = { neige: "170,200,255", lac: "170,210,255", montagne: "200,215,255", cimetiere: "150,160,230", citadelle: "160,180,235", marais: "190,220,150", enchante: "210,160,255", volcan: null };
  // clarté du sol d'une carte, de 0 (nuit) à 1 (neige)
  const clarte = u => { if (u.clarte === undefined) { const n = parseInt((u.plage || u.sol)[1].slice(1), 16); u.clarte = Math.max(0, Math.min(1, ((n >> 16) * 0.3 + (n >> 8 & 255) * 0.59 + (n & 255) * 0.11 - 60) / 130)); } return u.clarte; };
  const caches = {};
  function couche(nom, w, h, peindre, cle) {   // petite toile gardée d'une image à l'autre ; repeinte si sa taille ou sa clé change
    let k = caches[nom];
    if (!k || k.width !== w || k.height !== h) { k = caches[nom] = toile(w, h); k.x = k.getContext("2d"); k.cle = null; }
    if (peindre && k.cle !== (cle || "x")) { k.x.clearRect(0, 0, w, h); peindre(k.x, w, h); k.cle = cle || "x"; }
    return k;
  }
  function peindreRais(coul) {
    return (x, w, h) => { x.filter = "blur(" + Math.max(2, Math.round(h / 40)) + "px)"; [[0.02, 0.09], [0.2, 0.05], [0.42, 0.12], [0.66, 0.05], [0.8, 0.08]].forEach(([x0, l]) => {
      const g = x.createLinearGradient(0, 0, 0, h * 0.85); g.addColorStop(0, "rgba(" + coul + ",.12)"); g.addColorStop(1, "rgba(" + coul + ",0)");
      x.fillStyle = g; x.beginPath(); x.moveTo(x0 * w, 0); x.lineTo((x0 + l) * w, 0); x.lineTo((x0 + l) * w + h * 0.55, h); x.lineTo(x0 * w + h * 0.55, h); x.fill(); }); x.filter = "none"; };
  }
  /* Nuit, brume, lumières, halos et flou. o : { cam, u, biome, lumieres: [{ x, y, z, r, coul, f }], trous: [[sx, sy, r, a]], t, fin (tous les effets), combat } */
  function eclairer(ctx, o) {
    const cam = o.cam, cw = cam.cw, ch = cam.ch, w = Math.ceil(cw / 4), h = Math.ceil(ch / 4), u = o.u;
    // --- voile : la nuit trouée par les lumières, la brume du lointain, la vignette (une seule couche à étaler)
    const V = couche("voile", w, h), v = V.x, noir = rond("trou"), percee = 0.9 - 0.4 * clarte(u);
    v.globalCompositeOperation = "copy"; v.globalAlpha = 1; v.fillStyle = "rgba(" + u.nuit + "," + (u.sombre * (o.combat ? 0.92 : 0.86)).toFixed(3) + ")"; v.fillRect(0, 0, w, h);
    v.globalCompositeOperation = "destination-out";
    const lum = [];
    for (const l of o.lumieres) {
      const k = cam.echelle(l.y), [x, y] = cam.ecran(l.x, l.y, l.z || 0), r = l.r * k * (l.f || 1);
      if (cam.camY - l.y < 1 || x + r < 0 || x - r > cw || y + r < 0 || y - r > ch) continue;
      lum.push([x / 4, y / 4, r / 4, l.coul]); v.globalAlpha = percee; v.drawImage(noir, (x - r) / 4, (y - r) / 4, r / 2, r / 2);
    }
    for (const [x, y, r, a] of o.trous) { v.globalAlpha = a; v.drawImage(noir, (x - r) / 4, (y - r) / 4, r / 2, r / 2); }
    v.globalAlpha = 1; v.globalCompositeOperation = "destination-over";
    if (!o.combat) { const b = u.brume || "26,24,44", g = v.createLinearGradient(0, 0, 0, h * 0.5); g.addColorStop(0, "rgba(" + b + "," + (u.brume ? 0.34 : 0.5) + ")"); g.addColorStop(1, "rgba(" + b + ",0)"); v.fillStyle = g; v.fillRect(0, 0, w, h * 0.5); }
    v.globalCompositeOperation = "source-over";
    v.drawImage(couche("vignette", w, h, (x, l, m) => { const g = x.createRadialGradient(l / 2, m * 0.55, Math.min(l, m) * 0.42, l / 2, m * 0.55, Math.max(l, m) * 0.72); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.62)"); x.fillStyle = g; x.fillRect(0, 0, l, m); }), 0, 0);
    ctx.save(); ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = true; if (!o.sansNuit) ctx.drawImage(V, 0, 0, w * 4, h * 4);

    // --- lueurs : tout ce qui ajoute de la lumière ; bien moins sur un sol déjà clair (neige, sable), sinon il blanchit
    const sobre = 1 - 0.85 * clarte(u);
    const G = couche("lueurs", w, h), g = G.x;
    g.globalCompositeOperation = "copy"; g.globalAlpha = 1; g.fillStyle = "#000"; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = "lighter"; g.globalAlpha = (o.combat ? 0.2 : 0.3) * sobre;
    for (const [x, y, r, coul] of lum) g.drawImage(rond(coul), x - r, y - r, 2 * r, 2 * r);
    let P = null;
    if (o.fin) {
      const cr = o.biome in RAIS ? RAIS[o.biome] : "255,214,150";
      if (cr) { g.globalAlpha = (0.75 + 0.25 * Math.sin((o.t || 0) * 0.35)) * (0.4 + 0.6 * sobre); g.drawImage(couche("rais", w, h, peindreRais(cr), cr), 0, 0); }
      // halo : les zones claires débordent
      P = couche("quart", w, h); P.x.globalCompositeOperation = "copy"; P.x.imageSmoothingEnabled = true; P.x.drawImage(ctx.canvas, 0, 0, cw, ch, 0, 0, cw / 4, ch / 4);
      const w8 = Math.ceil(w / 2), h8 = Math.ceil(h / 2), B = couche("clairs", w8, h8), b = B.x;
      b.globalCompositeOperation = "copy"; b.drawImage(P, 0, 0, w8, h8);
      b.globalCompositeOperation = "multiply"; b.drawImage(B, 0, 0); b.drawImage(B, 0, 0);
      const C = couche("clairs2", Math.ceil(w8 / 4), Math.ceil(h8 / 4)); C.x.globalCompositeOperation = "copy"; C.x.imageSmoothingEnabled = true; C.x.drawImage(B, 0, 0, C.width, C.height);
      g.imageSmoothingEnabled = true; g.globalAlpha = 0.45 * sobre; g.drawImage(B, 0, 0, w, h); g.globalAlpha = 0.6 * sobre; g.drawImage(C, 0, 0, w, h);
    }
    ctx.globalCompositeOperation = "lighter"; ctx.drawImage(G, 0, 0, w * 4, h * 4); ctx.globalCompositeOperation = "source-over";

    // --- flou de profondeur : le lointain et le tout premier plan, comme sur une photo de maquette
    if (o.fin) {
      P.x.globalCompositeOperation = "lighter"; P.x.drawImage(G, 0, 0);
      const haut = o.combat ? 0.3 : 0.3, bas = o.combat ? 0.97 : 0.88;
      flou(ctx, P, w, h, 0, haut, true); flou(ctx, P, w, h, bas, 1, false);
    }
    ctx.restore();
  }
  function flou(ctx, P, w, h, a, b, versHaut) {
    const y0 = Math.floor(a * h), l = Math.ceil((b - a) * h) + 1, d = 2, wd = Math.ceil(w / d), ld = Math.ceil(l / d);
    const F = couche("flou" + (versHaut ? "H" : "B"), wd, ld), f = F.x;
    f.imageSmoothingEnabled = true; f.globalAlpha = 1; f.globalCompositeOperation = "copy"; f.drawImage(P, 0, y0, w, l, 0, 0, w / d, l / d);
    f.globalCompositeOperation = "source-over"; f.globalAlpha = 0.5; f.drawImage(F, 1, 0); f.drawImage(F, -1, 0); f.drawImage(F, 0, 1); f.globalAlpha = 1;
    f.globalCompositeOperation = "destination-in";
    f.drawImage(couche("masque" + (versHaut ? "H" : "B"), wd, ld, (x, lw, lh) => { const g = x.createLinearGradient(0, 0, 0, lh); g.addColorStop(versHaut ? 0 : 1, "rgba(0,0,0,.95)"); g.addColorStop(0.45, "rgba(0,0,0,.6)"); g.addColorStop(versHaut ? 1 : 0, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(0, 0, lw, lh); }), 0, 0);
    ctx.drawImage(F, 0, y0 * 4, wd * d * 4, ld * d * 4);
  }

  /* ------------------------------------------------------------------ liseré de lumière au bord d'un personnage */
  function lisere(img, coul, dx, dy, force) {
    const e = toile(img.width, img.height), x = e.getContext("2d"), s = toile(img.width, img.height), y = s.getContext("2d");
    y.drawImage(img, 0, 0); y.globalCompositeOperation = "source-in"; y.fillStyle = coul; y.fillRect(0, 0, s.width, s.height);
    y.globalCompositeOperation = "destination-out"; y.drawImage(img, dx, dy);
    x.drawImage(img, 0, 0); x.globalCompositeOperation = "source-atop"; x.globalAlpha = force; x.drawImage(s, 0, 0);
    return e;
  }

  /* ------------------------------------------------------------------ décor d'un combat, pris dans la vraie carte
     s : scène fournie par Monde.sceneCombat ; g : cadrage { px: pixels par tuile à la place du monstre, pxHeros, mx, my, hy }
     Le monstre garde l'entrée de son repaire : tout est à la même échelle que sur la carte. */
  function peindreCombat(cv, s, g, boss) {
    const w = cv.width, h = cv.height, ctx = cv.getContext("2d"), m = s.m, r = m.relief;
    // Hauteur de l'œil et horizon : déduits des deux points au sol (monstre et héros)
    const Hc = (g.hy - g.my) / (g.pxHeros - g.px), horizon = g.my - Hc * g.px, F = 1.25 * h, recul = F / g.px;
    const cam = camera({ F, Hc, horizon, cw: w, ch: h, camY: s.y + recul, cx: s.x - (g.mx - w / 2) / g.px });
    const info = Decor.peindreArene(cv, m.def.biome, boss, { cielSeul: Math.round(horizon) });
    ctx.imageSmoothingEnabled = false;
    sol(ctx, cam, r.sol);
    // brume posée sur l'horizon : elle fond le bout de la carte dans le ciel
    const b = m.u.brume || m.u.nuit, gb = ctx.createLinearGradient(0, horizon - h * 0.1, 0, horizon + h * 0.2);
    gb.addColorStop(0, "rgba(" + b + ",0)"); gb.addColorStop(0.4, "rgba(" + b + ",.6)"); gb.addColorStop(1, "rgba(" + b + ",0)");
    ctx.fillStyle = gb; ctx.fillRect(0, horizon - h * 0.1, w, h * 0.3);
    // rien ne s'interpose entre l'œil et le monstre ; devant, seuls les côtés de l'image sont garnis
    const gene = (x, y) => {
      if (y <= s.y - 0.3) return Math.abs(x - s.x) < s.vide && y > s.y - 1.4;
      const [sx] = cam.ecran(x, y); return cam.camY - y < 3.5 || (sx > w * 0.02 && sx < w * 0.98);
    };
    const ents = [];
    for (let y = r.y0; y <= Math.min(r.y1, Math.floor(cam.camY)); y++) {
      for (const ob of r.objets[y] || []) if (!gene(ob.tx + 0.5, y + 1)) ents.push({ x: ob.tx + 0.5, y: y + 1, img: ob.o.cv, ax: ob.o.ax, ay: ob.o.ay + 1, flamme: ob.flamme ? 0.75 : 0 });
      if (y < s.y - 1.5) for (const bl of r.rangs[y] || []) ents.push({ y: y + 1, bloc: bl });
    }
    for (const f of s.fixes) if (f.repaire || !gene(f.x, f.y)) ents.push(f);
    ents.sort((a, c) => a.y - c.y);
    const flammes = [];
    for (const e of ents) {
      if (e.bloc) { dessinerBloc(ctx, cam, r, e.bloc); continue; }
      const k = cam.echelle(e.y) / T, [x, y] = cam.ecran(e.x, e.y); if (x < -w || x > 2 * w || cam.camY - e.y < 0.8) continue;
      ctx.drawImage(e.img, x - e.ax * k, y - e.ay * k, e.img.width * k, e.img.height * k);
      if (e.flamme && x > 0 && x < w) flammes.push({ x, y: y - e.flamme * T * k, e: k * 0.75, ph: e.x * 3 });
    }
    const lumieres = m.lumieres.filter(l => cam.camY - l.y > 1.2).map(l => ({ x: l.x, y: l.y + 0.4, z: 0.6, r: l.r, coul: l.coul }));
    eclairer(ctx, { cam, u: m.u, biome: m.def.biome, lumieres, trous: [[g.mx, g.my - h * 0.2, w * 0.36, 0.95], [w * 0.22, h * 0.8, h * 0.6, 0.6]], t: 4, fin: true, combat: true });
    if (boss) { const R = h * 0.75, y = g.my - h * 0.25, gr = ctx.createRadialGradient(g.mx, y, 8, g.mx, y, R); gr.addColorStop(0, "rgba(220,40,10,.2)"); gr.addColorStop(1, "rgba(220,40,10,0)"); ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h); ctx.globalCompositeOperation = "source-over"; }
    return Object.assign(info, { flammes });
  }

  // raid : l'arène reste peinte, elle reçoit seulement les halos et le flou du lointain
  function ambiance(cv, biome) {
    const u = Object.assign({ nom: biome }, Decor.univers(biome));
    eclairer(cv.getContext("2d"), { cam: { cw: cv.width, ch: cv.height }, u, biome, lumieres: [], trous: [], t: 4, fin: true, combat: true, sansNuit: true });
  }

  return { ambiance, preparer, camera: cameraMonde, sol, dessinerBloc, ombre, eclairer, lisere, peindreCombat, PENTE };
})();
