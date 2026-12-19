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
  function contour(cv, col) {
    const c = cv.getContext("2d"), w = cv.width, h = cv.height, im = c.getImageData(0, 0, w, h), d = im.data, src = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) src[i] = d[i * 4 + 3] > 0 ? 1 : 0;
    const [R, G, B] = [1, 3, 5].map(i => parseInt(col.slice(i, i + 2), 16));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (src[y * w + x]) continue;
      const v = (xx, yy) => xx >= 0 && yy >= 0 && xx < w && yy < h && src[yy * w + xx];
      if (v(x - 1, y) || v(x + 1, y) || v(x, y - 1) || v(x, y + 1)) { const i = (y * w + x) * 4; d[i] = R; d[i + 1] = G; d[i + 2] = B; d[i + 3] = 255; }
    }
    c.putImageData(im, 0, 0);
    return cv;
  }
  const NOIR = "#1a1424";

  /* ------------------------------------------------------------------ personnages (16 × 24) */
  function humain(r, o) {
    const dy = o.petit ? 4 : 0, P = o.peau || "#e8b98f", H = o.cheveux || "#5b3a1e", Hd = teinte(H, -0.25);
    const T = o.haut || "#2e7d32", Td = teinte(T, -0.25), B = o.bas || "#4a3b2c";
    // jambes ou robe
    if (o.robe) { r(4, 15 + dy, 8, 7 - dy, T); r(8, 15 + dy, 4, 7 - dy, Td); r(3, 20, 10, 2, T); }
    else { r(5, 17 + dy, 2, 5 - dy, B); r(9, 17 + dy, 2, 5 - dy, teinte(B, -0.2)); }
    r(4, 22, 3, 1, "#3a2717"); r(9, 22, 3, 1, "#3a2717");
    // buste et bras
    r(4, 10 + dy, 8, 7, T); r(8, 10 + dy, 4, 7, Td); r(3, 11 + dy, 1, 5, T); r(12, 11 + dy, 1, 5, Td);
    r(3, 16 + dy, 1, 1, P); r(12, 16 + dy, 1, 1, P);
    if (o.tablier) { r(5, 12 + dy, 6, 7, o.tablier); r(5, 12 + dy, 6, 1, teinte(o.tablier, -0.15)); }
    if (o.ceinture) r(4, 15 + dy, 8, 1, o.ceinture);
    if (o.chale) { r(4, 10 + dy, 8, 3, o.chale); r(5, 13 + dy, 6, 1, o.chale); }
    // tête
    r(5, 3 + dy, 6, 7, P); r(10, 4 + dy, 1, 5, teinte(P, -0.1));
    r(6, 6 + dy, 1, 1, NOIR); r(9, 6 + dy, 1, 1, NOIR); r(7, 8 + dy, 2, 1, "#a0524a");
    if (o.lunettes) { r(5, 6 + dy, 2, 1, "#2d3436"); r(9, 6 + dy, 2, 1, "#2d3436"); r(7, 6 + dy, 2, 1, "#2d3436"); }
    // cheveux
    if (o.coiffure !== "chauve") { r(5, 2 + dy, 6, 2, H); r(4, 3 + dy, 1, 3, H); r(11, 3 + dy, 1, 3, Hd); }
    if (o.coiffure === "long") { r(4, 3 + dy, 1, 8, H); r(11, 3 + dy, 1, 8, Hd); }
    if (o.coiffure === "chignon") { r(6, 0 + dy, 4, 2, H); }
    if (o.barbe) { r(5, 7 + dy, 6, 3, o.barbe); r(6, 10 + dy, 4, 2, o.barbe); r(7, 8 + dy, 2, 1, "#a0524a"); }
    // couvre-chefs
    if (o.chapeau === "coiffe") { r(4, 1 + dy, 8, 3, "#f5f6fa"); r(5, 0 + dy, 6, 1, "#f5f6fa"); }
    if (o.chapeau === "casque") { r(4, 1 + dy, 8, 3, "#b2bec3"); r(8, 1 + dy, 4, 3, "#636e72"); r(7, 0 + dy, 2, 1, "#b2bec3"); r(4, 4 + dy, 8, 1, "#636e72"); }
    if (o.chapeau === "plume") { r(3, 2 + dy, 10, 1, "#6c3483"); r(5, 0 + dy, 6, 2, "#8e44ad"); r(11, -1 + dy + 1, 1, 2, "#e74c3c"); r(12, 0 + dy, 1, 1, "#ff7675"); }
    if (o.chapeau === "capuche") { r(4, 1 + dy, 8, 3, o.haut); r(3, 3 + dy, 1, 6, o.haut); r(12, 3 + dy, 1, 6, Td); }
    if (o.chapeau === "paille") { r(2, 2 + dy, 12, 1, "#e1c16e"); r(5, 0 + dy, 6, 2, "#d4a845"); r(5, 1 + dy, 6, 1, "#c0392b"); }
    // accessoires tenus
    if (o.objet === "lance") { r(13, 2 + dy, 1, 20, "#8d6e63"); r(13, 0 + dy, 1, 2, "#dfe6e9"); }
    if (o.objet === "marteau") { r(13, 12 + dy, 1, 7, "#8d6e63"); r(12, 10 + dy, 3, 2, "#636e72"); }
    if (o.objet === "luth") { r(9, 13 + dy, 4, 3, "#a0522d"); r(12, 10 + dy, 1, 4, "#5d4037"); r(10, 14 + dy, 1, 1, NOIR); }
    if (o.objet === "livre") { r(2, 14 + dy, 4, 3, "#8e2b2b"); r(3, 14 + dy, 2, 3, "#f5f6fa"); }
    if (o.objet === "canne") { r(13, 12 + dy, 1, 10, "#6d4c41"); r(12, 12 + dy, 2, 1, "#6d4c41"); }
    if (o.objet === "panier") { r(1, 15 + dy, 4, 3, "#a1887f"); r(1, 14 + dy, 4, 1, "#6d4c41"); r(2, 14 + dy, 1, 1, "#e74c3c"); r(3, 14 + dy, 1, 1, "#8bc34a"); }
    if (o.objet === "canne_peche") { r(13, 4 + dy, 1, 14, "#8d6e63"); r(14, 4 + dy, 1, 1, "#dfe6e9"); r(14, 5 + dy, 1, 8, "#dfe6e9"); }
    if (o.objet === "pain") { r(2, 15 + dy, 4, 2, "#d4a845"); r(2, 15 + dy, 4, 1, "#e1c16e"); }
  }
  const PERSONNAGES = {
    villageois: { nom: "Villageois", o: { cheveux: "#5b3a1e", haut: "#4e7d32", bas: "#4a3b2c", ceinture: "#5d4037" } },
    villageoise: { nom: "Villageoise", o: { cheveux: "#a0522d", coiffure: "long", haut: "#a93226", robe: true, tablier: "#f5e6c8" } },
    forgeron: { nom: "Forgeron", o: { coiffure: "chauve", barbe: "#3e2723", haut: "#6d4c41", tablier: "#3e2723", bas: "#2d3436", objet: "marteau", peau: "#c68a63" } },
    boulangere: { nom: "Boulangère", o: { cheveux: "#d4a845", haut: "#e67e22", robe: true, tablier: "#ffffff", chapeau: "coiffe", objet: "pain" } },
    garde: { nom: "Garde", o: { cheveux: "#2d3436", haut: "#2c3e8f", bas: "#34495e", chapeau: "casque", ceinture: "#b2bec3", objet: "lance" } },
    enfant: { nom: "Enfant", o: { petit: true, cheveux: "#f1c40f", haut: "#e74c3c", bas: "#2c3e8f" } },
    vieille: { nom: "Vieille dame", o: { cheveux: "#dfe6e9", coiffure: "chignon", haut: "#6c3483", robe: true, chale: "#4a235a", objet: "canne", peau: "#e0b090" } },
    barde: { nom: "Barde", o: { cheveux: "#8e44ad", haut: "#16a085", bas: "#7f8c8d", chapeau: "plume", objet: "luth" } },
    archiviste: { nom: "Archiviste", o: { cheveux: "#7f8c8d", haut: "#5d4037", robe: true, lunettes: true, objet: "livre" } },
    herboriste: { nom: "Herboriste", o: { haut: "#27ae60", robe: true, chapeau: "capuche", objet: "panier", cheveux: "#784212" } },
    sage: { nom: "Sage", o: { cheveux: "#ecf0f1", barbe: "#ecf0f1", haut: "#f5f6fa", robe: true, ceinture: "#d4a845", objet: "canne" } },
    pecheur: { nom: "Pêcheur", o: { cheveux: "#784212", haut: "#2980b9", bas: "#7f8c8d", chapeau: "paille", objet: "canne_peche" } },
    chat: { nom: "Chat", animal: (r) => { r(4, 16, 8, 5, "#7f8c8d"); r(9, 12, 5, 5, "#7f8c8d"); r(9, 11, 1, 1, "#7f8c8d"); r(13, 11, 1, 1, "#7f8c8d");
      r(10, 14, 1, 1, "#f1c40f"); r(12, 14, 1, 1, "#f1c40f"); r(11, 15, 1, 1, "#ff8fa3"); r(2, 13, 2, 5, "#636e72"); r(5, 21, 1, 2, "#636e72"); r(10, 21, 1, 2, "#636e72"); r(5, 17, 4, 1, "#95a5a6"); } },
    chien: { nom: "Chien", animal: (r) => { r(3, 15, 9, 5, "#a0522d"); r(10, 11, 5, 5, "#a0522d"); r(14, 13, 1, 2, "#5d4037"); r(10, 10, 2, 3, "#5d4037");
      r(12, 12, 1, 1, NOIR); r(14, 13, 1, 1, NOIR); r(1, 13, 2, 3, "#a0522d"); r(4, 20, 1, 3, "#5d4037"); r(10, 20, 1, 3, "#5d4037"); r(5, 16, 4, 2, "#d7a26b"); } },
    poule: { nom: "Poule", animal: (r) => { r(5, 15, 7, 5, "#f5f6fa"); r(9, 11, 4, 5, "#f5f6fa"); r(10, 10, 2, 1, "#e74c3c"); r(13, 13, 1, 1, "#f39c12");
      r(11, 12, 1, 1, NOIR); r(3, 14, 2, 3, "#dfe6e9"); r(7, 20, 1, 3, "#f39c12"); r(10, 20, 1, 3, "#f39c12"); r(6, 16, 3, 2, "#dfe6e9"); } },
  };
  const cachePerso = {};
  function personnage(type) {
    const P = PERSONNAGES[type] || PERSONNAGES.villageois, cle = type;
    if (cachePerso[cle]) return cachePerso[cle];
    const cv = toile(16, 24), c = cv.getContext("2d"), r = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    if (P.animal) P.animal(r); else humain(r, P.o);
    return (cachePerso[cle] = contour(cv, NOIR));
  }

  /* ------------------------------------------------------------------ objets (16 × 24, posés en bas) */
  const OBJETS = {
    panneau: { nom: "Panneau", d: r => { r(7, 12, 2, 11, "#6d4c41"); r(1, 6, 14, 8, "#a1887f"); r(1, 6, 14, 1, "#bcaaa4"); r(3, 8, 10, 1, "#5d4037"); r(3, 10, 8, 1, "#5d4037"); r(3, 12, 9, 1, "#5d4037"); } },
    puits: { nom: "Puits", d: r => { r(1, 15, 14, 8, "#7f8c8d"); r(1, 15, 14, 1, "#b2bec3"); [3, 7, 11].forEach(x => r(x, 17, 3, 2, "#95a5a6")); r(3, 15, 10, 2, "#1a2a3a");
      r(2, 4, 1, 11, "#6d4c41"); r(13, 4, 1, 11, "#6d4c41"); r(1, 2, 14, 3, "#8e2b2b"); r(1, 2, 14, 1, "#a93226"); r(7, 5, 1, 6, "#bcaaa4"); r(6, 10, 3, 3, "#8d6e63"); } },
    fontaine: { nom: "Fontaine", d: r => { r(0, 17, 16, 6, "#95a5a6"); r(1, 17, 14, 2, "#3498db"); r(0, 17, 16, 1, "#bdc3c7"); r(6, 9, 4, 9, "#bdc3c7"); r(4, 8, 8, 2, "#95a5a6");
      r(7, 4, 2, 4, "#74b9ff"); r(5, 6, 1, 3, "#74b9ff"); r(10, 6, 1, 3, "#74b9ff"); r(7, 3, 2, 1, "#dff9fb"); } },
    cloche: { nom: "Cloche", d: r => { r(2, 4, 2, 19, "#5d4037"); r(12, 4, 2, 19, "#5d4037"); r(1, 2, 14, 3, "#6d4c41"); r(5, 6, 6, 6, "#d4a845"); r(4, 11, 8, 2, "#b7950b"); r(6, 6, 2, 3, "#f1c40f"); r(7, 13, 2, 1, "#5d4037"); r(7, 5, 2, 1, NOIR); } },
    boite: { nom: "Boîte aux lettres", d: r => { r(7, 13, 2, 10, "#6d4c41"); r(3, 6, 10, 7, "#c0392b"); r(3, 6, 10, 1, "#e74c3c"); r(4, 9, 8, 1, "#7b241c"); r(12, 4, 1, 5, "#5d4037"); r(13, 4, 2, 2, "#f1c40f"); } },
    statue: { nom: "Statue", d: r => { r(2, 19, 12, 4, "#7f8c8d"); r(3, 18, 10, 1, "#95a5a6"); r(5, 8, 6, 10, "#bdc3c7"); r(6, 3, 4, 5, "#bdc3c7"); r(9, 8, 2, 10, "#95a5a6");
      r(11, 1, 1, 12, "#95a5a6"); r(10, 0, 3, 1, "#bdc3c7"); r(4, 9, 1, 5, "#bdc3c7"); r(6, 5, 1, 1, "#7f8c8d"); r(8, 5, 1, 1, "#7f8c8d"); } },
    tonneau: { nom: "Tonneau", d: r => { r(3, 11, 10, 12, "#8d6e63"); r(2, 13, 12, 8, "#8d6e63"); r(9, 11, 4, 12, "#6d4c41"); r(2, 13, 12, 1, "#636e72"); r(2, 19, 12, 1, "#636e72"); r(3, 11, 10, 1, "#a1887f"); } },
    coffre: { nom: "Coffre", d: r => { r(1, 14, 14, 9, "#7a4a24"); r(1, 12, 14, 4, "#8d5a2b"); r(1, 12, 14, 1, "#b2bec3"); r(3, 12, 2, 11, "#b2bec3"); r(11, 12, 2, 11, "#b2bec3"); r(7, 15, 2, 3, "#f1c40f"); } },
    epouvantail: { nom: "Épouvantail", d: r => { r(7, 6, 2, 17, "#6d4c41"); r(2, 9, 12, 2, "#6d4c41"); r(4, 9, 8, 7, "#c0392b"); r(5, 2, 6, 6, "#e1c16e"); r(3, 1, 10, 2, "#5d4037"); r(5, 0, 6, 1, "#5d4037");
      r(6, 4, 1, 1, NOIR); r(9, 4, 1, 1, NOIR); r(6, 6, 4, 1, NOIR); r(1, 10, 2, 2, "#e1c16e"); r(13, 10, 2, 2, "#e1c16e"); } },
    feu: { nom: "Feu de camp", d: r => { r(2, 20, 12, 3, "#5d4037"); r(1, 21, 4, 2, "#7f8c8d"); r(11, 21, 4, 2, "#7f8c8d"); r(4, 13, 8, 7, "#e67e22"); r(5, 10, 6, 5, "#f39c12"); r(7, 7, 2, 5, "#f1c40f"); r(6, 15, 4, 4, "#ffe066"); } },
    etal: { nom: "Étal du marché", d: r => { r(1, 14, 14, 9, "#8d6e63"); r(1, 14, 14, 2, "#a1887f"); r(2, 12, 3, 2, "#e74c3c"); r(6, 12, 3, 2, "#f39c12"); r(10, 12, 3, 2, "#8bc34a");
      r(1, 3, 1, 11, "#6d4c41"); r(14, 3, 1, 11, "#6d4c41"); [0, 4, 8, 12].forEach((x, i) => r(x, 1, 4, 3, i % 2 ? "#f5f6fa" : "#c0392b")); } },
    pierre: { nom: "Pierre à runes", d: r => { r(3, 6, 10, 17, "#636e72"); r(4, 4, 8, 2, "#636e72"); r(9, 6, 4, 17, "#4b5354"); r(6, 9, 3, 1, "#74b9ff"); r(5, 12, 5, 1, "#74b9ff"); r(6, 15, 3, 1, "#74b9ff"); r(5, 18, 4, 1, "#74b9ff"); } },
  };
  const cacheObjet = {};
  function objet(type) {
    if (cacheObjet[type]) return cacheObjet[type];
    const O = OBJETS[type] || OBJETS.panneau, cv = toile(16, 24), c = cv.getContext("2d");
    O.d((x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); });
    return (cacheObjet[type] = contour(cv, NOIR));
  }
  /* Porte d'une maison (16 × 16), posée sur le mur. */
  function dessinPorte(ouverte) {
    const cv = toile(16, 16), c = cv.getContext("2d"), r = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    r(3, 2, 10, 14, "#3e2723"); r(4, 3, 8, 13, ouverte ? "#120c08" : "#8d5a2b");
    if (!ouverte) { r(4, 3, 8, 1, "#a1683a"); r(8, 3, 1, 13, "#6d4022"); r(10, 9, 1, 2, "#f1c40f"); }
    r(2, 15, 12, 1, "#5d4037");
    return cv;
  }

  /* ------------------------------------------------------------------ intérieurs (128 × 80) */
  const INTERIEURS = {
    chaumiere: { nom: "Chaumière", mur: "#6b4f35", sol: "#7a5a3a" },
    forge: { nom: "Forge", mur: "#3d3540", sol: "#4a4040" },
    bibliotheque: { nom: "Bibliothèque", mur: "#4a3324", sol: "#5d3f2a" },
    taverne: { nom: "Taverne", mur: "#5a3a24", sol: "#6b4a2e" },
    chapelle: { nom: "Chapelle", mur: "#5c5a66", sol: "#6e6a74" },
    boulangerie: { nom: "Boulangerie", mur: "#8a6a4a", sol: "#7a5a3a" },
    herboristerie: { nom: "Herboristerie", mur: "#4a5a3a", sol: "#5d4a32" },
  };
  function interieur(style, occupant, t) {
    const I = INTERIEURS[style] || INTERIEURS.chaumiere, cv = toile(128, 80), c = cv.getContext("2d");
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
      const sp = (OBJETS[occupant] ? objet : personnage)(occupant);
      c.imageSmoothingEnabled = false; c.drawImage(sp, 56, 26 + ((t || 0) % 1.6 < 0.8 ? 0 : 1), 16 * 1.25 | 0, 24 * 1.25 | 0);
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
