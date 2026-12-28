/* Donjons et Conjugaisons — le village de l'Encrier, zone d'entraînement :
   emplacements, personnages, objets, intérieurs des maisons et bruitages (tout est dessiné et synthétisé par le code).
   Partagé par le jeu (index.html) et par l'éditeur de l'espace enseignant (prof.html). */
"use strict";

const Village = (function () {
  /* ------------------------------------------------------------------ emplacements (tuiles de la carte 48 × 34)
     Maisons : coin haut-gauche du toit (5 × 3 tuiles), porte au milieu du mur. Extérieur : la tuile du personnage ou de l'objet. */
  const MAISONS = [
    { id: "M1", x: 5, y: 6, nom: "Maison du nord-ouest" }, { id: "M2", x: 12, y: 6, nom: "Maison du nord" },
    { id: "M3", x: 30, y: 6, nom: "Maison du nord-est" }, { id: "M4", x: 37, y: 6, nom: "Maison du grand nord-est" },
    { id: "M5", x: 5, y: 23, nom: "Maison du sud-ouest" }, { id: "M6", x: 12, y: 23, nom: "Maison du sud" },
    { id: "M7", x: 30, y: 23, nom: "Maison du sud-est" }, { id: "M8", x: 37, y: 23, nom: "Maison du grand sud-est" },
  ];
  const EXTERIEURS = [
    { id: "E1", x: 18, y: 15, nom: "À gauche de la place (arrivée)" }, { id: "E2", x: 29, y: 14, nom: "À droite de la place" },
    { id: "E3", x: 18, y: 19, nom: "Sous la place, à gauche" }, { id: "E4", x: 29, y: 19, nom: "Sous la place, à droite" },
    { id: "E5", x: 10, y: 13, nom: "Prairie de l'ouest" }, { id: "E6", x: 36, y: 13, nom: "Prairie de l'est" },
    { id: "E7", x: 10, y: 20, nom: "Prairie du sud-ouest" }, { id: "E8", x: 37, y: 20, nom: "Prairie du sud-est" },
    { id: "E9", x: 19, y: 6, nom: "Bout du chemin du nord" }, { id: "E10", x: 27, y: 6, nom: "Bosquet du nord" },
    { id: "E11", x: 19, y: 29, nom: "Bord des champs, à gauche" }, { id: "E12", x: 28, y: 29, nom: "Bord des champs, à droite" },
    { id: "E13", x: 4, y: 16, nom: "Lisière de l'ouest" }, { id: "E14", x: 43, y: 13, nom: "Lisière du nord-est" },
    { id: "E15", x: 43, y: 20, nom: "Lisière du sud-est" }, { id: "E16", x: 15, y: 17, nom: "Au milieu de la prairie" },
  ];
  const porte = m => ({ x: m.x + 2, y: m.y + 2 });

  /* ------------------------------------------------------------------ outils de dessin */
  function toile(w, h) { const cv = document.createElement("canvas"); cv.width = w; cv.height = h; return cv; }
  function teinte(hex, f) {
    let n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const t = f < 0 ? 0 : 255, k = Math.abs(f);
    r = Math.round(r + (t - r) * k); g = Math.round(g + (t - g) * k); b = Math.round(b + (t - b) * k);
    return "#" + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
  }

  /* ------------------------------------------------------------------ personnages et objets
     Dessinés par habitants.js et objets.js ; ici, leur nom et leur image prête : 128 × 160 (dessin de 64 × 80 doublé), pieds à 96 % de la hauteur. */
  const PERSONNAGES = {
    villageois: { nom: "Villageois" }, villageoise: { nom: "Villageoise" }, forgeron: { nom: "Forgeron" },
    boulangere: { nom: "Boulangère" }, garde: { nom: "Garde" }, enfant: { nom: "Enfant" }, vieille: { nom: "Vieille dame" },
    barde: { nom: "Barde" }, archiviste: { nom: "Archiviste" }, herboriste: { nom: "Herboriste" }, sage: { nom: "Sage" },
    pecheur: { nom: "Pêcheur" }, chat: { nom: "Chat", animal: true }, chien: { nom: "Chien", animal: true },
    poule: { nom: "Poule", animal: true },
  };
  const OBJETS = {
    panneau: { nom: "Panneau" }, puits: { nom: "Puits" }, fontaine: { nom: "Fontaine" }, cloche: { nom: "Cloche" },
    boite: { nom: "Boîte aux lettres" }, statue: { nom: "Statue" }, tonneau: { nom: "Tonneau" }, coffre: { nom: "Coffre" },
    epouvantail: { nom: "Épouvantail" }, feu: { nom: "Feu de camp" }, etal: { nom: "Étal du marché" },
    pierre: { nom: "Pierre à runes" },
  };
  const images = {};
  const image = (cle, d) => { if (!images[cle]) d().peindre(images[cle] = toile(1, 1), 2); return images[cle]; };
  /* t : le temps en secondes (le personnage respire, le feu et l'eau bougent) ; sans lui, l'image est fixe. */
  function personnage(type, t) {
    if (!PERSONNAGES[type]) type = "villageois";
    const pas = t && t % 1.8 < 0.9 ? 4 : 0;
    return image("p" + type + pas, () => Habitants.dessiner(type, pas));
  }
  function objet(type, t) {
    if (!OBJETS[type]) type = "panneau";
    const n = Objets.ANIMES[type], k = t && n ? Math.floor(t * 7) % n : 0;
    return image("o" + type + k, () => Objets.dessiner(type, k));
  }
  /* Porte d'une maison (16 × 16), posée sur le mur. */
  function dessinPorte(ouverte) {
    const cv = toile(16, 16), c = cv.getContext("2d"), r = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    r(3, 2, 10, 14, "#3e2723"); r(4, 3, 8, 13, ouverte ? "#120c08" : "#8d5a2b");
    if (!ouverte) { r(4, 3, 8, 1, "#a1683a"); r(8, 3, 1, 13, "#6d4022"); r(10, 9, 1, 2, "#f1c40f"); }
    r(2, 15, 12, 1, "#5d4037");
    return cv;
  }

  /* ------------------------------------------------------------------ intérieurs : décor de 128 × 80, agrandi 4 fois ; l'image rendue (512 × 320) est réutilisée */
  const INTERIEURS = {
    chaumiere: { nom: "Chaumière", mur: "#6b4f35", sol: "#7a5a3a" },
    forge: { nom: "Forge", mur: "#3d3540", sol: "#4a4040" },
    bibliotheque: { nom: "Bibliothèque", mur: "#4a3324", sol: "#5d3f2a" },
    taverne: { nom: "Taverne", mur: "#5a3a24", sol: "#6b4a2e" },
    chapelle: { nom: "Chapelle", mur: "#5c5a66", sol: "#6e6a74" },
    boulangerie: { nom: "Boulangerie", mur: "#8a6a4a", sol: "#7a5a3a" },
    herboristerie: { nom: "Herboristerie", mur: "#4a5a3a", sol: "#5d4a32" },
  };
  let piece = null;
  function interieur(style, occupant, t) {
    const I = INTERIEURS[style] || INTERIEURS.chaumiere, cv = piece = piece || toile(512, 320), c = cv.getContext("2d");
    c.setTransform(4, 0, 0, 4, 0, 0);
    const r = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    // mur, plinthe, plancher
    r(0, 0, 128, 44, I.mur); for (let y = 6; y < 44; y += 8) for (let x = (y / 8 % 2) * 8; x < 128; x += 16) r(x, y, 15, 1, teinte(I.mur, -0.15));
    r(0, 0, 128, 3, teinte(I.mur, -0.35)); r(0, 44, 128, 3, teinte(I.mur, -0.4));
    r(0, 47, 128, 33, I.sol); for (let y = 51; y < 80; y += 5) r(0, y, 128, 1, teinte(I.sol, -0.2));
    for (let x = 0; x < 128; x += 22) r(x + (x % 3) * 3, 47, 1, 33, teinte(I.sol, -0.12));
    const fenetre = (x, y) => { r(x, y, 14, 12, "#2c3e50"); r(x + 1, y + 1, 12, 10, "#5d8aa8"); r(x + 7, y, 1, 12, "#3e2723"); r(x, y + 6, 14, 1, "#3e2723"); r(x + 2, y + 2, 3, 3, "#a9cce3"); };
    const flamme = (x, y, k) => { const f = Math.sin((t || 0) * 12 + x) > 0 ? 1 : 0; r(x, y + 2, 4, 3, "#e67e22"); r(x + 1, y - f, 2, 3, "#f1c40f"); if (k) r(x + 1, y + 3, 2, 1, "#ffe066"); };
    switch (style) {
      case "forge":
        r(4, 14, 30, 30, "#5d5560"); r(8, 24, 22, 20, "#1a1418"); r(10, 30, 18, 14, "#e25822"); r(12, 34, 14, 8, "#ffb142"); r(4, 10, 30, 4, "#4a4048");
        r(90, 52, 22, 6, "#636e72"); r(96, 58, 10, 10, "#4b5354"); r(88, 50, 26, 3, "#95a5a6");
        [44, 50, 56].forEach(x => { r(x, 10, 2, 16, "#95a5a6"); r(x - 1, 8, 4, 3, "#636e72"); });
        r(110, 24, 12, 20, "#6d4c41"); r(111, 26, 10, 2, "#b2bec3"); r(111, 32, 10, 2, "#b2bec3");
        break;
      case "bibliotheque":
        [[4, 6], [96, 6]].forEach(([x0, y0]) => { r(x0, y0, 28, 40, "#3e2723");
          for (let k = 0; k < 4; k++) { r(x0 + 2, y0 + 3 + k * 10, 24, 1, "#2a1a12"); for (let b = 0; b < 8; b++) r(x0 + 2 + b * 3, y0 + 4 + k * 10 - (b % 3), 2, 6 + (b % 3), ["#8e2b2b", "#2c3e8f", "#1e8449", "#b7950b", "#6c3483"][(b + k) % 5]); } });
        fenetre(56, 10); r(48, 56, 30, 4, "#6d4c41"); r(50, 60, 2, 12, "#5d4037"); r(74, 60, 2, 12, "#5d4037"); r(56, 52, 8, 4, "#f5f6fa"); r(66, 53, 6, 3, "#8e2b2b"); flamme(52, 49);
        break;
      case "taverne":
        r(0, 40, 50, 14, "#5d3a1e"); r(0, 38, 50, 3, "#7a4a24"); [6, 18, 30].forEach(x => { r(x, 30, 6, 8, "#d4a845"); r(x + 1, 31, 4, 2, "#fff7c2"); });
        [[92, 26], [108, 26], [100, 12]].forEach(([x, y]) => { r(x, y, 14, 16, "#8d6e63"); r(x, y + 3, 14, 1, "#636e72"); r(x, y + 11, 14, 1, "#636e72"); r(x + 5, y + 6, 4, 4, "#5d4037"); });
        r(70, 58, 26, 4, "#7a4a24"); r(72, 62, 2, 10, "#5d4037"); r(92, 62, 2, 10, "#5d4037"); r(78, 54, 4, 4, "#d4a845"); flamme(86, 51, 1); fenetre(60, 10);
        break;
      case "chapelle":
        [[20, 6], [94, 6]].forEach(([x, y]) => { r(x, y, 14, 26, "#2c3e50"); r(x + 1, y + 1, 12, 24, "#1a2533");
          [["#e74c3c", 0], ["#3498db", 1], ["#f1c40f", 2], ["#2ecc71", 3]].forEach(([col, k]) => r(x + 2 + (k % 2) * 6, y + 2 + (k >> 1) * 11, 4, 9, col)); r(x + 6, y, 2, 26, "#2c3e50"); });
        r(48, 30, 32, 14, "#ecf0f1"); r(48, 30, 32, 2, "#d4a845"); r(62, 14, 4, 14, "#d4a845"); r(58, 18, 12, 3, "#d4a845");
        [50, 76].forEach(x => { r(x, 22, 2, 8, "#f5f6fa"); flamme(x - 1, 17); });
        r(10, 60, 30, 4, "#6d4c41"); r(88, 60, 30, 4, "#6d4c41");
        break;
      case "boulangerie":
        r(4, 8, 36, 36, "#a04030"); r(8, 22, 28, 22, "#2a1410"); r(10, 30, 24, 12, "#e25822"); r(4, 6, 36, 3, "#7a2a20"); r(14, 0, 8, 8, "#6d6060");
        r(88, 10, 36, 34, "#6d4c41"); for (let k = 0; k < 3; k++) { r(88, 20 + k * 10, 36, 2, "#4e342e"); for (let b = 0; b < 5; b++) { r(90 + b * 7, 15 + k * 10, 6, 4, "#d4a845"); r(90 + b * 7, 15 + k * 10, 6, 1, "#e1c16e"); } }
        r(50, 56, 30, 4, "#7a4a24"); r(54, 52, 8, 4, "#e1c16e"); r(66, 52, 10, 4, "#d4a845");
        break;
      case "herboristerie":
        for (let x = 6; x < 120; x += 10) { r(x, 3, 1, 6, "#5d4037"); r(x - 2, 9, 5, 7, ["#27ae60", "#8bc34a", "#a1887f", "#16a085"][x % 4]); }
        r(6, 22, 34, 22, "#5d4037"); for (let k = 0; k < 2; k++) for (let b = 0; b < 6; b++) { r(8 + b * 5, 24 + k * 10, 4, 7, ["#3498db", "#9b59b6", "#2ecc71", "#e74c3c"][(b + k) % 4]); r(8 + b * 5, 24 + k * 10, 4, 2, "#dfe6e9"); }
        r(92, 50, 20, 14, "#2d3436"); r(90, 48, 24, 4, "#636e72"); r(95, 46, 14, 3, "#55efc4"); flamme(96, 64); flamme(104, 64); fenetre(60, 10);
        break;
      default: // chaumière
        r(6, 10, 30, 34, "#7f8c8d"); r(10, 24, 22, 20, "#1a1418"); r(12, 34, 18, 10, "#e25822"); r(14, 37, 14, 6, "#ffb142"); r(4, 8, 34, 4, "#636e72");
        r(92, 46, 30, 16, "#a1683a"); r(92, 46, 30, 4, "#ecf0f1"); r(94, 42, 8, 6, "#ecf0f1"); r(92, 62, 2, 6, "#5d4037"); r(120, 62, 2, 6, "#5d4037");
        fenetre(56, 10); r(50, 58, 24, 4, "#7a4a24"); r(52, 62, 2, 10, "#5d4037"); r(70, 62, 2, 10, "#5d4037"); r(58, 54, 6, 4, "#d4a845");
    }
    // tapis, occupant, lumière chaude
    r(44, 70, 40, 8, "#7b241c"); r(46, 71, 36, 6, "#a93226");
    if (occupant) {
      c.imageSmoothingEnabled = false; c.drawImage((OBJETS[occupant] ? objet : personnage)(occupant, t), 48, 18.5, 32, 40);
    }
    const g = c.createRadialGradient(64, 40, 10, 64, 40, 90); g.addColorStop(0, "rgba(255,190,110,0)"); g.addColorStop(1, "rgba(10,5,15,.55)");
    c.fillStyle = g; c.fillRect(0, 0, 128, 80);
    return cv;
  }

  /* ------------------------------------------------------------------ bruitages synthétisés (Web Audio) */
  const BRUITAGES = {
    porte: "Porte qui grince", cloche: "Cloche", eau: "Eau (plouf)", marteau: "Marteau sur l'enclume", piece: "Pièce d'or", magie: "Magie",
    miaou: "Miaou", ouaf: "Ouaf", cot: "Poule", oiseau: "Oiseaux", pages: "Pages tournées", feu: "Feu qui crépite",
  };
  function bruit(ctx, duree) {
    const n = Math.floor(ctx.sampleRate * duree), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource(); s.buffer = b; return s;
  }
  function env(ctx, g, t0, att, val, dec) { g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(val, t0 + att); g.gain.exponentialRampToValueAtTime(0.0001, t0 + att + dec); }
  function osc(ctx, dest, type, f0, f1, t0, duree, vol) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t0);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t0 + duree); env(ctx, g, t0, 0.01, vol, duree); o.connect(g).connect(dest); o.start(t0); o.stop(t0 + duree + 0.05);
  }
  function bruitFiltre(ctx, dest, type, f, q, t0, duree, vol, f1) {
    const s = bruit(ctx, duree + 0.05), fl = ctx.createBiquadFilter(), g = ctx.createGain(); fl.type = type; fl.frequency.setValueAtTime(f, t0); fl.Q.value = q;
    if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t0 + duree); env(ctx, g, t0, 0.005, vol, duree); s.connect(fl).connect(g).connect(dest); s.start(t0); s.stop(t0 + duree + 0.05);
  }
  function jouerBruitage(ctx, dest, nom) {
    const t = ctx.currentTime + 0.02;
    switch (nom) {
      case "porte": osc(ctx, dest, "sawtooth", 180, 420, t, 0.55, 0.12); osc(ctx, dest, "sawtooth", 230, 160, t + 0.5, 0.35, 0.08); bruitFiltre(ctx, dest, "lowpass", 300, 1, t + 0.85, 0.15, 0.5); break;
      case "cloche": [1, 2.4, 3.9, 5.4].forEach((k, i) => osc(ctx, dest, "sine", 440 * k, null, t, 2.2 - i * 0.4, 0.25 / (i + 1))); break;
      case "eau": osc(ctx, dest, "sine", 900, 180, t, 0.18, 0.35); bruitFiltre(ctx, dest, "bandpass", 1200, 2, t + 0.05, 0.4, 0.25, 400); break;
      case "marteau": [0, 0.35].forEach(d => { bruitFiltre(ctx, dest, "highpass", 2000, 1, t + d, 0.08, 0.5); [1, 2.76, 5.4].forEach(k => osc(ctx, dest, "sine", 620 * k, null, t + d, 0.6, 0.12)); }); break;
      case "piece": osc(ctx, dest, "square", 1320, null, t, 0.08, 0.1); osc(ctx, dest, "square", 1760, null, t + 0.08, 0.3, 0.1); break;
      case "magie": [523, 659, 784, 1047, 1319].forEach((f, i) => osc(ctx, dest, "triangle", f, f * 1.01, t + i * 0.07, 0.5, 0.12)); break;
      case "miaou": { const o = ctx.createOscillator(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = "sawtooth";
        o.frequency.setValueAtTime(500, t); o.frequency.linearRampToValueAtTime(850, t + 0.18); o.frequency.linearRampToValueAtTime(420, t + 0.6);
        fl.type = "bandpass"; fl.frequency.setValueAtTime(900, t); fl.frequency.linearRampToValueAtTime(1800, t + 0.2); fl.frequency.linearRampToValueAtTime(700, t + 0.6); fl.Q.value = 4;
        env(ctx, g, t, 0.05, 0.4, 0.6); o.connect(fl).connect(g).connect(dest); o.start(t); o.stop(t + 0.75); break; }
      case "ouaf": [0, 0.3].forEach(d => { osc(ctx, dest, "sawtooth", 320, 160, t + d, 0.16, 0.25); bruitFiltre(ctx, dest, "bandpass", 700, 3, t + d, 0.12, 0.3); }); break;
      case "cot": [0, 0.16, 0.32, 0.6].forEach((d, i) => osc(ctx, dest, "square", i === 3 ? 900 : 700, i === 3 ? 1300 : 600, t + d, i === 3 ? 0.3 : 0.08, 0.08)); break;
      case "oiseau": [0, 0.18, 0.5, 0.62].forEach(d => osc(ctx, dest, "sine", 2800, 4200, t + d, 0.09, 0.15)); break;
      case "pages": [0, 0.22, 0.42].forEach(d => bruitFiltre(ctx, dest, "bandpass", 3000, 0.8, t + d, 0.16, 0.25, 1500)); break;
      case "feu": for (let i = 0; i < 14; i++) bruitFiltre(ctx, dest, "highpass", 1500 + Math.random() * 2500, 1, t + Math.random() * 1.2, 0.02 + Math.random() * 0.04, 0.3 + Math.random() * 0.4); bruitFiltre(ctx, dest, "lowpass", 400, 1, t, 1.3, 0.15); break;
    }
  }

  return {
    MAISONS, EXTERIEURS, porte, PERSONNAGES, OBJETS, INTERIEURS, BRUITAGES,
    emplacement: id => MAISONS.find(m => m.id === id) || EXTERIEURS.find(e => e.id === id) || null,
    personnage, objet, interieur, dessinPorte, jouerBruitage,
  };
})();
