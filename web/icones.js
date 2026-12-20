/* Icônes en pixel art (10 × 10) qui remplacent les émojis dans l'interface du jeu : même rendu sur tous les postes,
   quelles que soient les polices installées. Icones.remplacer(racine) convertit les émojis connus d'un bloc de texte ;
   un observateur le fait pour tout ce qui apparaît dans la page. Icones.image(nom) donne un canvas (pour les dessins). */
const Icones = (() => {
  const P = { k: "#0b0709", w: "#f4ecd8", s: "#b9bcc8", S: "#7d8090", y: "#f2c14e", Y: "#b07a1e", o: "#e0782a", r: "#c83a2a", R: "#7a1a14",
    b: "#4f8fe0", B: "#284a8a", c: "#8fe0f0", g: "#5fae6a", G: "#2f6a3a", n: "#8a5a32", N: "#4e3018", p: "#a77ae0", P: "#5a3a8a",
    l: "#e6dac0", L: "#b8a27a", d: "#3a3442", e: "#6a6274" };
  const G = {
    epee: ["........kk", ".......kwk", "......kwsk", ".....kwsk.", "....kwsk..", ".k.kwsk...", "kyk.sk....", ".kyyk.....", "..nkyk....", ".nk..k...."],
    cadenas: ["...kkkk...", "..kSkkSk..", "..kS..Sk..", "..kS..Sk..", ".kkkkkkkk.", ".kyyyyyyk.", ".kyYkkYyk.", ".kyyYkyyk.", ".kYYYYYYk.", ".kkkkkkkk."],
    coche: [".........k", "........kg", ".......kgk", "k.....kgk.", "gk...kgk..", "kgk.kgk...", ".kgkgk....", "..kgk.....", "...k......", ".........."],
    croix: ["kk......kk", "krk....krk", ".krk..krk.", "..krkkrk..", "...krrk...", "...krrk...", "..krkkrk..", ".krk..krk.", "krk....krk", "kk......kk"],
    parchemin: [".kkkkkkkk.", "kLlllllLLk", ".klLLLLlk.", ".kllllllk.", ".klLLLLlk.", ".kllllllk.", ".klLLLllk.", ".kllllllk.", "kLlllllLLk", ".kkkkkkkk."],
    potion: ["...kkkk...", "...kLLk...", "....kk....", "...kwck...", "..kccwck..", ".kcrrrrck.", ".krrwrrrk.", ".krrrrrRk.", "..kRRRRk..", "...kkkk..."],
    livre: ["kkkkkkkkk.", "kRrrrrrRk.", "kRrykyrRk.", "kRrrrrrRk.", "kRryyyrRk.", "kRrrrrrRk.", "kRrrrrrRk.", "kRkkkkkkkk", "kRllllllLk", "kkkkkkkkkk"],
    son: ["......k...", ".....kk.k.", "....kwk..k", "kkkkwwk.k.", "kwwwwwk..k", "kwwwwwk..k", "kkkkwwk.k.", "....kwk..k", ".....kk.k.", "......k..."],
    muet: ["......k...", ".....kk...", "....kwk...", "kkkkwwkr.r", "kwwwwwk.r.", "kwwwwwkr.r", "kkkkwwk...", "....kwk...", ".....kk...", "......k..."],
    etincelle: ["....k.....", "....y.....", "...kyk..k.", ".kkywykkyk", "..kyyyk.k.", "...kyk....", "....y..k..", "....k.kyk.", ".......k..", ".........."],
    bulle: [".kkkkkkkk.", "kwwwwwwwwk", "kwkkwkkwwk", "kwwwwwwwwk", "kwkkkwkkwk", "kwwwwwwwwk", ".kkwkkkkk.", "..kwk.....", "..kk......", ".........."],
    cadeau: ["..kk.kk...", ".kyykyyk..", "..kkykk...", "kkkkykkkkk", "krrrryrrrk", "kkkkykkkkk", ".krrryrrk.", ".krrryrrk.", ".kRRRyRRk.", ".kkkkkkkk."],
    piece: ["..kkkkkk..", ".kyyyyyyk.", "kyywwyyyYk", "kyywyyyyYk", "kyyyYYyyYk", "kyyyYYyyYk", "kyyyyyyyYk", "kyyyyyyYYk", ".kYYYYYYk.", "..kkkkkk.."],
    porte: ["..kkkkkk..", ".knnnnnnk.", "knNnnnNnnk", "knNnnnNnnk", "knNnnnNnnk", "knNnnnyynk", "knNnnnNnnk", "knNnnnNnnk", "knNnnnNnnk", "kkkkkkkkkk"],
    couronne: [".........." , "k...k...k.", "kyk.ky.kyk", "kyykyyykyk", "kyyyryyyyk", "kyyyyyyyyk", "kYYYYYYYYk", "kkkkkkkkkk", "..........", ".........."],
    maison: ["....kk....", "...krrk...", "..krrrrk..", ".krrrrrrk.", "krrrrrrrrk", ".klllllk..", ".klkklnnk.", ".klkklnnk.", ".klllllnk.", ".kkkkkkkk."],
    voix: ["..kkkk....", ".kllllk...", "kllllllk..", "kllkllLk.y", "kllllllk..", ".klllllky.", "..kllllk..", "..kllLk..y", "..kLLk....", "..kkkk...."],
    palette: ["..kkkkkk..", ".klllllLk.", "klrlllbllk", "klllyllllk", "klglllkkLk", "klllllk..k", "klpllllkk.", ".klllllLk.", "..kkkkkk..", ".........."],
    trophee: ["kkkkkkkkkk", "kyyyyyyyYk", ".kyywyyYk.", "kkyywyyYkk", "..kyyyyk..", "...kyYk...", "....kk....", "...kyYk...", "..kYYYYk..", "..kkkkkk.."],
    bouclier: ["kkkkkkkkkk", "kbbbysbbBk", "kbbbysbbBk", "kyyyyyyyyk", "kbbbysbbBk", ".kbbysbBk.", ".kbbysbBk.", "..kbysBk..", "...kyyk...", "....kk...."],
    etoile: ["....kk....", "....yy....", "...kyyk...", "kkkkyykkkk", "kyywyyyyYk", ".kyyyyyYk.", "..kyyyYk..", ".kyyYkyYk.", ".kyYk.kYk.", ".kk....kk."],
    cle: ["..........", ".kkk......", "kyyyk.....", "kykyk.....", "kyyykkkkkk", ".kkkyyyyyk", "....kkykyk", "......k.k.", "..........", ".........."],
    carte: ["kkkkkkkkkk", "klLlllLllk", "klrlLlllLk", "kLllklLlrk", "kllkLklllk", "klLllkLlLk", "klllgglllk", "kLlggglLlk", "kllllllLlk", "kkkkkkkkkk"],
    boule: ["..kkkkkk..", ".kpPppppk.", "kpwppppPPk", "kpwpppppPk", "kppppppPPk", ".kpppPPPk.", "..kkkkkk..", ".knnnnnnk.", "kNNNNNNNNk", "kkkkkkkkkk"],
    exclam: ["...kkkk...", "...kyyk...", "...kyyk...", "...kyyk...", "...kyyk...", "...kyYk...", "....kk....", "...kkkk...", "...kyYk...", "...kkkk..."],
    loupe: ["..kkkk....", ".kccwck...", "kcwcccck..", "kcccccck..", "kcccccck..", ".kcccck...", "..kkkkkk..", "......knk.", ".......knk", "........kk"],
    question: ["..kkkkk...", ".kwwwwwk..", ".kwkkkwk..", "..k..kwk..", "....kwwk..", "...kwwk...", "...kwk....", "...kkk....", "...kwk....", "...kkk...."],
    plein: ["kkkk..kkkk", "kwwk..kwwk", "kwk....kwk", "kk......kk", "..........", "..........", "kk......kk", "kwk....kwk", "kwwk..kwwk", "kkkk..kkkk"],
    dragon: ["k.......k.", "rk.....kr.", "krk.kkkrr.", ".krkrrrrk.", "..krrwkrk.", "..krrrrrrk", ".krrRrkkk.", "krrRRrk...", "kRrkkRrk..", ".kk..kk..."],
    menu: ["..........", "kkkkkkkkkk", "kwwwwwwwwk", "kkkkkkkkkk", "kwwwwwwwwk", "kkkkkkkkkk", "kwwwwwwwwk", "kkkkkkkkkk", "..........", ".........."],
    effacer: ["...kkkkkkk", "..kwwwwwwk", ".kwwkwkwwk", "kwwwwkwwwk", ".kwwkwkwwk", "..kwwwwwwk", "...kkkkkkk", "..........", "..........", ".........."],
    epees: ["k........k", "kwk....kwk", ".ksk..ksk.", "..kskksk..", "...kssk...", "...kssk...", "..kykkyk..", ".kyk..kyk.", "knk....knk", "kk......kk"],
  };
  const EMOJIS = { "⚔": "epees", "🗡": "epee", "🔒": "cadenas", "✔": "coche", "✓": "coche", "✘": "croix", "✕": "croix", "📜": "parchemin", "🧪": "potion", "📖": "livre",
    "🔊": "son", "🔇": "muet", "✨": "etincelle", "💬": "bulle", "🎁": "cadeau", "🪙": "piece", "🚪": "porte", "👑": "couronne", "⌂": "maison", "🏠": "maison",
    "🗣": "voix", "🎨": "palette", "🏆": "trophee", "🛡": "bouclier", "⭐": "etoile", "✦": "etincelle", "🔑": "cle", "🗺": "carte", "🔮": "boule", "❗": "exclam",
    "🔎": "loupe", "❓": "question", "❔": "question", "⛶": "plein", "🐉": "dragon", "☰": "menu", "⌫": "effacer" };
  const cache = {}, urls = {};
  function image(nom) {
    if (cache[nom]) return cache[nom];
    const g = G[nom]; if (!g) return null;
    const cv = document.createElement("canvas"); cv.width = 10; cv.height = 10; const c = cv.getContext("2d");
    g.forEach((ligne, y) => [...ligne].forEach((ch, x) => { if (P[ch]) { c.fillStyle = P[ch]; c.fillRect(x, y, 1, 1); } }));
    return (cache[nom] = cv);
  }
  function url(nom) { return urls[nom] || (urls[nom] = image(nom).toDataURL()); }
  function element(nom, titre) {
    const i = document.createElement("img"); i.className = "ico"; i.src = url(nom); i.alt = titre || ""; i.draggable = false; return i;
  }
  const MOTIF = new RegExp("(" + Object.keys(EMOJIS).map(e => e.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")\\uFE0F?", "u");
  const IGNORES = new Set(["SCRIPT", "STYLE", "TEXTAREA", "INPUT", "OPTION", "TITLE", "CANVAS"]);
  function convertir(t) {
    let n = t;
    for (let m; n && (m = MOTIF.exec(n.nodeValue));) {
      const apres = n.splitText(m.index); const reste = apres.splitText(m[0].length);
      apres.replaceWith(element(EMOJIS[m[1]], m[1])); n = reste;
    }
  }
  function remplacer(racine) {
    if (!racine) return;
    if (racine.nodeType === 3) { if (racine.parentNode && !IGNORES.has(racine.parentNode.nodeName)) convertir(racine); return; }
    if (racine.nodeType !== 1 || IGNORES.has(racine.nodeName)) return;
    const w = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT, { acceptNode: n => IGNORES.has(n.parentNode.nodeName) || !MOTIF.test(n.nodeValue) ? 2 : 1 });
    const liste = []; for (let n; (n = w.nextNode());) liste.push(n);
    liste.forEach(convertir);
  }
  function observer(racine) {
    remplacer(racine);
    new MutationObserver(ms => ms.forEach(m => {
      if (m.type === "characterData") remplacer(m.target); else m.addedNodes.forEach(remplacer);
    })).observe(racine, { childList: true, subtree: true, characterData: true });
  }
  // texte sans émoji (titres de fenêtre, infobulles)
  const sansEmoji = s => s.replace(new RegExp(MOTIF.source, "gu"), "").trim();
  return { image, url, element, remplacer, observer, sansEmoji, noms: Object.keys(G) };
})();
