/* Donjons et Conjugaisons — combat animé (canvas).
   Décor : la vraie carte, devant l'entrée du lieu, pour un donjon ; l'arène de la carte (arenes.js) pour un boss ; entrée en scène, attaque avec élan, impact (gel, flash blanc, recul,
   écrasement, étincelles, débris), mort du monstre en éclats de pixels, chute du héros, soins.
   Les animations restent courtes (moins d'une seconde) : elles ne retardent jamais la correction.
   Vue « par-dessus l'épaule » : le héros, de dos, en bas à gauche ; l'adversaire en face, à droite, sur son socle
   (un boss est bien plus grand qu'un monstre de donjon). Les barres de vie sont des cartouches HTML (style.css, .vue-dos).
   Raid : vue « escouade » ; le héros au centre, de dos, entouré des camarades qui chargent en même temps que lui,
   face au boss collectif, plus grand encore. */
"use strict";

const Arene = (function () {
  let cv = null, ctx = null, actif = false, raf = 0, dernier = 0, tA = 0, gel = 0, vitesse = 1, ralentiJusqua = 0;
  let fond = null, infoFond = null, sceneRelief = null, enArene = false, accent = null, meteo = null, zone = null, boss = false, typeMonstre = "slime";
  let reduit = false, vueRaid = false, palettesA = null;
  let H = null, Mo = null;            // héros et monstre
  let allies = [];                    // raid : camarades en train de charger { pseudo, img, x, y, ech, dy, ph }
  let tweens = [], parts = [], textes = [], effets = [];
  let secousse = 0, flashEcran = null, voileRouge = 0, banniere = null;
  const REDUIT_SYS = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ------------------------------------------------------------------ outils */
  const E = {
    lin: x => x,
    sortie: x => 1 - Math.pow(1 - x, 3),
    entree: x => x * x,
    rebond: x => { const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); },
    elastique: x => x === 0 || x === 1 ? x : Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * (2 * Math.PI / 3)) + 1,
  };
  // la valeur de départ est lue au moment où l'animation commence (utile avec un délai)
  function tween(obj, vers, duree, ease, delai, fin) {
    tweens.push({ obj, de: null, vers, t0: tA + (delai || 0), duree, ease: E[ease || "sortie"], fin });
  }
  function apres(s, fn) { tweens.push({ obj: {}, de: null, vers: {}, t0: tA + s, duree: 0, ease: E.lin, fin: fn }); }
  const r = Math.random;
  // héros à contre-jour : teinte appliquée une fois pour toutes (un filtre à chaque image coûte cher sur un vieux PC)
  function assombrir(src) {
    const c = document.createElement("canvas"); c.width = src.width; c.height = src.height;
    const x = c.getContext("2d"); x.filter = "brightness(.88) contrast(1.05)"; x.drawImage(src, 0, 0);
    return Relief.lisere(c, "#ffd590", 1, 1, 0.55);   // un filet de lumière sur les bords
  }
  function silhouette(src, coul) {
    const c = document.createElement("canvas"); c.width = src.width; c.height = src.height;
    const x = c.getContext("2d"); x.drawImage(src, 0, 0); x.globalCompositeOperation = "source-in"; x.fillStyle = coul; x.fillRect(0, 0, c.width, c.height);
    return c;
  }
  // échelle du héros : pixels d'écran pour 1/40 de sa hauteur ; toujours paire, pour que sa toile de 64 × 80 tombe juste
  const echHeros = haut => Math.max(4, 2 * Math.round(haut / 80));

  /* ------------------------------------------------------------------ mise en place */
  /* Tout est à la même échelle, celle du sol : héros 1,25 tuile, monstre 1,6 (une maison de donjon en fait 4),
     boss 3,4 (les monuments de son arène en font 5 à 6). */
  function cadrerRelief(w, h) {
    const pxHeros = H.ech * 32, px = Mo.taille / (enArene ? Arenes.CADRE.tuiles * (boss ? 1 : 0.68) : 1.6), horizon = h * (enArene ? Arenes.CADRE.horizon : 0.36), oeil = (H.by - horizon) / pxHeros;
    Mo.by = Math.round(horizon + oeil * px);
    return { px, pxHeros, mx: Mo.bx, my: Mo.by, hy: H.by };
  }
  function dimensionner() {
    const a = cv.parentElement.getBoundingClientRect();
    const w = Math.max(200, Math.round(a.width)), h = Math.max(150, Math.round(a.height));
    let neuf = false;
    if (cv.width !== w || cv.height !== h || !fond) {
      cv.width = w; cv.height = h; neuf = true;
      fond = document.createElement("canvas"); fond.width = w; fond.height = h;
      if (!sceneRelief && !enArene) infoFond = Decor.peindreArene(fond, (zone && zone.biome) || "village", boss, { fuite: vueRaid ? 0.5 : 0.57 });
      if (vueRaid && Monde.graphismes().choix !== "plat") Relief.ambiance(fond, zone.biome);
    }
    if (vueRaid) {
      if (H) { H.ech = echHeros(h * 0.46); H.bx = Math.round(w * 0.5); H.by = Math.round(h + H.ech * 40 * 0.1); }
      if (Mo) { Mo.bx = Math.round(w * 0.5); Mo.by = Math.round(infoFond.sol + (h - infoFond.sol) * 0.42);
        Mo.taille = Math.max(96, Math.floor(Math.min(h * 0.84, w * 0.5, Mo.by - 6) / 32) * 32); }
      placerAllies();
      return;
    }
    if (!H || !Mo) return;
    H.ech = echHeros(h * 0.72); H.bx = Math.round(w * 0.22); H.by = Math.round(h + H.ech * 40 * 0.14);
    Mo.taille = Math.max(96, Math.floor((boss ? Math.min(h * 0.68, w * 0.42) : Math.min(h * 0.46, w * 0.3)) / 32) * 32);
    Mo.bx = Math.round(w * (boss ? 0.57 : 0.66));
    if (enArene) { const g = cadrerRelief(w, h); if (neuf) infoFond = Arenes.peindre(fond, zone.biome, g); }
    else if (sceneRelief) { const g = cadrerRelief(w, h); if (neuf) infoFond = Relief.peindreCombat(fond, sceneRelief, g); }
    else { const sol = infoFond.sol; Mo.by = Math.round(sol + (h - sol) * 0.5); }
    // le cartouche du héros se place juste à droite de lui, quelle que soit la taille de l'arène
    cv.parentElement.style.setProperty("--x-cartouche", Math.round(H.bx + H.ech * 16) + "px");
    if (neuf && !enArene) {   // les socles ne bougent pas : on les peint une seule fois, dans le décor (une arène a son propre sol)
      const c = fond.getContext("2d");
      socle(c, Mo.bx, Mo.by - 2, Mo.taille * 0.72, Mo.taille * 0.15);
      socle(c, H.bx, h - 2, H.ech * 24, H.ech * 5);
    }
  }
  // disque de terre, à la couleur du sol de la carte
  function socle(c, x, y, rx, ry) {
    const disque = (dy, k, coul) => { c.fillStyle = coul; c.beginPath(); c.ellipse(x, y + dy, rx * k, ry * k, 0, 0, Math.PI * 2); c.fill(); };
    const terre = infoFond.poussiere || "#a09080";
    disque(ry * 0.3, 1.03, "rgba(0,0,0,.5)");
    c.save(); c.globalAlpha = 0.5; disque(0, 1, terre); c.restore();
    disque(ry * 0.05, 0.93, "rgba(20,14,10,.45)");
  }
  // raid : places des camarades, de part et d'autre du héros, un peu en retrait (donc un peu plus petits)
  const PLACES = [[-0.2, 0.05], [0.2, 0.05], [-0.36, 0.1], [0.36, 0.1]];
  function placerAllies() {
    if (!H || !cv) return;
    allies.forEach((a, i) => {
      const [fx, fy] = PLACES[i % 4];
      a.ech = Math.max(2, 2 * Math.round(H.ech * 0.41)); a.x = Math.round(cv.width * (0.5 + fx)); a.y = Math.round(H.by - cv.height * fy);
    });
  }
  function escouade(liste) {
    if (!vueRaid || !palettesA) return;
    const garde = [];
    (liste || []).slice(0, 4).forEach(p => {
      let a = allies.find(x => x.pseudo === p.pseudo);
      if (!a) {
        const c = document.createElement("canvas"); Sprites.dessinerAvatar(p.avatar, palettesA, { vue: "dos" }).peindre(c, 1);
        a = { pseudo: p.pseudo, img: c, dy: 40, alpha: 0, ph: r() * 6 };
        tween(a, { dy: 0, alpha: 1 }, 0.5, "sortie");
      }
      garde.push(a);
    });
    allies = garde; placerAllies();
  }
  // un coup porté par un camarade : il bondit, le boss encaisse, le chiffre s'affiche
  function coupAllie(pseudo, degats) {
    if (!vueRaid || !Mo || Mo.mort) return;
    const a = allies.find(x => x.pseudo === pseudo);
    if (a) { tween(a, { dy: -a.ech * 40 * 0.18 }, 0.12, "sortie"); tween(a, { dy: 0 }, 0.3, "sortie", 0.14); }
    apres(0.12, () => {
      const cx = Mo.bx + (a ? (a.x - Mo.bx) * 0.25 : 0), cy = Mo.by - Mo.taille * (0.35 + r() * 0.25);
      Mo.flash = 0.6; tween(Mo, { flash: 0 }, 0.25, "entree");
      effets.push({ type: "entaille", x: cx, y: cy, age: 0, vie: 0.28 });
      etincelles(cx, cy, 8, "#ffd27a"); secouer(3);
      textes.push({ txt: "−" + degats + (pseudo ? " " + pseudo : ""), coul: "#ffd27a", x: cx, y: cy - 20, age: 0, vie: 1.3, gros: 0.8 });
    });
  }
  function dessinerAllies(t) {
    for (const a of allies) {
      const e = a.ech, w = 32 * e, h = 40 * e, resp = Math.sin(t * 2.2 + a.ph) * 0.012;
      ctx.save(); ctx.globalAlpha = a.alpha; ctx.translate(a.x, a.y + a.dy); ctx.scale(1 - resp, 1 + resp);
      ctx.filter = "brightness(.8) contrast(1.05)"; ctx.drawImage(a.img, -w / 2, -h, w, h); ctx.restore();
      ctx.globalAlpha = a.alpha; etiquette(a.pseudo, a.x, a.y + a.dy - h - 8, false); ctx.globalAlpha = 1;
    }
  }
  // part de vide sous les pieds d'un dessin (0 à 1) : sert à poser le monstre sur son socle
  function videDessous(src) {
    const w = src.width, h = src.height, d = src.getContext("2d").getImageData(0, 0, w, h).data;
    for (let i = w * h - 1; i >= 0; i--) if (d[i * 4 + 3] > 127) return (h - 1 - Math.floor(i / w)) / h;
    return 0;
  }
  function etiquette(txt, x, y, moi) {
    ctx.font = "bold 14px 'DejaVu Sans', sans-serif"; ctx.textAlign = "center";
    const l = ctx.measureText(txt).width + 14;
    ctx.fillStyle = "rgba(0,0,0,.7)"; ctx.fillRect(x - l / 2, y - 16, l, 21);
    ctx.fillStyle = moi ? "#f0c776" : "#e8dcc0"; ctx.fillText(txt, x, y); ctx.textAlign = "left";
  }

  // haut du corps du héros (point d'ancrage des soins, auras, chiffres)
  function torse() {
    return { x: H.bx + H.dx, y: H.by + H.dy - H.ech * 40 * 0.6 };
  }

  function demarrer(z, biome, avatar, palettes) {
    cv = document.getElementById("arene-cv"); ctx = cv.getContext("2d");
    zone = Object.assign({}, z, { biome }); vueRaid = z.type === "raid"; boss = vueRaid || z.type === "boss" || z.type === "boss_lecon";
    palettesA = palettes; allies = [];
    typeMonstre = z.image ? "image" : z.monstre.type;
    tweens = []; parts = []; textes = []; effets = []; secousse = 0; flashEcran = null; voileRouge = 0; gel = 0; vitesse = 1; tA = 0;
    fond = null; enArene = (boss && !vueRaid) || z.type === "revision"; /* la révision se fait dans la lice du village */ accent = enArene ? Arenes.accent(biome) : "#dc1e0a";
    sceneRelief = boss || enArene ? null : Monde.sceneCombat(z.id);
    const poses = [0, 1, 2, 3, 4].map(pas => { const c = document.createElement("canvas"); Sprites.dessinerAvatar(avatar, palettes, { vue: "dos", pas }).peindre(c, 1); return assombrir(c); });
    H = { poses, rouges: [], dx: 0, dy: 0, sx: 1, sy: 1, rot: 0, alpha: 1, flash: 0, rouge: 0, gris: 0, marche: true, aura: null, fantomes: [] };
    const spr = document.createElement("canvas");
    // teinte et filet de lumière : appliqués une fois pour toutes, un filtre à chaque image coûte cher
    const eclairerMonstre = () => {
      const c = document.createElement("canvas"); c.width = spr.width; c.height = spr.height;
      const x = c.getContext("2d"); x.filter = "brightness(.86) saturate(.85) contrast(1.12)"; x.drawImage(spr, 0, 0);
      const p = Math.max(1, Math.round(spr.width / 40)); Mo.vu = z.image ? c : Relief.lisere(c, enArene ? teinte(accent, 0.25) : boss ? "#ff9a60" : "#ffe0b0", -p, p, 0.5);
    };
    const majSilhouettes = () => { eclairerMonstre(); Mo.blanc = silhouette(spr, "#ffffff"); Mo.rougeC = silhouette(spr, "#ff2a1a"); Mo.vide = videDessous(spr); };
    Sprites.peindreMonstreZone(spr, z, boss && z.image ? 16 : 6, null, () => { if (Mo && Mo.spr === spr) majSilhouettes(); });
    Mo = { spr, dx: 0, dy: 0, sx: 1, sy: 1, rot: 0, alpha: 0, flash: 0, rouge: 0, mort: false, pvRatio: 1, couleur: z.monstre.couleur };
    majSilhouettes();
    dimensionner();
    meteo = reduit ? null : Decor.creerMeteo(infoFond.meteo, 0.6);
    // entrée en scène
    H.dy = H.ech * 40 * 0.7; tween(H, { dy: 0 }, 0.6, "sortie", 0, () => { H.marche = false; });
    if (boss) {
      Mo.dy = -cv.height; Mo.alpha = 1;
      tween(Mo, { dy: 0 }, 0.42, "entree", 0.25, () => {
        secouer(14); poussiere(Mo.bx, Mo.by, 22, infoFond.poussiere);
        Mo.sx = 1.25; Mo.sy = 0.75; tween(Mo, { sx: 1, sy: 1 }, 0.5, "elastique");
        flashEcran = { c: "200,20,10", a: reduit ? 0.15 : 0.45 }; banniere = { t0: tA, txt: vueRaid ? "RAID" : "BOSS", sous: z.monstre.nom };
      });
    } else {
      Mo.dx = 60; Mo.sx = 0.4; Mo.sy = 1.6;
      tween(Mo, { alpha: 1, dx: 0 }, 0.35, "sortie", 0.15);
      tween(Mo, { sx: 1, sy: 1 }, 0.55, "elastique", 0.15);
      apres(0.18, () => fumee(Mo.bx, Mo.by - 40, 16, "#b0a8c0"));
    }
    if (!actif) { actif = true; dernier = performance.now(); raf = requestAnimationFrame(boucle); }
  }

  function arreter() { actif = false; cancelAnimationFrame(raf); }

  /* ------------------------------------------------------------------ particules et effets */
  function ajouter(p) { if (reduit && parts.length > 40) return; parts.push(Object.assign({ age: 0, g: 0, frot: 0, add: false, taille: 4 }, p)); }
  function etincelles(x, y, n, coul) {
    for (let i = 0; i < (reduit ? n / 3 : n); i++) { const a = r() * Math.PI * 2, v = 220 + r() * 380;
      ajouter({ type: "trait", x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vie: 0.25 + r() * 0.2, coul: coul || (r() < 0.5 ? "#fff6c0" : "#ffd040"), add: true, frot: 4, taille: 3 }); }
  }
  function debris(x, y, n, coul) {
    for (let i = 0; i < (reduit ? n / 3 : n); i++) ajouter({ type: "carre", x: x + (r() - 0.5) * 40, y: y + (r() - 0.5) * 40, vx: 60 + r() * 260, vy: -160 - r() * 240, g: 900, vie: 0.6 + r() * 0.4, coul, taille: 4 + (r() * 3 | 0) * 2 });
  }
  function poussiere(x, y, n, coul) {
    for (let i = 0; i < (reduit ? n / 3 : n); i++) { const s = r() < 0.5 ? -1 : 1;
      ajouter({ type: "nuage", x: x + s * r() * 30, y: y - 4, vx: s * (80 + r() * 160), vy: -20 - r() * 50, frot: 3, vie: 0.5 + r() * 0.4, coul: coul || "#a09080", taille: 8 + r() * 10 }); }
  }
  function fumee(x, y, n, coul) {
    for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, v = 40 + r() * 90;
      ajouter({ type: "nuage", x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, frot: 2.5, vie: 0.5 + r() * 0.3, coul, taille: 10 + r() * 12 }); }
  }
  function etoiles(x, y, n, coul) {
    for (let i = 0; i < (reduit ? n / 2 : n); i++) ajouter({ type: "lueur", x: x + (r() - 0.5) * 70, y: y - r() * 90, vx: (r() - 0.5) * 20, vy: -50 - r() * 60, vie: 0.7 + r() * 0.5, coul, add: true, taille: 4 });
  }
  function secouer(a) { if (!reduit) secousse = Math.max(secousse, a); }
  function texte(txt, coul, cote, gros) {
    if (cote === "g") {
      // raid : au-dessus de la tête ; sinon le chiffre part du cartouche du héros, à côté de la barre qui bouge
      const p = torse(), c = vueRaid ? null : document.querySelector("#arene .combattant.heros");
      const x = c ? c.offsetLeft + c.offsetWidth / 2 : p.x, y = c ? c.offsetTop - 8 : p.y - H.ech * 40 * 0.25;
      textes.push({ txt, coul, x: x + (r() - 0.5) * 30, y, age: 0, vie: 1.1, gros: gros || 1 });
    } else textes.push({ txt, coul, x: Mo.bx + (r() - 0.5) * 30, y: Mo.by - (Mo.taille || 192) * 0.62, age: 0, vie: 1.1, gros: gros || 1 });
  }

  /* ------------------------------------------------------------------ actions */
  function impactMonstre(degats, fatal) {
    const cx = Mo.bx + Mo.dx, cy = Mo.by - Mo.taille * 0.45;
    if (!reduit) gel = 0.09;                       // arrêt sur image : l'impact « pèse »
    Mo.flash = 1; tween(Mo, { flash: 0 }, 0.3, "entree", 0.09);
    Mo.dx = 34; tween(Mo, { dx: 0 }, 0.55, "elastique", 0.09);
    Mo.sx = 1.22; Mo.sy = 0.8; tween(Mo, { sx: 1, sy: 1 }, 0.5, "elastique", 0.09);
    Mo.rouge = 0.7; tween(Mo, { rouge: 0 }, 0.5, "entree", 0.1);
    effets.push({ type: "entaille", x: cx, y: cy, age: 0, vie: 0.32 });
    etincelles(cx - 20, cy, 16);
    debris(cx, cy, 8, Mo.couleur || "#8a7a9a");
    secouer(fatal ? 12 : 7);
    if (typeof degats === "string") texte(degats, "#ffe066", "d", 1.2);      // boss, révision : on compte les bonnes réponses
    else texte("−" + degats, "#ffe066", "d", Math.min(1.8, 1 + degats / 40));
    if (fatal) apres(0.35, mortMonstre);
  }
  function attaqueHeros(degats, fatal) {
    // le héros bondit vers le fond de l'arène, devient plus petit, frappe, revient
    // (raid : il bondit droit devant ; sinon il atterrit au pied de l'adversaire, au-dessus de son propre cartouche)
    const hh = H.ech * 40, k = vueRaid ? 0.62 : 0.5;
    const vx = vueRaid ? 0 : Mo.bx - Mo.taille * 0.55 - H.bx, vy = vueRaid ? -(H.by - hh * 0.3 - Mo.by) * 0.55 : Mo.by + 4 - H.by;
    tween(H, { dy: hh * 0.08, sx: 1.04, sy: 0.94 }, 0.1, "sortie");
    apres(0.1, () => { H.marche = true; tween(H, { dx: vx, dy: vy, sx: k, sy: k }, 0.14, "entree"); });
    apres(0.24, () => { effets.push({ type: "arc", x: Mo.bx - 20, y: Mo.by - Mo.taille * 0.55, age: 0, vie: 0.2 }); impactMonstre(degats, fatal); });
    apres(0.38, () => { tween(H, { dx: 0, dy: 0, sx: 1, sy: 1 }, 0.32, "sortie", 0, () => { H.marche = false; }); });
  }
  function attaqueMonstre(degats, esquive, fatal) {
    // le boss se ramasse puis fond vers le joueur (il grossit à l'écran)
    Mo.rouge = 0; tween(Mo, { dy: -12, sx: 0.9, sy: 1.1, rouge: 0.55 }, 0.2, "sortie");
    apres(0.2, () => tween(Mo, { dy: cv.height * 0.12, sx: 1.28, sy: 1.22 }, 0.12, "entree"));
    apres(0.32, () => {
      const p = torse();
      if (esquive) {
        tween(H, { dx: -cv.width * 0.1 }, 0.14, "sortie"); tween(H, { dx: 0 }, 0.35, "sortie", 0.36);
        H.fantomes = [0.05, 0.1, 0.15].map(d => ({ retard: d }));
        apres(0.55, () => { H.fantomes = []; });
        texte("Esquive !", "#9fd3ff", "g", 1.2);
      } else {
        effets.push({ type: "griffes", x: p.x + 40, y: p.y, age: 0, vie: 0.4, grand: 2 });
        H.flash = 1; tween(H, { flash: 0 }, 0.35, "entree");
        H.dy = 30; tween(H, { dy: 0 }, 0.5, "elastique");
        H.sx = 1.08; H.sy = 0.92; tween(H, { sx: 1, sy: 1 }, 0.45, "elastique");
        etincelles(p.x, p.y, 12, "#ff6b5b");
        secouer(fatal ? 16 : 12); voileRouge = reduit ? 0.3 : 0.65;
        if (typeof degats === "string") texte(degats, "#ff6b5b", "g", 1.2);
        else texte("−" + degats, "#ff6b5b", "g", Math.min(1.8, 1 + degats / 30));
        if (fatal) apres(0.3, chuteHeros);
      }
      tween(Mo, { dy: 0, sx: 1, sy: 1, rouge: 0 }, 0.4, "sortie", 0.05);
    });
  }
  function mortMonstre() {
    Mo.mort = true;
    let n = 0;
    const clign = () => { Mo.flash = n % 2 ? 0 : 1; if (++n < 6) apres(0.07, clign); else eclater(); };
    clign();
    secouer(boss ? 10 : 6);
  }
  // le monstre éclate en morceaux de pixels
  function eclater() {
    Mo.flash = 0;
    const s = Mo.spr, x = s.getContext("2d"), d = x.getImageData(0, 0, s.width, s.height).data;
    const pas = Math.max(6, s.width / 16 | 0), k = Mo.taille / s.width;
    const ox = Mo.bx + Mo.dx - Mo.taille / 2, oy = Mo.by - Mo.taille;
    const cx = Mo.bx, cy = Mo.by - Mo.taille / 2;
    for (let j = 0; j < s.height; j += pas) for (let i = 0; i < s.width; i += pas) {
      const q = ((j + (pas >> 1)) * s.width + i + (pas >> 1)) * 4;
      if (d[q + 3] < 128) continue;
      if (reduit && r() < 0.6) continue;
      const px = ox + (i + pas / 2) * k, py = oy + (j + pas / 2) * k, a = Math.atan2(py - cy, px - cx), v = 120 + r() * (boss ? 420 : 260);
      ajouter({ type: "carre", x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 140, g: 520, frot: 0.6, vie: 0.9 + r() * 0.6, coul: "rgb(" + d[q] + "," + d[q + 1] + "," + d[q + 2] + ")", taille: pas * k * 0.9 });
    }
    Mo.alpha = 0;
    effets.push({ type: "onde", x: cx, y: cy, age: 0, vie: boss ? 0.8 : 0.5, r: boss ? 320 : 180 });
    etincelles(cx, cy, boss ? 40 : 20, "#ffffff");
    if (boss) { flashEcran = { c: "255,255,255", a: reduit ? 0.2 : 0.7 }; secouer(16); if (!reduit) { vitesse = 0.4; ralentiJusqua = tA + 0.5; } etoiles(cx, cy, 30, "#ffe066"); }
    fumee(cx, cy, 12, "#8a8090");
  }
  function chuteHeros() {
    tween(H, { dy: H.ech * 40 * 0.45, gris: 1 }, 0.7, "entree"); tween(H, { alpha: 0.6 }, 0.8, "lin", 0.4);
  }
  function soin(n) { const p = torse(); etoiles(p.x, p.y, 18, "#5be38d"); texte("+" + n, "#5be38d", "g", 1.1); H.sx = 1.08; H.sy = 1.08; tween(H, { sx: 1, sy: 1 }, 0.4, "elastique"); }
  function magie() { const p = torse(); etoiles(Mo.bx, Mo.by - 40, 16, "#8ab4ff"); etoiles(p.x, p.y, 10, "#8ab4ff"); }
  function aura(coul) { if (!H) return; H.aura = coul; if (coul) { const p = torse(); etoiles(p.x, p.y, 16, coul); } }
  // fin de combat qui ne découle pas du dernier coup (ex. : le boss n'a plus de questions)
  function fin(victoire) { if (victoire) { if (Mo && !Mo.mort) mortMonstre(); } else if (H && H.gris === 0) chuteHeros(); }
  function pv(ratio) { if (Mo) Mo.pvRatio = ratio; }

  /* ------------------------------------------------------------------ boucle */
  function maj(dt) {
    if (gel > 0) { gel -= dt; return; }
    if (vitesse < 1 && tA > ralentiJusqua) vitesse = 1;
    dt *= vitesse; tA += dt;
    for (const tw of tweens) {
      if (tA < tw.t0) continue;
      if (!tw.de) { tw.de = {}; for (const c in tw.vers) tw.de[c] = tw.obj[c]; }
      const k = tw.duree ? Math.min(1, (tA - tw.t0) / tw.duree) : 1, e = tw.ease(k);
      for (const c in tw.vers) tw.obj[c] = tw.de[c] + (tw.vers[c] - tw.de[c]) * e;
      if (k >= 1) { tw.fini = true; tw.fin && tw.fin(); }
    }
    tweens = tweens.filter(tw => !tw.fini);
    for (const p of parts) { p.age += dt; p.vy += p.g * dt; p.vx *= 1 - Math.min(1, p.frot * dt); p.vy *= 1 - Math.min(1, p.frot * dt * 0.5); p.x += p.vx * dt; p.y += p.vy * dt; }
    parts = parts.filter(p => p.age < p.vie);
    for (const t of textes) t.age += dt; textes = textes.filter(t => t.age < t.vie);
    for (const e of effets) e.age += dt; effets = effets.filter(e => e.age < e.vie);
    secousse *= Math.pow(0.0008, dt); if (secousse < 0.3) secousse = 0;
    voileRouge = Math.max(0, voileRouge - dt * 1.4);
    if (flashEcran) { flashEcran.a -= dt * 1.8; if (flashEcran.a <= 0) flashEcran = null; }
    // les combattants respirent
    if (Mo && !Mo.mort) {
      Mo.ph = (Mo.ph || 0) + dt * (Mo.pvRatio < 0.35 ? 1.7 : 1);
    }
    if (H) H.ph = (H.ph || 0) + dt;
  }

  function dessinerHeros(t) {
    const e = H.ech, ip = H.marche ? Math.floor(t * 14) % 4 : (H.ph % 1.4) < 0.9 ? 4 : 0, img = H.poses[ip];
    const w = 32 * e, h = 40 * e;
    const resp = H.marche ? 0 : Math.sin(H.ph * 4.5) * 0.015;
    const x = H.bx + H.dx, y = H.by + H.dy;
    if (H.aura) {
      const g = ctx.createRadialGradient(x, y - h * 0.45, 4, x, y - h * 0.45, h * 0.6);
      g.addColorStop(0, H.aura + "55"); g.addColorStop(1, H.aura + "00");
      ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.7 + 0.3 * Math.sin(t * 6); ctx.fillStyle = g; ctx.fillRect(x - h, y - h * 1.2, 2 * h, 1.4 * h);
      ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
    }
    const peindre = (dx, a) => {
      ctx.save(); ctx.translate(x + dx, y); ctx.rotate(H.rot); ctx.scale(H.sx * (1 - resp), H.sy * (1 + resp));
      ctx.globalAlpha = H.alpha * a;
      if (H.gris > 0) ctx.filter = "grayscale(" + H.gris + ") brightness(" + (1 - H.gris * 0.3) + ")";
      ctx.drawImage(img, -w / 2, -h, w, h);
      ctx.filter = "none";
      if (H.flash > 0) { ctx.globalAlpha = H.flash * 0.85; ctx.drawImage(H.rouges[ip] || (H.rouges[ip] = silhouette(img, "#ff3020")), -w / 2, -h, w, h); }
      ctx.restore();
    };
    H.fantomes.forEach((f, i) => peindre(30 + i * 22, 0.25));
    peindre(0, 1);
  }

  function dessinerMonstre(t) {
    if (Mo.alpha <= 0) return;
    const ph = Mo.ph || 0, lent = Mo.pvRatio < 0.35 ? 1.4 : 1;
    let idx = 0, idy = 0, isx = 0, isy = 0, irot = 0, ialpha = 1;
    switch (typeMonstre) {
      case "chauvesouris": idy = Math.sin(ph * 6) * 7; isx = Math.sin(ph * 12) * 0.06; break;
      case "spectre": idy = Math.sin(ph * 1.6) * 9; ialpha = 0.82 + 0.18 * Math.sin(ph * 2.3); idx = Math.sin(ph * 0.9) * 5; break;
      case "slime": isy = Math.sin(ph * 3) * 0.08; isx = -isy * 0.8; break;
      case "livre": idy = Math.sin(ph * 2) * 6; irot = Math.sin(ph * 1.3) * 0.05; break;
      case "golem": irot = Math.sin(ph * 1.1) * 0.02; isy = Math.sin(ph * 2.2) * 0.015; break;
      case "dragon": isy = Math.sin(ph * 1.8) * 0.035; isx = -isy * 0.6; idy = Math.sin(ph * 1.8) * 2; break;
      default: isy = Math.sin(ph * 2.4) * 0.035 * lent; isx = -isy * 0.7;
    }
    // ombre au sol (plus petite quand il flotte) ; ceux qui ne volent pas ont les pieds au sol
    const vol = typeMonstre === "chauvesouris" || typeMonstre === "spectre" || typeMonstre === "livre";
    const T = Mo.taille, x = Mo.bx + Mo.dx + idx, y = Mo.by + Mo.dy + idy + (vol ? 0 : Mo.vide * T);
    ctx.fillStyle = "rgba(0,0,0,.45)"; ctx.beginPath();
    ctx.ellipse(Mo.bx + Mo.dx, Mo.by - 2, T * (vol ? 0.24 : 0.36) * Math.max(0.05, Math.min(1, 1 + Mo.dy / 400)), 9, 0, 0, Math.PI * 2); ctx.fill();
    if (boss) {   // aura menaçante
      const g = ctx.createRadialGradient(x, y - T * 0.45, 10, x, y - T * 0.45, T * 0.85);
      g.addColorStop(0, accent); g.addColorStop(1, accent + "00");
      ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.26 + 0.1 * Math.sin(t * 3); ctx.fillStyle = g; ctx.fillRect(x - T, y - T * 1.4, 2 * T, 1.6 * T); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      if (!reduit && r() < 0.25) ajouter({ type: "lueur", x: x + (r() - 0.5) * T * 0.8, y: y - r() * 20, vx: 0, vy: -40 - r() * 50, vie: 0.8, coul: enArene ? accent : "#ff5a1a", add: true, taille: 3 });
    }
    ctx.save(); ctx.translate(x, y); ctx.rotate(Mo.rot + irot); ctx.scale(Mo.sx * (1 + isx) * (typeMonstre !== "image" ? -1 : 1), Mo.sy * (1 + isy));
    ctx.globalAlpha = Mo.alpha * ialpha;
    ctx.imageSmoothingEnabled = Mo.spr.width > 200;
    ctx.drawImage(Mo.vu, -T / 2, -T, T, T);
    // PV bas : il rougeoie par à-coups
    const rouge = Math.max(Mo.rouge, Mo.pvRatio < 0.35 && !Mo.mort ? 0.18 + 0.15 * Math.sin(t * 7) : 0);
    if (rouge > 0) { ctx.globalAlpha = Mo.alpha * rouge; ctx.drawImage(Mo.rougeC, -T / 2, -T, T, T); }
    if (Mo.flash > 0) { ctx.globalAlpha = Mo.alpha * Mo.flash; ctx.drawImage(Mo.blanc, -T / 2, -T, T, T); }
    ctx.restore(); ctx.imageSmoothingEnabled = false;
  }

  function dessinerEffets() {
    for (const e of effets) {
      const k = e.age / e.vie;
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      if (e.type === "arc") {
        // l'arc du coup d'arme
        for (let i = 0; i < 4; i++) {
          ctx.strokeStyle = i ? "rgba(255,240,180," + (0.5 - i * 0.1) * (1 - k) + ")" : "rgba(255,255,255," + (1 - k) + ")";
          ctx.lineWidth = 12 - i * 3; ctx.beginPath();
          ctx.arc(e.x, e.y, 70 + i * 6, -1.9 + k * 0.6, -1.9 + k * 0.6 + 2.6 * Math.min(1, k * 3)); ctx.stroke();
        }
      } else if (e.type === "entaille") {
        ctx.strokeStyle = "rgba(255,255,255," + (1 - k) + ")"; ctx.lineCap = "round";
        [[-1, 0], [1, 14]].forEach(([s, o]) => { ctx.lineWidth = 7 * (1 - k) + 1; ctx.beginPath(); ctx.moveTo(e.x - 55 * s, e.y - 55 + o); ctx.lineTo(e.x + 55 * s * Math.min(1, k * 4), e.y + 45 * Math.min(1, k * 4) + o); ctx.stroke(); });
      } else if (e.type === "griffes") {
        ctx.globalCompositeOperation = "source-over"; ctx.strokeStyle = "rgba(255,60,40," + (1 - k) + ")"; ctx.lineCap = "round"; ctx.lineWidth = 6 * (1 - k) + 2;
        const G = e.grand || 1; ctx.lineWidth *= G;
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(e.x + (30 - i * 16) * G, e.y - 50 * G); ctx.lineTo(e.x + (-20 - i * 16) * G, e.y + (-50 + 100 * Math.min(1, k * 5)) * G); ctx.stroke(); }
      } else if (e.type === "onde") {
        ctx.strokeStyle = "rgba(255,240,200," + (1 - k) + ")"; ctx.lineWidth = 10 * (1 - k) + 1;
        ctx.beginPath(); ctx.ellipse(e.x, e.y, e.r * E.sortie(k), e.r * 0.45 * E.sortie(k), 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }
  }

  function dessinerParticules() {
    for (const p of parts) {
      const a = 1 - p.age / p.vie;
      if (p.add) ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = Math.max(0, a);
      if (p.type === "trait") { ctx.strokeStyle = p.coul; ctx.lineWidth = p.taille; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); ctx.stroke(); }
      else if (p.type === "nuage") { ctx.globalAlpha = 0.45 * a; ctx.fillStyle = p.coul; const s = p.taille * (1 + p.age * 2); ctx.beginPath(); ctx.arc(p.x, p.y, s / 2, 0, Math.PI * 2); ctx.fill(); }
      else if (p.type === "lueur") { const s = p.taille * 5; ctx.drawImage(Decor.lueur(p.coul), p.x - s, p.y - s, 2 * s, 2 * s); ctx.fillStyle = "#fff"; ctx.fillRect(p.x - 1, p.y - 1, 2, 2); }
      else { ctx.fillStyle = p.coul; ctx.fillRect(Math.round(p.x - p.taille / 2), Math.round(p.y - p.taille / 2), p.taille, p.taille); }
      ctx.globalCompositeOperation = "source-over";
    }
    ctx.globalAlpha = 1;
  }

  function dessinerTextes() {
    ctx.textAlign = "center";
    for (const t of textes) {
      const k = t.age / t.vie, pop = k < 0.15 ? E.rebond(k / 0.15) : 1, taille = Math.round(30 * t.gros * pop);
      ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
      ctx.font = "bold " + taille + "px 'DejaVu Serif', serif";
      const y = t.y - E.sortie(k) * 50;
      ctx.lineWidth = 6; ctx.strokeStyle = "#000"; ctx.strokeText(t.txt, t.x, y);
      ctx.fillStyle = t.coul; ctx.fillText(t.txt, t.x, y);
    }
    ctx.globalAlpha = 1; ctx.textAlign = "left";
  }

  function boucle(ts) {
    if (!actif) return;
    if (!cv.isConnected || !cv.closest(".ecran.actif")) { arreter(); return; }
    const dt = Math.min(0.05, (ts - dernier) / 1000 || 0); dernier = ts;
    const a = cv.parentElement.getBoundingClientRect();
    if (Math.round(a.width) !== cv.width || Math.round(a.height) !== cv.height) dimensionner();
    maj(dt);
    const t = ts / 1000, w = cv.width, h = cv.height;
    ctx.save();
    if (secousse) ctx.translate((r() - 0.5) * secousse * 2, (r() - 0.5) * secousse * 2);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(fond, 0, 0);
    if (infoFond.flammes) for (const f of infoFond.flammes) Decor.flamme(ctx, f.x, f.y, reduit ? 0 : t, f.e, f.ph, f.cols);
    if (meteo) { meteo.maj(dt, 0, 0, w, h, t); }
    if (H && Mo) {
      // le plus en avant est dessiné en dernier
      dessinerMonstre(t);
      if (vueRaid) { dessinerAllies(t); dessinerHeros(t); if (H.alpha > 0.5) etiquette("Toi", H.bx + H.dx, H.by + H.dy - H.ech * 40 * 0.98, true); }
      else dessinerHeros(t);
    }
    dessinerEffets(); dessinerParticules();
    if (meteo) meteo.dessiner(ctx, t, 3);
    dessinerTextes();
    ctx.restore();
    if (voileRouge > 0) {
      const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.7);
      g.addColorStop(0, "rgba(200,0,0,0)"); g.addColorStop(1, "rgba(200,0,0," + voileRouge + ")"); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
    if (flashEcran) { ctx.fillStyle = "rgba(" + flashEcran.c + "," + Math.max(0, flashEcran.a) + ")"; ctx.fillRect(0, 0, w, h); }
    if (banniere) {
      const k = (tA - banniere.t0) / 1.6;
      if (k >= 1) banniere = null;
      else {
        ctx.globalAlpha = Math.min(1, k * 6, (1 - k) * 4); ctx.textAlign = "center";
        ctx.fillStyle = "rgba(0,0,0,.6)"; ctx.fillRect(0, h * 0.36, w, 64);
        ctx.font = "bold " + Math.round(40 + 8 * E.rebond(Math.min(1, k * 5))) + "px 'DejaVu Serif', serif"; ctx.fillStyle = "#ff4a3a"; ctx.fillText(banniere.txt, w / 2, h * 0.36 + 42);
        ctx.font = "15px 'DejaVu Sans', sans-serif"; ctx.fillStyle = "#f0d8c0"; ctx.fillText(banniere.sous, w / 2, h * 0.36 + 60);
        ctx.globalAlpha = 1; ctx.textAlign = "left";
      }
    }
    raf = requestAnimationFrame(boucle);
  }

  return {
    demarrer, arreter, attaqueHeros, attaqueMonstre, soin, magie, aura, pv, texte, fin, escouade, coupAllie,
    effetsReduits(on) { reduit = !!on || REDUIT_SYS; },
    estReduit() { return reduit; },
  };
})();
