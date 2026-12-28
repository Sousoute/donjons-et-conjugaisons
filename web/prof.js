/* Donjons et Conjugaisons — espace enseignant */
"use strict";
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const el = (tag, attrs = {}, ...enfants) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") e.className = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "html") e.innerHTML = v;
    else if (v !== false && v != null) e.setAttribute(k, v === true ? "" : v);
  }
  for (const c of enfants.flat()) if (c != null) e.append(c.nodeType ? c : document.createTextNode(c));
  return e;
};

let JETON = sessionStorage.getItem("grimoire-prof");
let D = null;
let onglet = "classe";
let carteFiltre = null;   // carte affichée dans Suivi et Contenu
const nomCarte = c => (c.point ? "Point " + c.point + " — " + c.lecon : c.nom);
function selecteurCarte(surChange) {
  if (!carteFiltre) { const o = D.cartes.find(c => c.point && c.ouverte); carteFiltre = o ? o.id : "p01"; }
  const s = el("select", {}, D.cartes.map(c => el("option", { value: c.id, selected: c.id === carteFiltre },
    nomCarte(c) + (c.id === "village" || c.ouverte ? "" : " (scellée)"))));
  s.onchange = () => { carteFiltre = s.value; surChange(); };
  return el("label", { class: "choix-carte" }, "Carte : ", s);
}

async function api(chemin, corps) {
  const opts = { method: corps === undefined ? "GET" : "POST", headers: { "Content-Type": "application/json", "X-Jeton": JETON || "" } };
  if (corps !== undefined) opts.body = JSON.stringify(corps);
  const rep = await fetch(chemin, opts);
  const data = await rep.json().catch(() => ({}));
  if (rep.status === 401 && chemin !== "/api/prof/connexion" && chemin !== "/api/prof/reinitialiser") { sessionStorage.removeItem("grimoire-prof"); location.reload(); }
  if (!rep.ok) throw new Error(data.erreur || "Erreur " + rep.status);
  return data;
}

async function connexion() {
  try {
    const r = await api("/api/prof/connexion", { mot_de_passe: $("#mdp").value });
    JETON = r.jeton; sessionStorage.setItem("grimoire-prof", JETON); ouvrir();
  } catch (e) { $("#erreur-connexion").textContent = e.message; }
}
$("#btn-connexion").addEventListener("click", connexion);
$("#mdp").addEventListener("keydown", e => { if (e.key === "Enter") connexion(); });

async function montrerOubli() {
  $("#oubli").classList.remove("cache");
  try {
    const r = await api("/api/prof/local");
    $("#oubli-local").classList.toggle("cache", !r.local);
    $("#oubli-distant").classList.toggle("cache", r.local);
    $("#oubli-adresse").textContent = "http://localhost:" + r.port + "/prof?oubli";
    if (r.local) $("#mdp-nouveau").focus();
  } catch (e) { $("#oubli-distant").classList.remove("cache"); }
}
async function reinitialiser() {
  const a = $("#mdp-nouveau").value, b = $("#mdp-confirm").value;
  if (a.length < 6) { $("#erreur-reinit").textContent = "6 caractères minimum."; return; }
  if (a !== b) { $("#erreur-reinit").textContent = "Les deux mots de passe ne correspondent pas."; return; }
  try {
    const r = await api("/api/prof/reinitialiser", { mot_de_passe: a });
    JETON = r.jeton; sessionStorage.setItem("grimoire-prof", JETON);
    history.replaceState(null, "", "/prof");
    ouvrir();
  } catch (e) { $("#erreur-reinit").textContent = e.message; }
}
$("#lien-oubli").addEventListener("click", e => { e.preventDefault(); montrerOubli(); });
$("#btn-reinit").addEventListener("click", reinitialiser);
$("#mdp-confirm").addEventListener("keydown", e => { if (e.key === "Enter") reinitialiser(); });
if (!JETON && location.search.includes("oubli")) montrerOubli();

async function ouvrir() {
  $("#connexion").classList.add("cache"); $("#tableau").classList.remove("cache");
  await recharger();
}
async function recharger() { D = await api("/api/prof/etat"); const v = document.getElementById("version-prof"); if (v) v.textContent = "version " + D.version; majBadges(); rendre(); }
// pastilles sur les onglets : questions signalées à traiter, copie de sauvegarde en retard
function majBadges() {
  const mettre = (o, txt, titre) => { const b = $("[data-onglet=" + o + "]"); let p = b.querySelector(".pastille"); if (!txt) { if (p) p.remove(); return; }
    if (!p) { p = el("span", { class: "pastille" }); b.append(p); } p.textContent = txt; p.title = titre; };
  mettre("erreurs", D.nb_signalements || "", "Questions signalées par les élèves");
  mettre("sauvegardes", D.alerte_sauvegarde ? "!" : "", "Aucune copie récente hors de ce PC");
}

$$("[data-onglet]").forEach(b => b.addEventListener("click", async () => {
  if (onglet === "contenu" && b.dataset.onglet !== "contenu" && typeof quitterZone === "function" && !(await quitterZone())) return;
  if (b.dataset.onglet !== "contenu") zoneEditee = null;
  Son.jouer("clic");
  onglet = b.dataset.onglet;
  $$("[data-onglet]").forEach(x => x.classList.toggle("actif", x === b));
  recharger();
}));

function rendre() {
  const v = $("#vue"); v.innerHTML = "";
  arreterEnregistrement();
  ({ classe: vueClasse, seance: vueSeance, sauvegardes: vueSauvegardes, cartes: vueCartes, suivi: vueSuivi, erreurs: vueErreurs, contenu: vueContenu, village: vueVillage, voix: vueVoix, reglages: vueReglages })[onglet](v);
}

const pct = (x, inverse) => {
  if (x == null) return el("span", {}, "—");
  const bon = inverse ? x <= 20 : x >= 80, moyen = inverse ? x <= 40 : x >= 60;
  return el("span", { class: bon ? "ok" : moyen ? "moyen" : "ko" }, x + " %");
};
const estBoss = z => z.type === "boss" || z.type === "boss_lecon";

/* ---------------------------------------------------------------- VOIX (lecture à voix haute des consignes) */
let micro = null, enregistreur = null;      // flux du micro (demandé une fois), enregistrement en cours
const DUREE_MAX_VOIX = 90;                  // secondes
function microDisponible() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder); }
async function obtenirMicro() {
  if (micro && micro.getAudioTracks().some(t => t.readyState === "live")) return micro;
  micro = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  return micro;
}
function arreterEnregistrement() { if (enregistreur && enregistreur.state === "recording") enregistreur.stop(); }

async function vueVoix(v) {
  arreterEnregistrement();
  const haut = el("div", { class: "panneau" },
    el("h3", {}, "🎙 Lecture à voix haute"),
    el("p", { class: "aide" }, "Enregistrez votre voix pour les questions, les mémos et les dialogues du village. Les élèves voient alors un bouton 🔊 (ou appuient sur L), " +
      "et peuvent activer la lecture automatique dans le menu Pause. Un enregistrement suit le texte : si vous modifiez une question, réenregistrez-la."),
    microDisponible() ? el("p", { class: "aide-mini" }, "Astuce : cliquez « ● Enregistrer », lisez, puis « ■ Arrêter » (ou Entrée). Le bouton de la ligne suivante est alors sélectionné : Entrée relance l'enregistrement. Limite : " + DUREE_MAX_VOIX + " s.")
      : el("p", { class: "erreur" }, "Le micro n'est utilisable que sur le poste qui héberge la partie (espace enseignant ouvert depuis l'application). Ici, importez des fichiers audio (📂)."),
    selecteurCarte(() => rendre()));
  const corps = el("div", {}, el("p", {}, "Chargement…"));
  v.append(haut, corps);
  let r;
  try { r = await api("/api/prof/voix/liste", { carte: carteFiltre }); } catch (e) { corps.innerHTML = ""; corps.append(el("p", { class: "erreur" }, e.message)); return; }
  corps.innerHTML = "";
  const tous = r.rubriques.flatMap(x => x.textes), faits = tous.filter(t => t.voix).length;
  const bilan = el("p", {}, el("b", {}, faits + " / " + tous.length), " textes enregistrés sur cette carte.");
  if (r.orphelines) bilan.append(" · " + r.orphelines + " enregistrement(s) ne correspondent plus à aucun texte (question modifiée ou supprimée). ",
    el("button", { class: "btn petit", onclick: async () => { const x = await api("/api/prof/voix/nettoyer", {}); Dialogue.alerte(x.supprimees + " enregistrement(s) supprimé(s)."); rendre(); } }, "Les supprimer"));
  corps.append(el("div", { class: "panneau" }, bilan));
  const boutonsRec = [];
  r.rubriques.forEach((rub, ir) => {
    const n = rub.textes.filter(t => t.voix).length;
    const det = el("details", { class: "panneau rubrique-voix", open: ir === 0 || undefined },
      el("summary", {}, rub.titre + "  ", el("small", { class: n === rub.textes.length ? "ok" : "aide-mini" }, n + " / " + rub.textes.length)));
    rub.textes.forEach(t => det.append(ligneVoix(t, boutonsRec)));
    corps.append(det);
  });
}

function ligneVoix(t, boutonsRec) {
  const etat = el("span", { class: "etat-voix" });
  const ecouter = el("button", { class: "btn petit", title: "Écouter", onclick: () => Son.voix("/medias/voix-" + t.cle + "?v=" + t.voix.v) }, "▶");
  const effacer = el("button", { class: "btn petit danger", title: "Supprimer l'enregistrement", onclick: async () => {
    if (!(await Dialogue.confirmer("Supprimer cet enregistrement ?"))) return;
    await api("/api/prof/voix/supprimer", { cle: t.cle }); t.voix = null; maj();
  } }, "🗑");
  const envoyer = async (blob) => {
    etat.textContent = "envoi…";
    try { const x = await api("/api/prof/voix/enregistrer", { texte: t.texte, donnees: await lireBase64(blob) }); t.voix = x.voix; maj(); }
    catch (e) { etat.textContent = "⚠ " + e.message; }
  };
  const fichier = el("input", { type: "file", accept: "audio/*,.mp3,.ogg,.webm,.wav", class: "cache" });
  fichier.onchange = () => { if (fichier.files[0]) envoyer(fichier.files[0]); };
  const importer = el("button", { class: "btn petit", title: "Importer un fichier audio (MP3, OGG, WEBM, WAV)", onclick: () => fichier.click() }, "📂");
  const rec = el("button", { class: "btn petit principal" }, "● Enregistrer");
  boutonsRec.push(rec);
  rec.disabled = !microDisponible();
  rec.onclick = async () => {
    if (enregistreur && enregistreur.state === "recording") {
      if (enregistreur._bouton === rec) arreterEnregistrement();
      return;
    }
    let flux;
    try { flux = await obtenirMicro(); }
    catch (e) {
      Dialogue.alerte(e.name === "NotFoundError" ? "Aucun micro détecté. Branchez un micro ou un casque-micro, puis réessayez."
        : e.name === "NotAllowedError" ? "Le micro a été refusé. Ouvrez l'espace enseignant depuis l'application, sur le poste qui héberge."
        : e.name === "NotReadableError" ? "Le micro est déjà utilisé par un autre logiciel. Fermez-le, puis réessayez."
        : "Micro inaccessible : " + e.message);
      return;
    }
    Son.arreterVoix();
    const type = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/webm"].find(m => MediaRecorder.isTypeSupported(m));
    const mr = new MediaRecorder(flux, type ? { mimeType: type } : undefined), morceaux = [];
    enregistreur = mr; mr._bouton = rec;
    const t0 = Date.now(), minuterie = setInterval(() => {
      const s = Math.floor((Date.now() - t0) / 1000);
      rec.textContent = "■ Arrêter (" + s + " s)";
      if (s >= DUREE_MAX_VOIX) arreterEnregistrement();
    }, 250);
    mr.ondataavailable = e => { if (e.data.size) morceaux.push(e.data); };
    mr.onstop = async () => {
      clearInterval(minuterie); enregistreur = null; rec.classList.remove("rec");
      rec.textContent = "● Enregistrer";
      if (Date.now() - t0 < 400) { etat.textContent = "trop court"; return; }
      await envoyer(new Blob(morceaux, { type: mr.mimeType || "audio/webm" }));
      const i = boutonsRec.indexOf(rec), suivant = boutonsRec[i + 1];
      if (suivant) { suivant.focus(); suivant.scrollIntoView({ block: "nearest" }); }
    };
    rec.classList.add("rec"); rec.textContent = "■ Arrêter (0 s)";
    mr.start();
  };
  const ligne = el("div", { class: "ligne-voix" }, el("div", { class: "texte-voix" }, t.texte), el("div", { class: "actions-voix" }, etat, rec, ecouter, importer, effacer, fichier));
  const maj = () => {
    ligne.classList.toggle("faite", !!t.voix);
    etat.textContent = t.voix ? "✔ enregistré" : "";
    ecouter.disabled = effacer.disabled = !t.voix;
    const det = ligne.closest("details"), cpt = det && det.querySelector("summary small");
    if (cpt) {
      const lignes = det.querySelectorAll(".ligne-voix"), faites = det.querySelectorAll(".ligne-voix.faite").length;
      cpt.textContent = faites + " / " + lignes.length; cpt.className = faites === lignes.length ? "ok" : "aide-mini";
    }
  };
  maj();
  return ligne;
}

/* ---------------------------------------------------------------- VILLAGE (zone d'entraînement : personnages, maisons, objets) */
let villageEdite = null;     // brouillon de l'interaction en cours d'édition
const TYPES_VIL = { pnj: "🧑 Personnage (on lui parle)", maison: "🏠 Maison (on y entre)", objet: "🔎 Objet (on l'examine)" };
const ESPACE_VIL = 12;       // pixels par tuile sur le plan
function nouvelleInteraction(place) {
  const t = place && place.startsWith("M") ? "maison" : "pnj";
  return { id: null, type: t, nom: "", place: place || "", apparence: t === "maison" ? "villageois" : "villageois", interieur: "chaumiere",
    texte: "", son: t === "maison" ? "porte" : "", question: null, or: 0, perte: 0 };
}
function placesLibres(type, garder) {
  const occupe = new Set(D.village.filter(it => it.id !== garder).map(it => it.place));
  return (type === "maison" ? Village.MAISONS : Village.EXTERIEURS).filter(p => !occupe.has(p.id));
}
function vignette(sprite, hauteur) {
  const cv = el("canvas", { width: Math.round(hauteur * 0.8), height: hauteur, class: "vignette-vil" });
  const c = cv.getContext("2d"); c.imageSmoothingQuality = "high"; c.drawImage(sprite, 0, 0, cv.width, cv.height);
  return cv;
}
const spriteDe = it => it.type === "objet" ? Village.objet(it.apparence) : Village.personnage(it.apparence);

function planVillage(surChoix) {
  const W = 48, H = 34, k = ESPACE_VIL, cv = el("canvas", { width: W * k, height: H * k, class: "plan-village", title: "Cliquez sur un emplacement" });
  const c = cv.getContext("2d"); c.imageSmoothingEnabled = false;
  const r = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x * k, y * k, w * k, h * k); };
  r(0, 0, W, H, "#1e3a1e"); r(0, 0, W, 3, "#0f220f"); r(0, H - 3, W, 3, "#0f220f"); r(0, 0, 3, H, "#0f220f"); r(W - 3, 0, 3, H, "#0f220f");
  const chemin = "#6b5536";
  r(4, 9, 40, 2, chemin); r(4, 26, 40, 2, chemin); r(3, 16, 17, 2, chemin); r(23, 9, 2, 4, chemin); r(28, 16, 20, 2, chemin); r(23, 21, 2, 13, chemin);
  r(20, 13, 8, 8, "#55525e");
  c.fillStyle = "#e8dcc0"; c.font = "bold 11px sans-serif"; c.textAlign = "center"; c.fillText("Place", 24 * k, 17 * k + 4);
  c.fillText("➜ Forêt", 44 * k, 15.6 * k); c.fillText("Lac ↓", 26.6 * k, 32.6 * k);
  const choisi = villageEdite && villageEdite.place;
  const parPlace = {}; D.village.forEach(it => parPlace[it.place] = it);
  Village.MAISONS.forEach(m => {
    const it = parPlace[m.id];
    r(m.x, m.y, 5, 2, it ? "#a33a2a" : "#5a2e28"); r(m.x, m.y + 2, 5, 1, it ? "#d8c49a" : "#7a6a52"); r(m.x + 2, m.y + 2, 1, 1, "#3a2414");
    c.fillStyle = "#fff"; c.font = "bold 10px sans-serif"; c.fillText(m.id, (m.x + 2.5) * k, (m.y + 1.3) * k);
    if (choisi === m.id) { c.strokeStyle = "#ffd75e"; c.lineWidth = 3; c.strokeRect(m.x * k - 3, m.y * k - 3, 5 * k + 6, 3 * k + 6); }
  });
  Village.EXTERIEURS.forEach(p => {
    const it = parPlace[p.id];
    if (it) { c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high"; c.drawImage(spriteDe(it), (p.x - 0.9) * k, (p.y - 2.1) * k, 2.8 * k, 3.5 * k); }
    else { c.strokeStyle = "#ffffff66"; c.setLineDash([3, 3]); c.strokeRect(p.x * k + 1, p.y * k + 1, k - 2, k - 2); c.setLineDash([]); }
    c.fillStyle = it ? "#ffd75e" : "#ffffff88"; c.font = "9px sans-serif"; c.fillText(p.id, (p.x + 0.5) * k, (p.y + 2) * k);
    if (choisi === p.id) { c.strokeStyle = "#ffd75e"; c.lineWidth = 3; c.strokeRect((p.x - 0.6) * k, (p.y - 1.2) * k, 2.2 * k, 3.5 * k); }
  });
  cv.addEventListener("click", ev => {
    const b = cv.getBoundingClientRect(), x = (ev.clientX - b.left) / b.width * W, y = (ev.clientY - b.top) / b.height * H;
    const m = Village.MAISONS.find(m => x >= m.x && x < m.x + 5 && y >= m.y && y < m.y + 3);
    const p = m || Village.EXTERIEURS.find(p => Math.abs(x - p.x - 0.5) < 1.2 && y > p.y - 1.2 && y < p.y + 2.2);
    if (p) surChoix(p.id, parPlace[p.id]);
  });
  return cv;
}

function vueVillage(v) {
  const box = el("div", { class: "village-grille" });
  const gauche = el("div", { class: "panneau" }), droite = el("div", { class: "panneau" });
  const choisir = async (place, it) => {
    if (villageEdite && villageEdite._modifie && !(await Dialogue.confirmer("Abandonner les modifications en cours ?"))) return;
    villageEdite = it ? JSON.parse(JSON.stringify(it)) : nouvelleInteraction(place);
    if (!it) villageEdite.place = place;
    if (!it && place.startsWith("E")) villageEdite.apparence = "villageois";
    rendre();
  };
  gauche.append(el("h3", {}, "🏘 Le village de l'Encrier"),
    el("p", { class: "aide" }, "Zone d'entraînement : les élèves y apprennent à se déplacer, parler (E), entrer dans les maisons et lire des consignes, sans risque. " +
      "L'or se règle interaction par interaction : gagné une seule fois après une bonne réponse, perdu à chaque erreur. Cliquez sur un emplacement : M1 à M8 = maisons, E1 à E16 = dehors."),
    planVillage(choisir));
  const liste = el("div", { class: "liste-vil" });
  D.village.slice().sort((a, b) => a.place.localeCompare(b.place, "fr", { numeric: true })).forEach(it => {
    liste.append(el("button", { class: "btn petit" + (villageEdite && villageEdite.id === it.id ? " actif" : ""), onclick: () => choisir(it.place, it) },
      vignette(spriteDe(it), 40), " " + it.place + " · " + it.nom + (it.question ? " ❓" : "") + (it.son ? " 🔊" : "") +
      (it.or ? " +" + it.or + "🪙" : "") + (it.perte ? " −" + it.perte + "🪙" : "")));
  });
  gauche.append(el("h4", {}, D.village.length + " interaction(s)"), liste,
    el("div", { class: "actions-bas" },
      el("button", { class: "btn", onclick: () => { const l = placesLibres("pnj"); if (!l.length) return Dialogue.alerte("Plus d'emplacement libre dehors."); choisir(l[0].id, null); } }, "＋ Personnage / objet"),
      el("button", { class: "btn", onclick: () => { const l = placesLibres("maison"); if (!l.length) return Dialogue.alerte("Les 8 maisons sont occupées."); choisir(l[0].id, null); } }, "＋ Maison"),
      el("button", { class: "btn petit", onclick: async () => {
        if (!(await Dialogue.confirmer("Remettre le village d'origine ? Toutes vos interactions du village seront remplacées (les progrès des élèves sur les interactions d'origine sont conservés)."))) return;
        try { const r = await api("/api/prof/village/defaut", {}); D.village = r.village; villageEdite = null; rendre(); } catch (e) { Dialogue.alerte(e.message); }
      } }, "↺ Restaurer le village d'origine")));
  droite.append(villageEdite ? formulaireVillage() : el("div", { class: "aide" },
    el("h3", {}, "Modifier, ajouter, supprimer"),
    el("p", {}, "• Cliquez sur un personnage, un objet ou une maison du plan (ou dans la liste) pour le modifier."),
    el("p", {}, "• Cliquez sur un emplacement vide (pointillés, ou maison sombre) pour y créer une interaction."),
    el("p", {}, "• Testez le résultat avec « 🎮 Jouer en professeur » : les changements apparaissent dès que vous revenez dans le jeu.")));
  box.append(gauche, droite); v.append(box);
}

function formulaireVillage() {
  const it = villageEdite, f = el("div", { class: "form-vil" });
  const modif = () => { it._modifie = true; };
  const ligne = (lib, champ, aide) => el("label", { class: "champ-vil" }, el("span", {}, lib), champ, aide ? el("small", { class: "aide-mini" }, aide) : null);
  f.append(el("h3", {}, it.id ? "✏️ " + (it.nom || "Interaction") : "＋ Nouvelle interaction"));
  // type
  const type = el("select", {}, Object.entries(TYPES_VIL).map(([k, t]) => el("option", { value: k, selected: k === it.type }, t)));
  type.onchange = () => {
    const ancien = it.type; it.type = type.value; modif();
    if ((ancien === "maison") !== (it.type === "maison")) { const l = placesLibres(it.type, it.id); it.place = l.length ? l[0].id : ""; }
    if (it.type === "objet" && !Village.OBJETS[it.apparence]) it.apparence = "panneau";
    if (it.type !== "objet" && !Village.PERSONNAGES[it.apparence]) it.apparence = "villageois";
    rendre();
  };
  const nom = el("input", { value: it.nom, maxlength: 50, placeholder: "ex. : La forge, Garde Aubin, Le vieux puits" });
  nom.oninput = () => { it.nom = nom.value; modif(); };
  const places = placesLibres(it.type, it.id);
  const place = el("select", {}, places.map(p => el("option", { value: p.id, selected: p.id === it.place }, p.id + " — " + p.nom)));
  if (!places.length) place.append(el("option", { value: "" }, "aucun emplacement libre"));
  if (!places.some(p => p.id === it.place)) it.place = places.length ? places[0].id : "";
  place.onchange = () => { it.place = place.value; modif(); rendre(); };
  f.append(el("div", { class: "form-grille" }, ligne("Type", type), ligne("Nom (affiché aux élèves)", nom), ligne("Emplacement", place)));
  // apparence
  const choixApp = it.type === "objet" ? Village.OBJETS : Village.PERSONNAGES;
  const apps = el("div", { class: "apparences-vil" });
  Object.entries(choixApp).forEach(([k, d]) => {
    const b = el("button", { class: "app-vil" + (k === it.apparence ? " sel" : ""), title: d.nom, type: "button" },
      vignette(it.type === "objet" ? Village.objet(k) : Village.personnage(k), 80), el("small", {}, d.nom));
    b.onclick = () => { it.apparence = k; modif(); rendre(); };
    apps.append(b);
  });
  f.append(el("h4", {}, it.type === "maison" ? "Habitant de la maison" : "Apparence"), apps);
  if (it.type === "maison") {
    const st = el("select", {}, Object.entries(Village.INTERIEURS).map(([k, d]) => el("option", { value: k, selected: k === it.interieur }, d.nom)));
    st.onchange = () => { it.interieur = st.value; modif(); rendre(); };
    const ap = el("canvas", { width: 512, height: 320, class: "apercu-interieur" });
    ap.getContext("2d").drawImage(Village.interieur(it.interieur, it.apparence, 0), 0, 0);
    f.append(el("h4", {}, "Intérieur"), el("div", { class: "interieur-vil" }, ligne("Décor", st), ap));
  }
  // son
  const son = el("select", {}, el("option", { value: "" }, "Aucun son"),
    Object.entries(Village.BRUITAGES).map(([k, t]) => el("option", { value: k, selected: k === it.son }, "🔊 " + t)),
    it.son === "mp3" ? el("option", { value: "mp3", selected: true }, "🎵 MP3 importé") : null);
  son.onchange = () => { it.son = son.value; modif(); };
  const ecouter = el("button", { class: "btn petit", type: "button", onclick: () => {
    if (it.son === "mp3") Son.jouerUrl("/medias/vil-" + it.id + "?v=" + it.son_v); else if (it.son) Son.bruitage(it.son);
  } }, "▶ Écouter");
  const fichier = el("input", { type: "file", accept: ".mp3,audio/mpeg", class: "cache" });
  fichier.onchange = async () => {
    const fi = fichier.files[0]; if (!fi) return;
    try { const r = await api("/api/prof/village/son", { id: it.id, donnees: await lireBase64(fi) }); D.village = r.village;
      villageEdite = JSON.parse(JSON.stringify(D.village.find(x => x.id === it.id))); rendre(); } catch (e) { Dialogue.alerte(e.message); }
  };
  const importer = el("button", { class: "btn petit", type: "button", disabled: !it.id, title: it.id ? "Remplace le son par votre fichier MP3" : "Enregistrez d'abord l'interaction",
    onclick: () => fichier.click() }, "📂 Importer un MP3…");
  f.append(el("h4", {}, "Son"), el("div", { class: "son-vil" }, son, ecouter, importer, fichier),
    el("small", { class: "aide-mini" }, it.type === "maison" ? "La porte grince toujours quand on entre ; ce son est joué juste après." : "Joué quand l'élève lance l'interaction."));
  // texte
  const texte = el("textarea", { rows: 7, maxlength: 2000, placeholder: "Ce que dit le personnage, ou ce qu'on lit.\n\nUne ligne vide = page suivante (l'élève appuie sur E)." }, it.texte);
  const pages = el("small", { class: "aide-mini" });
  const majPages = () => { const n = texte.value.split(/\n\s*\n/).filter(s => s.trim()).length; pages.textContent = n + " page(s) · laissez une ligne vide pour passer à la page suivante · des phrases courtes se lisent mieux"; };
  texte.oninput = () => { it.texte = texte.value; modif(); majPages(); }; majPages();
  f.append(el("h4", {}, "Dialogue"), texte, pages);
  // question
  const avecQ = el("input", { type: "checkbox", checked: !!it.question });
  avecQ.onchange = () => {
    it.question = avecQ.checked ? { enonce: "", bonne: "", fausses: ["", ""], explication: "" } : null;
    if (avecQ.checked && !it.or && !it.perte) { it.or = 10; it.perte = 5; }   // valeurs proposées, modifiables
    if (!avecQ.checked) it.perte = 0;
    modif(); rendre();
  };
  f.append(el("h4", {}, el("label", { class: "case-vil" }, avecQ, " Poser une question à la fin")));
  if (it.question) {
    const q = it.question;
    while (q.fausses.length < 3) q.fausses.push("");
    const inp = (val, ph, set, n = 80) => { const i = el("input", { value: val || "", placeholder: ph, maxlength: n }); i.oninput = () => { set(i.value); modif(); }; return i; };
    f.append(el("div", { class: "question-vil" },
      ligne("Question", inp(q.enonce, "ex. : Dans « une brioche dorée », quelle est la classe de « dorée » ?", x => q.enonce = x, 200)),
      ligne("✔ Bonne réponse", inp(q.bonne, "adjectif", x => q.bonne = x)),
      ligne("✘ Mauvaises réponses (1 à 3)", el("div", { class: "fausses-vil" }, q.fausses.map((fa, i) => inp(fa, i ? "(facultatif)" : "nom", x => q.fausses[i] = x)))),
      ligne("Explication (montrée après la bonne réponse)", inp(q.explication, "« dorée » précise le nom « brioche » : c'est un adjectif.", x => q.explication = x, 300))));
  }
  const or = el("input", { type: "number", min: 0, max: 50, value: it.or });
  or.oninput = () => { it.or = Math.max(0, Math.min(50, parseInt(or.value, 10) || 0)); modif(); };
  const perte = el("input", { type: "number", min: 0, max: 50, value: it.perte || 0, disabled: !it.question });
  perte.oninput = () => { it.perte = Math.max(0, Math.min(50, parseInt(perte.value, 10) || 0)); modif(); };
  f.append(el("div", { class: "form-grille" },
    ligne("🪙 Or gagné (une seule fois)", or, it.question ? "Donné après la bonne réponse. 0 = rien." : "0 = rien : parler ou examiner ne rapporte pas d'or."),
    ligne("💸 Or perdu à chaque mauvaise réponse", perte, it.question ? "Jamais en dessous de 0 or. 0 = sans pénalité." : "Seulement avec une question.")));
  const msg = el("p", { class: "erreur" });
  const enregistrer = el("button", { class: "btn principal", onclick: async () => {
    const corps = Object.assign({}, it); delete corps._modifie;
    if (corps.question) corps.question = Object.assign({}, corps.question, { fausses: corps.question.fausses.filter(x => x.trim()) });
    try {
      const r = await api("/api/prof/village/enregistrer", { interaction: corps });
      D.village = r.village; villageEdite = JSON.parse(JSON.stringify(D.village.find(x => x.id === r.id)));
      Son.jouer("clic"); rendre();
      const ok = $(".form-vil .ok-vil"); if (ok) ok.textContent = "✔ Enregistré : visible dans le jeu au prochain retour sur la carte.";
    } catch (e) { msg.textContent = e.message; }
  } }, "💾 Enregistrer");
  const supprimer = it.id ? el("button", { class: "btn danger", onclick: async () => {
    if (!(await Dialogue.confirmer("Supprimer « " + it.nom + " » du village ?"))) return;
    try { const r = await api("/api/prof/village/supprimer", { id: it.id }); D.village = r.village; villageEdite = null; rendre(); } catch (e) { msg.textContent = e.message; }
  } }, "🗑 Supprimer") : null;
  const annuler = el("button", { class: "btn secondaire", onclick: async () => { if (it._modifie && !(await Dialogue.confirmer("Abandonner les modifications ?"))) return; villageEdite = null; rendre(); } }, "Fermer");
  f.append(msg, el("p", { class: "ok ok-vil" }), el("div", { class: "actions-bas" }, annuler, supprimer, enregistrer));
  return f;
}

/* ---------------------------------------------------------------- CLASSES (groupes d'élèves : 6e A, 6e B…) */
// Le code dit « groupe » pour ne pas confondre avec les classes grammaticales (D.classes) ni les classes de héros.
let groupeFiltre = sessionStorage.getItem("grimoire-prof-groupe") ?? "*";   // "*" toutes, "" sans classe, sinon un id
const nomGroupe = gid => gid ? ((D.groupes.find(g => g.id === gid) || {}).nom || "?") : "Sans classe";
function verifierFiltre() {
  if (groupeFiltre === "*" || (groupeFiltre === "" && D.sans_groupe && D.groupes.length) || D.groupes.some(g => g.id === groupeFiltre)) return;
  groupeFiltre = "*";
}
// Vue « toutes les classes » : rangée par classe (dans l'ordre de création), puis par pseudo ; les élèves sans classe à la fin.
const rangGroupe = gid => { const i = D.groupes.findIndex(g => g.id === gid); return i < 0 ? 999 : i; };
const elevesFiltres = () => {
  verifierFiltre();
  return D.eleves.filter(e => groupeFiltre === "*" || e.groupe === groupeFiltre)
    .sort((a, b) => rangGroupe(a.groupe) - rangGroupe(b.groupe) || a.pseudo.localeCompare(b.pseudo, "fr"));
};
function selecteurGroupe(surChange, libelle) {
  verifierFiltre();
  if (!D.groupes.length) return null;           // aucune classe créée : rien à choisir
  const opts = [["*", "Toutes les classes"], ...D.groupes.map(g => [g.id, g.nom + " (" + g.n + ")"])];
  if (D.sans_groupe) opts.push(["", "Sans classe (" + D.sans_groupe + ")"]);
  const s = el("select", { class: "choix-groupe" }, opts.map(([v, t]) => el("option", { value: v, selected: v === groupeFiltre }, t)));
  s.onchange = () => { groupeFiltre = s.value; sessionStorage.setItem("grimoire-prof-groupe", groupeFiltre); surChange(); };
  return el("label", { class: "choix-carte" }, libelle || "Classe : ", s);
}
const optionsGroupes = (choisi, avecSans = true) => [...D.groupes.map(g => el("option", { value: g.id, selected: g.id === choisi }, g.nom)),
  avecSans ? el("option", { value: "", selected: !choisi }, "Sans classe") : null];


/* Classe du héros : définitive pour l'élève, seul l'enseignant peut la changer (les récompenses de l'ancienne classe sont retirées). */
function selClasseHeros(e) {
  const s = el("select", { class: "petit-select", title: "Classe du héros (l'élève ne peut plus la changer lui-même)" },
    Object.entries(D.classes_heros || {}).map(([id, nom]) => el("option", { value: id, selected: e.heros.classe === id }, nom)));
  s.onchange = async () => {
    if (!(await Dialogue.confirmer("Changer la classe du héros de " + e.pseudo + " en « " + D.classes_heros[s.value] + " » ?\nSes récompenses de classe actuelles (familier, arme…) ne seront plus portables ; il gagnera celles de la nouvelle classe selon son niveau."))) { s.value = e.heros.classe; return; }
    try { await api("/api/prof/eleves/classe_heros", { id: e.id, classe: s.value }); recharger(); } catch (err) { Dialogue.alerte(err.message); recharger(); }
  };
  return s;
}

function vueClasse(v) {
  // ---- les classes
  const nomNouveau = el("input", { placeholder: "ex. : 6e A", maxlength: 30, style: "max-width:200px" });
  const creer = async () => {
    try { await api("/api/prof/groupes/creer", { nom: nomNouveau.value }); recharger(); } catch (e) { Dialogue.alerte(e.message); }
  };
  nomNouveau.addEventListener("keydown", e => { if (e.key === "Enter") creer(); });
  const listeG = el("div", { class: "liste-groupes" }, D.groupes.map(g => el("div", { class: "groupe" },
    el("b", {}, g.nom), el("span", { class: "aide-mini" }, g.n + " élève" + (g.n > 1 ? "s" : "")),
    el("button", { class: "btn petit", onclick: async () => {
      const n = (await Dialogue.demander("Nouveau nom de la classe « " + g.nom + " » :", g.nom)); if (!n || n === g.nom) return;
      try { await api("/api/prof/groupes/renommer", { id: g.id, nom: n }); recharger(); } catch (e) { Dialogue.alerte(e.message); }
    } }, "Renommer"),
    el("button", { class: "btn petit danger", onclick: async () => {
      if (!(await Dialogue.confirmer("Supprimer la classe « " + g.nom + " » ?\nSes " + g.n + " élève(s) ne sont PAS supprimés : ils passent « sans classe » et gardent leur progression."))) return;
      await api("/api/prof/groupes/supprimer", { id: g.id }); recharger();
    } }, "Supprimer"))));
  v.append(el("div", { class: "panneau" }, el("h3", {}, "Classes"),
    D.groupes.length ? listeG : el("p", { class: "aide" }, "Créez vos classes (ex. : 6e A, 6e B). À la connexion, chaque élève choisira d'abord sa classe, puis son nom. " +
      "Le suivi, les erreurs fréquentes, l'impression des codes et l'ouverture des cartes se feront alors classe par classe."),
    el("p", {}, nomNouveau, " ", el("button", { class: "btn", onclick: creer }, "＋ Créer la classe"))));

  // ---- ajouter des élèves
  const ta = el("textarea", { rows: 5, placeholder: "Un pseudonyme par ligne (évitez les noms de famille : RGPD).\nEx. :\nLéa B.\nNoah\nInès M." });
  const dest = el("select", {}, optionsGroupes(groupeFiltre !== "*" ? groupeFiltre : (D.groupes[0] || {}).id));
  v.append(el("div", { class: "panneau", style: "margin-top:12px" }, el("h3", {}, "Ajouter des élèves"), ta,
    D.groupes.length ? el("p", {}, el("label", { class: "choix-carte" }, "Dans la classe : ", dest)) : null,
    el("p", {}, el("button", { class: "btn principal", onclick: async () => {
      const pseudos = ta.value.split("\n").map(s => s.trim()).filter(Boolean);
      try {
        const r = await api("/api/prof/eleves/ajouter", { pseudos, groupe: D.groupes.length ? dest.value : "" });
        const refus = pseudos.length - r.ajoutes.length;
        Dialogue.alerte(r.ajoutes.length + " élève(s) ajouté(s)" + (D.groupes.length ? " dans « " + nomGroupe(dest.value) + " »" : "") + "." +
          (refus ? "\n" + refus + " ligne(s) ignorée(s) : pseudo déjà présent dans cette classe." : ""));
        recharger();
      } catch (e) { Dialogue.alerte(e.message); }
    } }, "Ajouter"), " ",
    el("button", { class: "btn", onclick: imprimerCodes }, "🖨 Imprimer les codes secrets" + (groupeFiltre !== "*" && D.groupes.length ? " (" + nomGroupe(groupeFiltre) + ")" : "")))));

  // ---- la liste
  const liste = elevesFiltres();
  const alertes = liste.filter(e => e.serie_defaites >= 3);
  if (alertes.length) v.append(el("p", { class: "aide", style: "border-color:#e74c3c" },
    "⚠ Série de défaites (3 ou plus d'affilée) : " + alertes.map(e => e.pseudo + " (" + e.serie_defaites + ")").join(", ") +
    ". Ces élèves risquent de décrocher : un étayage ou un réglage moins punitif est à envisager."));

  const avecG = D.groupes.length > 0;
  const coches = new Set();
  const toutCocher = el("input", { type: "checkbox", title: "Tout cocher" });
  const cases = [];
  toutCocher.onchange = () => cases.forEach(([c, id]) => { c.checked = toutCocher.checked; toutCocher.checked ? coches.add(id) : coches.delete(id); });
  const t = el("table", {}, el("tr", {}, [avecG ? el("th", {}, toutCocher) : null,
    ...["Pseudo", avecG ? "Classe" : null, "Code", "Héros", "Niv.", "Réponses", "Réussite", "Fausses certitudes", "Défaites d'affilée", "Actions"].filter(Boolean).map(h => el("th", {}, h))]));
  for (const e of liste) {
    const h = e.heros;
    let caseG = null, selG = null;
    if (avecG) {
      caseG = el("input", { type: "checkbox" }); caseG.onchange = () => caseG.checked ? coches.add(e.id) : coches.delete(e.id); cases.push([caseG, e.id]);
      selG = el("select", { class: "petit-select" }, optionsGroupes(e.groupe));
      selG.onchange = async () => { try { await api("/api/prof/eleves/groupe", { ids: [e.id], groupe: selG.value }); recharger(); } catch (err) { Dialogue.alerte(err.message); recharger(); } };
    }
    t.append(el("tr", {},
      avecG ? el("td", {}, caseG) : null,
      el("td", {}, el("b", {}, e.pseudo)), avecG ? el("td", {}, selG) : null, el("td", {}, el("code", {}, e.pin)),
      el("td", {}, h ? [h.nom + " ", selClasseHeros(e)] : el("i", {}, "pas encore créé")), el("td", {}, e.niveau),
      el("td", {}, e.stats.rep), el("td", {}, pct(e.taux)), el("td", { title: "Part des réponses « Je suis sûr(e) » qui étaient fausses" }, pct(e.fausses_certitudes, true)),
      el("td", { class: e.serie_defaites >= 3 ? "alerte" : "" }, e.serie_defaites),
      el("td", {},
        e.carte_bloquee ? el("button", { class: "btn petit secondaire", title: e.carte_bloquee.verrou, onclick: async () => {
          if (!(await Dialogue.confirmer("Débloquer le point " + e.carte_bloquee.point + " pour " + e.pseudo + " sans qu'il ait vaincu le boss précédent ?\n(" + e.carte_bloquee.verrou + ")"))) return;
          try { await api("/api/prof/eleves/debloquer_carte", { id: e.id, carte: e.carte_bloquee.id }); recharger(); } catch (err) { Dialogue.alerte(err.message); } } },
          "🗝 Débloquer le point " + e.carte_bloquee.point) : null, e.carte_bloquee ? " " : null,
        el("button", { class: "btn petit", onclick: async () => { if ((await Dialogue.confirmer("Générer un nouveau code pour " + e.pseudo + " ?"))) { await api("/api/prof/eleves/pin", { id: e.id }); recharger(); } } }, "Nouveau code"), " ",
        el("button", { class: "btn petit", onclick: async () => { if ((await Dialogue.confirmer("Effacer le héros de " + e.pseudo + " (sa progression est conservée) ?"))) { await api("/api/prof/eleves/reinit_heros", { id: e.id }); recharger(); } } }, "Refaire le héros"), " ",
        el("button", { class: "btn petit", title: "XP, or, potions, objets, résultats, révisions : tout repart de zéro. Le pseudo, le code, la classe et l'apparence du héros sont gardés.", onclick: async () => { if ((await Dialogue.confirmer("Remettre à zéro toute la progression de " + e.pseudo + " ?\n(XP, or, objets, victoires, scores de boss, révisions. Le pseudo, le code, la classe et l'apparence du héros sont gardés.)\nC'est définitif."))) { await api("/api/prof/eleves/remise_a_zero", { id: e.id }); recharger(); } } }, "Remise à zéro"), " ",
        el("button", { class: "btn petit danger", onclick: async () => { if ((await Dialogue.confirmer("SUPPRIMER définitivement " + e.pseudo + " et toute sa progression ?"))) { await api("/api/prof/eleves/supprimer", { id: e.id }); recharger(); } } }, "Supprimer"))));
  }
  const versG = el("select", {}, optionsGroupes((D.groupes[0] || {}).id));
  const rangement = avecG && liste.length ? el("p", { class: "rangement" }, "Élèves cochés → ", versG, " ",
    el("button", { class: "btn", onclick: async () => {
      if (!coches.size) { Dialogue.alerte("Cochez d'abord des élèves (la case en tête de colonne coche toute la liste)."); return; }
      try { await api("/api/prof/eleves/groupe", { ids: [...coches], groupe: versG.value }); recharger(); }
      catch (err) { Dialogue.alerte(err.message); recharger(); }
    } }, "Ranger dans cette classe")) : null;
  const titre = (groupeFiltre === "*" || !avecG ? "" : nomGroupe(groupeFiltre) + " : ") + liste.length + " élève(s)";
  const quiRaz = groupeFiltre === "*" || !avecG ? "TOUS les élèves" : "la classe « " + nomGroupe(groupeFiltre) + " »";
  v.append(el("div", { class: "panneau", style: "margin-top:12px" }, selecteurGroupe(rendre, "Afficher : "), el("h3", {}, titre), rangement, el("div", { class: "table-defile" }, t),
    liste.length ? el("p", {}, el("button", { class: "btn petit danger", onclick: async () => {
      if (!(await Dialogue.confirmer("Remettre À ZÉRO la progression de " + quiRaz + " (" + liste.length + ") ?\nLes comptes, les codes, la classe et l'apparence des héros sont gardés. C'est définitif."))) return;
      if ((await Dialogue.demander("Pour confirmer, tapez : ZERO")) !== "ZERO") return;
      await api("/api/prof/eleves/remise_a_zero", { id: "*", groupe: groupeFiltre }); recharger();
    } }, "Remettre " + (groupeFiltre === "*" || !avecG ? "tous les élèves" : "la classe « " + nomGroupe(groupeFiltre) + " »") + " à zéro (nouvelle année, nouveau groupe…)")) : null));
}

function imprimerCodes() {
  const c = $("#cartes-pin"); c.innerHTML = "";
  const liste = elevesFiltres().slice().sort((a, b) => nomGroupe(a.groupe).localeCompare(nomGroupe(b.groupe)) || a.pseudo.localeCompare(b.pseudo));
  liste.forEach(e => c.append(el("div", {}, D.groupes.length ? el("small", {}, nomGroupe(e.groupe)) : null, D.groupes.length ? el("br") : null,
    el("b", {}, e.pseudo), el("br"), "Code secret : ", el("b", {}, e.pin), el("br"), el("small", {}, "Donjons et Conjugaisons"))));
  window.print();
}

/* ---------------------------------------------------------------- SUIVI */
function vueSuivi(v) {
  v.append(el("div", { class: "filtres" }, selecteurGroupe(rendre), selecteurCarte(rendre)), el("p", { class: "aide" }, "Donjons et gardiens : victoires / défaites. Boss (évaluations) : meilleur score, tentatives utilisées / autorisées. " +
    "Maîtrise : ✔ = au moins 8 réussites sur les 10 dernières réponses, sur 2 jours différents ; sinon taux sur les 10 dernières réponses."),
    el("p", {}, el("a", { class: "btn", href: "/api/prof/export.csv?jeton=" + encodeURIComponent(JETON) + (groupeFiltre !== "*" && D.groupes.length ? "&groupe=" + encodeURIComponent(groupeFiltre) : "") },
      "⬇ Exporter en tableur (CSV)" + (groupeFiltre !== "*" && D.groupes.length ? " — " + nomGroupe(groupeFiltre) : ""))));
  const t = el("table");
  const colG = D.groupes.length && groupeFiltre === "*";
  const tete = el("tr", {}, el("th", {}, "Élève"), colG ? el("th", {}, "Classe") : null);
  const zs = D.zones.filter(z => (z.carte || "village") === carteFiltre);
  const avecClasses = carteFiltre === "p01";
  zs.forEach(z => tete.append(el("th", {}, (estBoss(z) ? "👑 " : z.type === "gardien" ? "🛡 " : "") + z.nom)));
  if (avecClasses) D.classes.forEach(n => tete.append(el("th", {}, n)));
  t.append(tete);
  for (const e of elevesFiltres()) {
    const tr = el("tr", {}, el("td", {}, el("b", {}, e.pseudo)), colG ? el("td", {}, el("small", {}, nomGroupe(e.groupe))) : null);
    for (const z of zs) {
      const s = e.zones[z.id] || {};
      if (estBoss(z)) {
        const max = (z.tentatives || 2) + (e.bonus_tentatives[z.id] || 0);
        const td = el("td", {}, s.meilleur != null ? pct(s.meilleur) : "—", s.victoires ? el("span", { class: "ok" }, " ✔ vaincu") : "",
          el("br"), el("small", {}, (s.tentatives || 0) + "/" + max + " tent. "),
          el("button", { class: "btn petit", title: "Accorder une tentative supplémentaire", onclick: async () => { await api("/api/prof/eleves/tentative", { id: e.id, zone: z.id }); recharger(); } }, "+1"));
        if (s.scores && s.scores.length) td.title = s.scores.map(x => x.date + " : " + x.score + " % (" + x.ok + "/" + x.n + ")" + (x.victoire ? " victoire" : "")).join("\n");
        tr.append(td);
      } else {
        tr.append(el("td", {}, s.victoires || s.defaites ? el("span", {}, el("span", { class: "ok" }, s.victoires || 0), " / ", el("span", { class: "ko" }, s.defaites || 0)) : "—"));
      }
    }
    if (avecClasses) D.classes.forEach(n => tr.append(el("td", {}, e.maitrise[n] ? el("span", { class: "ok" }, "✔") : pct(e.taux_notions[n]))));
    t.append(tr);
  }
  v.append(el("div", { class: "panneau table-defile" }, t));
}

/* ---------------------------------------------------------------- CARTES */
function vueCartes(v) {
  verifierFiltre();
  const avecG = D.groupes.length > 0;
  // listes concernées par la vue : une classe, les élèves sans classe, ou toutes
  const generale = { nom: "Sans classe", cartes_ouvertes: D.config.cartes_ouvertes || [] };
  const cibles = !avecG ? [generale] : groupeFiltre === "*" ? [...D.groupes, ...(D.sans_groupe ? [generale] : [])]
    : groupeFiltre === "" ? [generale] : D.groupes.filter(g => g.id === groupeFiltre);
  const ouverteDans = cid => cibles.filter(g => g.cartes_ouvertes.includes(cid));
  const envoyerTout = async ouvertes => { await api("/api/prof/cartes", { ouvertes, groupe: avecG ? groupeFiltre : null }); recharger(); };
  const basculer = async (cid, ouvrir) => { await api("/api/prof/cartes", { carte: cid, ouverte: ouvrir, groupe: avecG ? groupeFiltre : null }); recharger(); };
  const pour = !avecG ? "" : groupeFiltre === "*" ? " pour toutes les classes" : " pour « " + nomGroupe(groupeFiltre) + " »";
  v.append(el("div", { class: "panneau" },
    el("p", { class: "aide" }, "Chaque point de grammaire est une carte du monde : 5 donjons d'entraînement puis un boss d'évaluation (il exige les 5 donjons). " +
      "Une carte scellée est visible mais infranchissable. Ouvrez une carte quand la leçon a été faite en classe : le jeu sert à consolider et à évaluer, pas à découvrir seul la notion. " +
      "Les cartes déjà ouvertes restent ouvertes : c'est ce qui permet la révision espacée (monstres de rappel)." +
      (avecG ? " Chaque classe a ses propres cartes ouvertes : choisissez la classe qui vient de faire la leçon." : "")),
    selecteurGroupe(rendre, "Ouverture des cartes pour : "),
    el("p", {},
      el("button", { class: "btn", onclick: async () => { if ((await Dialogue.confirmer("Ouvrir toutes les cartes" + pour + " ?"))) envoyerTout(D.cartes.filter(c => c.point).map(c => c.id)); } }, "Tout ouvrir" + pour), " ",
      el("button", { class: "btn danger", onclick: async () => { if ((await Dialogue.confirmer("Sceller toutes les cartes (sauf le village)" + pour + " ?"))) envoyerTout([]); } }, "Tout sceller" + pour))));
  const eleves = elevesFiltres();
  const t = el("table", {}, el("tr", {}, ["Point", "Carte", "Zones", "Questions", "Donjons réussis (moy.)", "Boss vaincu", "État", ""].map(h => el("th", {}, h))));
  D.cartes.filter(c => c.point).sort((a, b) => a.point - b.point).forEach(c => {
    const zs = D.zones.filter(z => z.carte === c.id), donjons = zs.filter(z => !estBoss(z)), boss = zs.filter(estBoss);
    const nbQ = zs.reduce((s, z) => s + z.nb_questions, 0);
    const n = eleves.length || 1;
    const moyDonjons = eleves.length ? (eleves.reduce((s, e) => s + donjons.filter(z => (e.zones[z.id] || {}).victoires > 0).length, 0) / n).toFixed(1) : "—";
    const bossOk = eleves.filter(e => boss.length && boss.every(z => (e.zones[z.id] || {}).victoires > 0)).length;
    const dans = ouverteDans(c.id), toutes = cibles.length > 0 && dans.length === cibles.length;
    const etat = toutes ? el("span", { class: "ok" }, "ouverte") : dans.length ? el("span", { class: "moyen" }, "ouverte : " + dans.map(g => g.nom).join(", ")) : el("span", { class: "ko" }, "🔒 scellée");
    t.append(el("tr", {}, el("td", {}, el("b", {}, c.point)), el("td", {}, c.lecon, el("br"), el("small", {}, c.nom)),
      el("td", {}, zs.length), el("td", {}, nbQ), el("td", {}, moyDonjons + " / " + donjons.length),
      el("td", {}, eleves.length ? bossOk + " / " + eleves.length + " élèves" : "—"),
      el("td", {}, etat),
      el("td", {}, el("button", { class: "btn petit" + (toutes ? " danger" : " principal"), onclick: async () => {
        if (toutes && !(await Dialogue.confirmer("Sceller « " + c.lecon + " »" + pour + " ? Les élèves concernés ne pourront plus y réviser."))) return;
        basculer(c.id, !toutes);
      } }, (toutes ? "Sceller" : "Ouvrir") + (avecG && groupeFiltre === "*" ? " partout" : "")))));
  });
  v.append(el("div", { class: "panneau table-defile", style: "margin-top:12px" }, t));
  v.append(blocMusiquesCartes());
}

/* ---- Musique d'exploration propre à chaque carte */
const DECORS = { village: "plaine, champs et maisons", foret: "forêt profonde", montagne: "montagne et falaises", ruines: "ruines antiques",
  marais: "marais", neige: "neige et glace", cimetiere: "cimetière", lac: "lacs et saules", enchante: "bois enchanté", jardin: "jardins",
  desert: "désert", archipel: "archipel", volcan: "volcan", lande: "lande et menhirs", automne: "forêt d'automne", citadelle: "château et remparts" };
function blocMusiquesCartes() {
  const box = el("div", { class: "panneau", style: "margin-top:12px" }, el("h3", {}, "Musique de chaque carte"),
    el("p", { class: "aide" }, "Jouée pendant l'exploration, avec un fondu quand l'élève change de carte. Elle s'interrompt pendant les combats " +
      "(musique de combat ou de boss) et reprend ensuite là où elle s'était arrêtée. Sans musique propre, une carte joue la « Musique d'exploration » " +
      "par défaut (Réglages → Sons), ou rien. MP3, 20 Mo maximum. Pour la lecture, préférez des musiques instrumentales et calmes : des paroles gênent la compréhension des consignes."));
  const t = el("table", {}, el("tr", {}, ["Carte", "Univers", "Musique", ""].map(h => el("th", {}, h))));
  const msg = el("p", { style: "color:#e07a5f" });
  const maj = cartes => { D.cartes = cartes; const n = blocMusiquesCartes(); box.replaceWith(n); };
  D.cartes.slice().sort((a, b) => (a.point || 0) - (b.point || 0)).forEach(c => {
    const entree = el("input", { type: "file", accept: ".mp3,audio/mpeg", style: "display:none" });
    entree.onchange = async () => {
      const f = entree.files[0]; if (!f) return;
      if (f.size > 20 * 1024 * 1024) { msg.textContent = "Fichier trop gros (20 Mo maximum)."; return; }
      msg.textContent = "Envoi de « " + f.name + " »…";
      try { const r = await api("/api/prof/carte/musique", { carte: c.id, donnees: await lireBase64(f) }); maj(r.cartes); }
      catch (e) { msg.textContent = e.message; }
    };
    t.append(el("tr", {}, el("td", {}, c.point ? el("b", {}, c.point + ". ") : null, c.point ? c.lecon : c.nom),
      el("td", {}, el("small", {}, (c.point ? c.nom + " · " : "") + (DECORS[c.biome] || c.biome || ""))),
      el("td", {}, c.musique ? el("span", { class: "ok" }, "✔ musique propre") : el("span", { class: "son-absent" }, "par défaut")),
      el("td", {}, el("button", { class: "btn petit", onclick: () => entree.click() }, c.musique ? "Changer…" : "Importer un MP3…"), " ",
        c.musique ? el("button", { class: "btn petit", onclick: () => new Audio("/medias/carte-" + c.id + "?v=" + c.musique.v).play() }, "▶ Écouter") : null, " ",
        c.musique ? el("button", { class: "btn petit danger", onclick: async () => {
          if (!(await Dialogue.confirmer("Retirer la musique de « " + (c.lecon || c.nom) + " » ?"))) return;
          try { const r = await api("/api/prof/carte/musique", { carte: c.id, supprimer: true }); maj(r.cartes); } catch (e) { msg.textContent = e.message; }
        } }, "Retirer") : null, entree)));
  });
  box.append(el("div", { class: "table-defile" }, t), msg);
  return box;
}

/* ---------------------------------------------------------------- ERREURS */
async function vueErreurs(v) {
  verifierFiltre();
  const r = await api("/api/prof/erreurs" + (D.groupes.length && groupeFiltre !== "*" ? "?groupe=" + encodeURIComponent(groupeFiltre) : ""));
  const signal = await blocSignalements();
  if (onglet !== "erreurs") return;
  v.append(signal);
  const sel = selecteurGroupe(rendre);
  if (sel) v.append(sel);
  const tn = el("table", {}, el("tr", {}, ["Notion", "Réponses", "Erreurs", "Taux d'erreur"].map(h => el("th", {}, h))));
  Object.entries(r.notions).sort((a, b) => b[1].faux / b[1].n - a[1].faux / a[1].n).forEach(([n, s]) =>
    tn.append(el("tr", {}, el("td", {}, n), el("td", {}, s.n), el("td", {}, s.faux), el("td", {}, pct(Math.round(100 * s.faux / s.n), true)))));
  v.append(el("div", { class: "panneau" }, el("h3", {}, "Par notion"), tn));
  const tq = el("table", {}, el("tr", {}, ["Zone", "Question", "Réponse attendue", "Erreur la plus fréquente", "Rép.", "Taux d'erreur", "Erreurs « sûr »"].map(h => el("th", {}, h))));
  r.questions.forEach(q => tq.append(el("tr", {}, el("td", {}, q.zone), el("td", {}, q.question), el("td", {}, q.solution),
    el("td", {}, q.erreur_frequente), el("td", {}, q.n), el("td", {}, pct(q.taux_erreur, true)),
    el("td", { title: "Erreurs commises avec « Je suis sûr(e) » : signe d'une conception erronée installée" }, q.sur_faux))));
  v.append(el("div", { class: "panneau", style: "margin-top:12px" }, el("h3", {}, "Questions les plus échouées (au moins 2 réponses)"),
    el("p", { class: "aide" }, "Les erreurs commises avec « Je suis sûr(e) » signalent une conception erronée bien installée : c'est la priorité de remédiation, avant les erreurs hésitantes."),
    el("div", { class: "table-defile" }, tq)));
}

/* ---------------------------------------------------------------- CONTENU */
const AIDE_FORMAT = `Une question par ligne. Les lignes commençant par # sont des commentaires.

classe  | phrase avec le [mot] à identifier | réponse | explication (facultative)
trouver | consigne | phrase avec les {mots} {à} cliquer | explication
qcm     | question | bonne réponse | mauvaise 1 ; mauvaise 2 ; mauvaise 3 | explication
saisie  | question | réponse ; variante acceptée | explication

Réponses possibles pour « classe » : nom, déterminant, adjectif, pronom, verbe,
adverbe, préposition, conjonction de coordination.
Sans explication, une explication générale de la classe est affichée.`;

/* ---------------------------------------------------------------- CONTENU
   Trois niveaux, toujours dans le même ordre :  carte  →  lieu (donjon ou boss)  →  section (nom, questions, règles).
   Rien n'est envoyé au serveur avant « Enregistrer » ; un bandeau signale les modifications en attente. */
let zoneEditee = null;        // copie de travail du lieu ouvert
let zoneOrigine = "";         // son état enregistré (JSON), pour détecter les modifications
let sectionZone = "nom";      // "nom" | "questions" | "regles"
let modeTexte = false;        // questions : liste lisible (false) ou texte brut (true)
let qEdition = null;          // numéro de ligne de la question en cours d'édition, "nouvelle", ou null
let verif = null;             // { nb_questions, erreurs } : lecture des questions par le serveur
let editionCarte = false;     // formulaire « textes de la carte » ouvert
let ajoutLieu = false;        // formulaire « ajouter un lieu » ouvert

const TYPES_ZONE = {
  donjon: ["Donjon", "Entraînement : on peut le refaire autant qu'on veut."],
  gardien: ["Gardien", "Entraînement de fin de chapitre, comme un donjon."],
  boss: ["Boss-livre", "Évaluation d'une lecture : score enregistré, tentatives limitées."],
  boss_lecon: ["Boss de leçon", "Évaluation du point de grammaire : score enregistré, tentatives limitées."],
};
const MONSTRES = [["slime", "Gelée"], ["chauvesouris", "Chauve-souris"], ["golem", "Golem"], ["spectre", "Spectre"],
  ["araignee", "Araignée"], ["loup", "Loup"], ["dragon", "Dragon"], ["livre", "Livre maudit"]];
const TYPES_Q = {
  classe: ["Classe d'un mot", "L'élève donne la classe grammaticale du mot surligné."],
  trouver: ["Trouver des mots", "L'élève clique sur les bons mots de la phrase."],
  qcm: ["Choix multiple", "L'élève choisit la bonne réponse parmi plusieurs."],
  saisie: ["Réponse à écrire", "L'élève tape la réponse au clavier."],
};
const ELISIONS = new Set(["l", "d", "j", "m", "t", "s", "n", "c", "qu", "jusqu", "lorsqu", "puisqu", "quoiqu"]);

const zoneSale = () => !!zoneEditee && JSON.stringify(zoneEditee) !== zoneOrigine;
async function quitterZone() {   // true si l'on peut quitter le lieu ouvert
  if (!zoneSale()) return true;
  return (await Dialogue.confirmer("Les modifications de « " + zoneEditee.nom + " » ne sont pas enregistrées.\nLes abandonner ?"));
}
window.addEventListener("beforeunload", e => { if (zoneSale()) { e.preventDefault(); e.returnValue = ""; } });

function ouvrirZone(z) {
  zoneEditee = JSON.parse(JSON.stringify(z));
  delete zoneEditee.erreurs; delete zoneEditee.nb_questions;
  zoneOrigine = JSON.stringify(zoneEditee);
  sectionZone = "nom"; qEdition = null; modeTexte = false;
  verif = { nb_questions: z.nb_questions, erreurs: z.erreurs || [] };
  rendre(); window.scrollTo(0, 0);
}

function toast(msg, alerte) {
  let t = $("#toast");
  if (!t) { t = el("div", { id: "toast" }); document.body.append(t); }
  t.textContent = msg; t.className = alerte ? "visible alerte" : "visible";
  clearTimeout(toast.minuteur); toast.minuteur = setTimeout(() => t.className = "", alerte ? 6000 : 3000);
}

let minuteurVerif = null;
function verifierQuestions(apres) {
  clearTimeout(minuteurVerif);
  minuteurVerif = setTimeout(async () => {
    const z = zoneEditee; if (!z) return;
    try { verif = await api("/api/prof/zone/verifier", { zone: { texte: z.texte || "", notion: z.notion, choix_classes: z.choix_classes || [] } }); } catch (e) { return; }
    if (apres) apres();
  }, 350);
}

/* --- découpage d'une phrase en mots (même règle que le serveur) */
function decouper(phrase) {
  let propre = "", zones = [], ouvert = null;
  for (const ch of phrase) {
    if (ch === "[" || ch === "{") ouvert = propre.length;
    else if (ch === "]" || ch === "}") { if (ouvert != null) zones.push([ouvert, propre.length]); ouvert = null; }
    else propre += ch;
  }
  const jetons = [];
  for (const m of propre.matchAll(/[\p{L}\p{N}_'’\-]+|[^\s\p{L}\p{N}_]/gu)) {
    let morceaux = [[m.index, m[0]]];
    const e = m[0].match(/^(\p{L}+)(['’])(.+)$/u);
    if (e && ELISIONS.has(e[1].toLowerCase())) { const p = e[1] + e[2]; morceaux = [[m.index, p], [m.index + p.length, m[0].slice(p.length)]]; }
    for (const [d, t] of morceaux) {
      const estMot = /^[\p{L}\p{N}_]/u.test(t);
      jetons.push({ t, d, f: d + t.length, mot: estMot, cible: estMot && zones.some(([a, b]) => a <= d && d + t.length <= b) });
    }
  }
  return { propre, jetons };
}
// Remet les crochets autour des mots choisis (les mots voisins choisis forment un seul groupe).
function marquer(propre, jetons, ouvre, ferme) {
  let res = "", pos = 0;
  for (let i = 0; i < jetons.length; i++) {
    if (!jetons[i].cible || (i > 0 && jetons[i - 1].cible && /^\s*$/.test(propre.slice(jetons[i - 1].f, jetons[i].d)))) continue;
    let j = i;
    while (j + 1 < jetons.length && jetons[j + 1].cible && /^\s*$/.test(propre.slice(jetons[j].f, jetons[j + 1].d))) j++;
    res += propre.slice(pos, jetons[i].d) + ouvre + propre.slice(jetons[i].d, jetons[j].f) + ferme; pos = jetons[j].f;
  }
  return res + propre.slice(pos);
}
const sansBarre = s => String(s || "").replace(/\|/g, "/").replace(/\s+/g, " ").trim();

/* --- une ligne de texte ⇄ une question lisible */
function lireLigne(ligne) {
  const c = ligne.split("|").map(s => s.trim()), type = (c[0] || "").toLowerCase();
  if (type === "classe") return { type, phrase: c[1] || "", reponse: c[2] || "", expl: c[3] || "" };
  if (type === "trouver") return { type, consigne: c[1] || "", phrase: c[2] || "", expl: c[3] || "" };
  if (type === "qcm") return { type, question: c[1] || "", bonne: c[2] || "", mauvaises: (c[3] || "").split(";").map(s => s.trim()).filter(Boolean), expl: c[4] || "" };
  if (type === "saisie") return { type, question: c[1] || "", reponses: (c[2] || "").split(";").map(s => s.trim()).filter(Boolean), expl: c[3] || "" };
  return { type: "?", brut: ligne };
}
function ecrireLigne(q) {
  const x = q.expl ? " | " + sansBarre(q.expl) : "";
  if (q.type === "classe") return "classe | " + q.phrase + " | " + q.reponse + x;
  if (q.type === "trouver") return "trouver | " + sansBarre(q.consigne) + " | " + q.phrase + x;
  if (q.type === "qcm") return "qcm | " + sansBarre(q.question) + " | " + sansBarre(q.bonne) + " | " + q.mauvaises.map(s => sansBarre(s).replace(/;/g, ",")).join(" ; ") + (q.expl ? " | " + sansBarre(q.expl) : " |");
  return "saisie | " + sansBarre(q.question) + " | " + q.reponses.map(s => sansBarre(s).replace(/;/g, ",")).join(" ; ") + x;
}
function phraseSurlignee(phrase) {
  const { propre, jetons } = decouper(phrase);
  const span = el("span", { class: "q-phrase" }); let pos = 0;
  for (const j of jetons) { span.append(propre.slice(pos, j.d), j.cible ? el("mark", {}, j.t) : j.t); pos = j.f; }
  span.append(propre.slice(pos)); return span;
}

/* ================================================================ vue */
function vueContenu(v) {
  if (!carteFiltre) carteFiltre = "p01";
  const cartes = el("nav", { class: "ct-cartes panneau" }, el("h3", {}, "Cartes"),
    D.cartes.map(c => el("button", { class: "ct-carte" + (c.id === carteFiltre ? " actif" : ""), onclick: async () => {
      if (c.id === carteFiltre && !zoneEditee) return;
      if (!(await quitterZone())) return;
      carteFiltre = c.id; zoneEditee = null; editionCarte = false; ajoutLieu = false; rendre();
    } }, el("b", {}, c.point ? c.point + ". " : "⌂ "), c.nom, c.point ? el("small", {}, c.lecon) : el("small", {}, "point de départ"))));
  const principal = el("div", { class: "ct-principal" });
  v.append(el("div", { class: "ct-grille" }, cartes, principal));
  if (zoneEditee) editeurLieu(principal); else vueCarteLieux(principal);
}

/* ---- niveau 1 : la carte et ses lieux */
function vueCarteLieux(box) {
  const c = D.cartes.find(x => x.id === carteFiltre) || D.cartes[0];
  const tete = el("div", { class: "panneau ct-tete" },
    el("div", { class: "ct-titre" }, el("div", {}, el("h2", {}, c.nom), el("p", { class: "aide-mini" }, c.point ? "Point " + c.point + " — " + c.lecon : "Le village : point de départ du monde")),
      el("button", { class: "btn", onclick: () => { editionCarte = !editionCarte; rendre(); } }, editionCarte ? "Fermer" : "✎ Renommer la carte / modifier son mémo")));
  if (editionCarte) tete.append(formTextesCarte(c));
  box.append(tete);

  const zs = D.zones.filter(z => (z.carte || "village") === c.id).sort((a, b) => estBoss(a) - estBoss(b));
  const grille = el("div", { class: "ct-lieux" });
  for (const z of zs) {
    const cv = el("canvas", { class: "ct-vignette" });
    Sprites.peindreMonstreZone(cv, z, 1, null, () => {});
    grille.append(el("button", { class: "ct-lieu" + (estBoss(z) ? " boss" : ""), onclick: () => ouvrirZone(z) },
      cv, el("span", { class: "ct-type" }, (estBoss(z) ? "👑 " : z.type === "gardien" ? "🛡 " : "⚔ ") + TYPES_ZONE[z.type][0]),
      el("b", {}, z.nom), el("span", { class: "ct-monstre" }, z.monstre.nom),
      el("span", { class: "ct-nb" + (z.nb_questions ? "" : " vide") }, z.nb_questions + " question" + (z.nb_questions > 1 ? "s" : "")),
      z.erreurs.length ? el("span", { class: "ct-err" }, "⚠ " + z.erreurs.length + " ligne(s) illisible(s)") : null));
  }
  grille.append(el("button", { class: "ct-lieu ct-ajout", onclick: () => { ajoutLieu = true; rendre(); } }, el("span", { class: "plus" }, "＋"), "Ajouter un lieu"));
  box.append(el("div", { class: "panneau", style: "margin-top:12px" }, el("h3", {}, "Les lieux de cette carte"),
    el("p", { class: "aide-mini" }, "Cliquez sur un lieu pour changer son nom, son monstre, ses questions ou ses règles."), grille,
    ajoutLieu ? formAjoutLieu(c, zs) : null));
}

function formTextesCarte(c) {
  const champs = {};
  const ligne = (cle, lbl, aide, long) => {
    const i = el(long ? "textarea" : "input", { maxlength: { nom: 60, lecon: 80, memo: 700 }[cle], rows: long ? 4 : null });
    i.value = c[cle] || ""; champs[cle] = i;
    const d = (c.defaut || {})[cle] || "";
    return el("label", { class: "ct-champ" }, el("span", { class: "ct-lbl" }, lbl), i, el("small", {}, aide),
      d && d !== c[cle] ? el("small", {}, "Texte d'origine : « " + d + " » ", el("a", { href: "#", onclick: ev => { ev.preventDefault(); i.value = d; } }, "rétablir")) : null);
  };
  return el("div", { class: "ct-form" },
    ligne("nom", "Nom de la carte", "Affiché en grand quand l'élève arrive sur la carte, sur la carte du monde et sur les panneaux."),
    c.point ? ligne("lecon", "Titre de la leçon", "Le point de grammaire, tel que l'élève le lit (« Point " + c.point + " — … »).") : null,
    ligne("memo", "Mémo de la stèle du savoir", "La règle à retenir, que l'élève peut relire sur la stèle de la carte. Courte et formulée comme dans votre cours.", true),
    el("p", {}, el("button", { class: "btn principal", onclick: async () => {
      const corps = { carte: c.id }; for (const k in champs) corps[k] = champs[k].value;
      try { await api("/api/prof/carte/textes", corps); editionCarte = false; toast("✔ Textes de la carte enregistrés."); recharger(); }
      catch (e) { toast(e.message, true); }
    } }, "Enregistrer"), " ", el("button", { class: "btn", onclick: () => { editionCarte = false; rendre(); } }, "Annuler")));
}

function formAjoutLieu(c, zs) {
  const nom = el("input", { placeholder: "ex. : La Grotte des Pronoms", maxlength: 60 });
  let type = "donjon";
  const choix = el("div", { class: "ct-choix" }, [["donjon", "⚔ Donjon d'entraînement"], ["boss_lecon", "👑 Boss d'évaluation"]].map(([t, lbl]) => {
    const b = el("button", { class: "btn" + (t === type ? " actif" : ""), onclick: () => { type = t; $$(".ct-choix .btn").forEach(x => x.classList.toggle("actif", x === b)); } }, lbl);
    return b;
  }));
  const creer = async () => {
    const n = nom.value.trim(); if (!n) { nom.focus(); toast("Donnez un nom au lieu.", true); return; }
    const base = (c.id + "-" + n.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")).slice(0, 36).replace(/-$/, "");
    let id = base, i = 2; while (D.zones.some(z => z.id === id)) id = base + "-" + i++;
    const boss = type !== "donjon";
    const z = { id, nom: n, type, carte: c.id, region: c.nom, description: "", pv: boss ? 300 : 100, tentatives: 2, notion: "",
      prerequis: boss ? zs.filter(x => !estBoss(x)).map(x => x.id) : [], choix_classes: [], texte: "",
      monstre: boss ? { type: "dragon", nom: "Gardien de " + n, couleur: "#8e3b46" } : { type: "slime", nom: "Monstre de " + n, couleur: "#6ab04c" } };
    try {
      await api("/api/prof/zone", { zone: z }); ajoutLieu = false;
      D = await api("/api/prof/etat");
      ouvrirZone(D.zones.find(x => x.id === id));
      toast("✔ Lieu créé. Donnez-lui maintenant un monstre et des questions.");
    } catch (e) { toast(e.message, true); }
  };
  nom.addEventListener("keydown", e => { if (e.key === "Enter") creer(); });
  setTimeout(() => nom.focus(), 0);
  return el("div", { class: "ct-form", style: "margin-top:12px" }, el("h4", {}, "Nouveau lieu sur « " + c.nom + " »"),
    el("label", { class: "ct-champ" }, el("span", { class: "ct-lbl" }, "Nom du lieu"), nom), choix,
    el("p", { class: "aide-mini" }, "Un boss d'évaluation exige par défaut tous les donjons de la carte (modifiable ensuite dans « Règles du combat »)."),
    el("p", {}, el("button", { class: "btn principal", onclick: creer }, "Créer le lieu"), " ", el("button", { class: "btn", onclick: () => { ajoutLieu = false; rendre(); } }, "Annuler")));
}

/* ---- niveau 2 : un lieu */
function editeurLieu(box) {
  const z = zoneEditee, c = D.cartes.find(x => x.id === (z.carte || "village")) || {};
  const nbQ = verif ? verif.nb_questions : 0, nbErr = verif ? verif.erreurs.length : 0;
  box.append(el("div", { class: "ct-fil" },
    el("button", { class: "btn", onclick: async () => { if (await quitterZone()) { zoneEditee = null; rendre(); } } }, "← Tous les lieux de « " + c.nom + " »"),
    el("h2", {}, z.nom || "(sans nom)"), el("span", { class: "ct-type" }, TYPES_ZONE[z.type][0])));
  const sections = [["nom", "① Nom et apparence"], ["questions", "② Questions (" + nbQ + ")" + (nbErr ? " ⚠" : "")], ["regles", "③ Règles du combat"]];
  box.append(el("div", { class: "ct-sections" }, sections.map(([id, t]) =>
    el("button", { class: "btn" + (sectionZone === id ? " actif" : ""), onclick: () => { sectionZone = id; qEdition = null; rendre(); } }, t))));
  const corps = el("div", { class: "panneau ct-corps" });
  box.append(corps);
  ({ nom: sectionNom, questions: sectionQuestions, regles: sectionRegles })[sectionZone](corps, z);
  box.append(barreEnregistrer(z));
}

function barreEnregistrer(z) {
  const sale = zoneSale();
  return el("div", { class: "ct-barre" + (sale ? " sale" : "") },
    el("span", {}, sale ? "● Modifications non enregistrées" : "✔ Tout est enregistré"),
    el("button", { class: "btn", disabled: !sale, onclick: async () => { if (!(await Dialogue.confirmer("Annuler toutes les modifications depuis le dernier enregistrement ?"))) return; zoneEditee = JSON.parse(zoneOrigine); qEdition = null; verifierQuestions(rendre); rendre(); } }, "Annuler les modifications"),
    el("button", { class: "btn principal", disabled: !sale, onclick: enregistrerZone }, "Enregistrer"));
}
// Met à jour le bandeau sans tout redessiner (on garde le curseur dans le champ en cours de frappe).
function majBarre() { const b = $(".ct-barre"); if (b) b.replaceWith(barreEnregistrer(zoneEditee)); }

async function enregistrerZone() {
  const z = zoneEditee;
  if (!z.nom.trim()) { sectionZone = "nom"; rendre(); toast("Le lieu doit avoir un nom.", true); return; }
  if (qEdition != null && !(await Dialogue.confirmer("Une question est en cours de modification et n'a pas été validée. Enregistrer quand même (sans elle) ?"))) return;
  try {
    const r = await api("/api/prof/zone", { zone: z });
    D = await api("/api/prof/etat");
    const zd = D.zones.find(x => x.id === z.id);
    const garder = sectionZone; ouvrirZone(zd); sectionZone = garder; rendre();
    toast(r.erreurs.length ? "Enregistré, mais " + r.erreurs.length + " ligne(s) illisible(s) sont ignorées par le jeu (voir ② Questions)." : "✔ Enregistré : " + r.nb_questions + " question(s).", !!r.erreurs.length);
  } catch (e) { toast(e.message, true); }
}

/* ① Nom et apparence */
function sectionNom(box, z) {
  const boss = estBoss(z);
  const apercuCv = el("canvas", { class: "apercu-monstre" });
  const apNom = el("div", { class: "ap-monstre" }), apLieu = el("div", { class: "ap-lieu" });
  const majApercu = () => { apNom.textContent = z.monstre.nom || "?"; apLieu.textContent = z.nom || "?"; Sprites.peindreMonstreZone(apercuCv, z, 2, null, () => {}); };
  const champ = (lbl, aide, lire, ecrire, max) => {
    const i = el("input", { maxlength: max }); i.value = lire();
    i.oninput = () => { ecrire(i.value); majApercu(); majBarre(); };
    return el("label", { class: "ct-champ" }, el("span", { class: "ct-lbl" }, lbl), i, el("small", {}, aide));
  };
  box.append(el("div", { class: "ct-deux" },
    el("div", {},
      champ("Nom du lieu", "Écrit à l'entrée du lieu sur la carte, dans la liste des donjons et en petit pendant le combat.", () => z.nom, v => z.nom = v, 60),
      champ(boss ? "Nom du boss" : "Nom du monstre", "Écrit au-dessus de sa barre de vie pendant le combat.", () => z.monstre.nom, v => z.monstre.nom = v, 40),
      champ("Phrase de présentation (facultative)", "Affichée sous le nom du lieu dans la liste des lieux et avant le combat.", () => z.description || "", v => z.description = v, 160)),
    el("div", { class: "ct-apercu" }, el("small", {}, "Aperçu pendant le combat"), apNom, apercuCv, apLieu)));
  majApercu();

  // dessin du monstre : vignettes cliquables
  const coul = el("input", { type: "color", value: z.monstre.couleur });
  const vignettes = el("div", { class: "ct-monstres" });
  const dessinerVignettes = () => {
    vignettes.innerHTML = "";
    for (const [t, lbl] of MONSTRES) {
      const cv = el("canvas"); Sprites.dessinerMonstre(t, z.monstre.couleur).peindre(cv, 1);
      vignettes.append(el("button", { class: "ct-vmonstre" + (z.monstre.type === t ? " actif" : ""), title: lbl, onclick: () => { z.monstre.type = t; dessinerVignettes(); majApercu(); majBarre(); } }, cv, el("small", {}, lbl)));
    }
  };
  coul.oninput = () => { z.monstre.couleur = coul.value; dessinerVignettes(); majApercu(); majBarre(); };
  dessinerVignettes();
  box.append(el("div", {}, el("h4", {}, "Dessin du " + (boss ? "boss" : "monstre")),
    z.image ? el("p", { class: "aide-mini" }, "Une image importée remplace ce dessin (voir plus bas). Le dessin reste utilisé si vous retirez l'image.") : null,
    vignettes, el("label", { class: "ct-coul" }, "Couleur : ", coul)));
  box.append(blocApparence(z));
}

/* ② Questions */
function sectionQuestions(box, z) {
  const lignes = (z.texte || "").split("\n");
  const errParLigne = new Map((verif ? verif.erreurs : []).map(e => [e.ligne, e.erreur]));
  const nbQ = verif ? verif.nb_questions : 0;
  const changerTexte = t => { z.texte = t; majBarre(); };
  box.append(el("div", { class: "ct-outils" },
    el("button", { class: "btn principal", onclick: () => { modeTexte = false; qEdition = "nouvelle"; rendre(); } }, "＋ Ajouter une question"),
    el("span", { class: "aide-mini" }, nbQ + " question(s)" + (errParLigne.size ? " · " : ""), errParLigne.size ? el("b", { style: "color:#ff8a7a" }, errParLigne.size + " illisible(s)") : null),
    el("span", { style: "flex:1" }),
    el("button", { class: "btn" + (!modeTexte ? " actif" : ""), onclick: () => { modeTexte = false; qEdition = null; rendre(); } }, "Liste"),
    el("button", { class: "btn" + (modeTexte ? " actif" : ""), title: "Pour coller d'un coup une liste préparée dans un traitement de texte", onclick: () => { modeTexte = true; qEdition = null; rendre(); } }, "Texte brut (coller une liste)")));

  if (modeTexte) {
    const ta = el("textarea", { class: "texte-zone", spellcheck: "false" }); ta.value = z.texte || "";
    const retour = el("div");
    const majRetour = () => { retour.innerHTML = ""; const es = verif ? verif.erreurs : []; retour.append(es.length ? el("div", { class: "aide", style: "border-color:#e74c3c" }, es.map(e => el("div", {}, "Ligne " + e.ligne + " : " + e.erreur))) : el("p", { class: "aide-mini" }, "✔ " + (verif ? verif.nb_questions : 0) + " question(s) lisible(s).")); };
    ta.oninput = () => { changerTexte(ta.value); verifierQuestions(majRetour); };
    majRetour();
    box.append(el("div", { class: "ct-brut" }, el("div", {}, ta, retour), el("pre", { class: "ct-aide-format" }, AIDE_FORMAT)));
    return;
  }

  if (qEdition === "nouvelle") box.append(formQuestion(null, ligne => { lignes.push(ligne); changerTexte(lignes.join("\n").replace(/^\n+/, "")); qEdition = null; verifierQuestions(rendre); rendre(); }));
  const liste = el("ol", { class: "ct-questions" });
  let n = 0;
  lignes.forEach((ligne, i) => {
    if (!ligne.trim() || ligne.trim().startsWith("#")) return;
    n++;
    const err = errParLigne.get(i + 1);
    if (qEdition === i) {
      liste.append(el("li", { class: "ct-q edition" }, formQuestion(ligne, nouvelle => { lignes[i] = nouvelle; changerTexte(lignes.join("\n")); qEdition = null; verifierQuestions(rendre); rendre(); })));
      return;
    }
    const q = lireLigne(ligne);
    const corps = el("div", { class: "ct-q-corps" });
    if (q.type === "classe") corps.append(phraseSurlignee(q.phrase), el("div", { class: "q-rep" }, "Réponse : ", el("b", {}, q.reponse)));
    else if (q.type === "trouver") corps.append(el("div", {}, q.consigne), phraseSurlignee(q.phrase));
    else if (q.type === "qcm") corps.append(el("div", {}, q.question), el("div", { class: "q-rep" }, el("b", { class: "ok" }, "✔ " + q.bonne), "  ", q.mauvaises.map(m => el("span", { class: "q-faux" }, "✘ " + m))));
    else if (q.type === "saisie") corps.append(el("div", {}, q.question), el("div", { class: "q-rep" }, "Réponse acceptée : ", el("b", { class: "ok" }, q.reponses.join("  ou  "))));
    else corps.append(el("code", {}, ligne));
    if (q.expl) corps.append(el("div", { class: "q-expl" }, "💡 " + q.expl));
    if (err) corps.append(el("div", { class: "q-err" }, "⚠ Le jeu ne peut pas lire cette question : " + err));
    liste.append(el("li", { class: "ct-q" + (err ? " illisible" : "") },
      el("span", { class: "ct-q-type" }, (TYPES_Q[q.type] || ["?"])[0]), corps,
      el("div", { class: "ct-q-actions" },
        el("button", { class: "btn petit", onclick: () => { qEdition = i; rendre(); } }, "✎ Modifier"),
        el("button", { class: "btn petit", title: "Copier cette question pour en faire une variante", onclick: () => { lignes.splice(i + 1, 0, ligne); changerTexte(lignes.join("\n")); qEdition = i + 1; verifierQuestions(); rendre(); } }, "⧉ Dupliquer"),
        el("button", { class: "btn petit danger", onclick: async () => { if (!(await Dialogue.confirmer("Supprimer cette question ?"))) return; lignes.splice(i, 1); changerTexte(lignes.join("\n")); verifierQuestions(rendre); rendre(); } }, "Supprimer"))));
  });
  if (!n && qEdition !== "nouvelle") box.append(el("p", { class: "aide" }, "Aucune question pour l'instant. Cliquez sur « ＋ Ajouter une question », ou collez une liste préparée avec « Texte brut »."));
  box.append(liste);
  if (n > 6) box.append(el("p", {}, el("button", { class: "btn principal", onclick: () => { qEdition = "nouvelle"; rendre(); window.scrollTo(0, 0); } }, "＋ Ajouter une question")));
}

// Formulaire d'une question. ligne = null pour une nouvelle question. valider(ligneTexte) est appelé quand tout est correct.
function formQuestion(ligne, valider) {
  const dep = ligne ? lireLigne(ligne) : null;
  let type = dep && TYPES_Q[dep.type] ? dep.type : (formQuestion.dernierType || "classe");
  const box = el("div", { class: "ct-qform" });
  const dessiner = () => {
    box.innerHTML = "";
    const v = dep && dep.type === type ? dep : {};
    box.append(el("h4", {}, ligne ? "Modifier la question" : "Nouvelle question"),
      el("div", { class: "ct-choix" }, Object.entries(TYPES_Q).map(([t, [lbl, aide]]) => el("button", { class: "btn" + (t === type ? " actif" : ""), title: aide, onclick: () => { type = t; dessiner(); } }, lbl))),
      el("p", { class: "aide-mini" }, TYPES_Q[type][1]));
    const champ = (lbl, val, aide, attrs = {}) => { const i = el("input", attrs); i.value = val || ""; box.append(el("label", { class: "ct-champ" }, el("span", { class: "ct-lbl" }, lbl), i, aide ? el("small", {}, aide) : null)); return i; };
    const msg = el("p", { class: "erreur" });
    let lire;
    if (type === "classe" || type === "trouver") {
      const consigne = type === "trouver" ? champ("Consigne", v.consigne, "ex. : Clique sur tous les adjectifs.") : null;
      const phrase = champ("Phrase", v.phrase ? decouper(v.phrase).propre : "", "Tapez la phrase, puis cliquez ci-dessous sur " + (type === "classe" ? "le mot à identifier." : "les mots que l'élève doit trouver."));
      let jetons = v.phrase ? decouper(v.phrase).jetons : [];
      const puces = el("div", { class: "ct-puces" });
      const dessinerPuces = () => {
        puces.innerHTML = "";
        const nouv = decouper(phrase.value).jetons;
        // garde les mots déjà choisis s'ils sont toujours là (même position et même texte)
        nouv.forEach(j => { j.cible = jetons.some(a => a.cible && a.d === j.d && a.t === j.t); });
        jetons = nouv;
        if (!jetons.length) puces.append(el("small", { class: "aide-mini" }, "Les mots de la phrase apparaîtront ici."));
        jetons.forEach(j => puces.append(j.mot ? el("button", { class: "puce" + (j.cible ? " choisie" : ""), onclick: ev => {
          // « classe » : un seul mot, ou un groupe avec Maj + clic
          if (type === "classe" && !j.cible && !ev.shiftKey) jetons.forEach(a => a.cible = false);
          j.cible = !j.cible; dessinerPuces();
        } }, j.t) : el("span", { class: "ponct" }, j.t)));
      };
      phrase.oninput = dessinerPuces; dessinerPuces();
      box.append(puces);
      if (type === "classe") box.append(el("p", { class: "aide-mini" }, "Pour un groupe de mots (« pomme de terre »), cliquez sur le premier mot, puis maintenez Maj en cliquant sur les suivants."));
      let rep = null;
      if (type === "classe") {
        rep = el("select", {}, el("option", { value: "" }, "— choisir —"), D.classes.map(n => el("option", { value: n, selected: norm(v.reponse) === n }, n)));
        box.append(el("label", { class: "ct-champ" }, el("span", { class: "ct-lbl" }, "Classe grammaticale du mot"), rep));
      }
      const expl = champ("Explication (facultative)", v.expl, "Affichée après la réponse. Courte : la procédure, pas seulement la solution (ex. : « on peut mettre un déterminant devant : c'est un nom »).");
      lire = () => {
        if (type === "trouver" && !consigne.value.trim()) return "Écrivez la consigne.";
        if (!phrase.value.trim()) return "Écrivez la phrase.";
        if (!jetons.some(j => j.cible)) return type === "classe" ? "Cliquez sur le mot à identifier." : "Cliquez sur au moins un mot à trouver.";
        if (type === "classe" && !rep.value) return "Choisissez la classe grammaticale.";
        const p = decouper(phrase.value.replace(/\|/g, "/")).propre;   // mêmes positions que les mots cliqués
        const js = decouper(p).jetons; js.forEach(j => j.cible = jetons.some(a => a.cible && a.d === j.d && a.t === j.t));
        return type === "classe" ? { type, phrase: marquer(p, js, "[", "]"), reponse: rep.value, expl: expl.value }
          : { type, consigne: consigne.value, phrase: marquer(p, js, "{", "}"), expl: expl.value };
      };
    } else if (type === "qcm") {
      const question = champ("Question", v.question, "ex. : Quelle est la nature de « rapidement » ?");
      const bonne = champ("✔ Bonne réponse", v.bonne);
      const mauv = el("div", { class: "ct-mauvaises" });
      const ajouterM = val => { const i = el("input", { placeholder: "Mauvaise réponse" }); i.value = val || ""; mauv.append(el("div", { class: "ct-ligne-m" }, el("span", { class: "q-faux" }, "✘"), i, el("button", { class: "btn petit", title: "Retirer", onclick: e => e.target.parentNode.remove() }, "✕"))); };
      const ms = v.mauvaises && v.mauvaises.length ? v.mauvaises : ["", "", ""];
      ms.forEach(ajouterM);
      box.append(el("div", { class: "ct-champ" }, el("span", { class: "ct-lbl" }, "Mauvaises réponses (de préférence les erreurs que font vraiment les élèves)"), mauv,
        el("button", { class: "btn petit", onclick: () => ajouterM("") }, "＋ une mauvaise réponse")));
      const expl = champ("Explication (facultative)", v.expl, "Affichée après la réponse.");
      lire = () => {
        const ms2 = $$("input", mauv).map(i => i.value.trim()).filter(Boolean);
        if (!question.value.trim()) return "Écrivez la question.";
        if (!bonne.value.trim()) return "Écrivez la bonne réponse.";
        if (!ms2.length) return "Écrivez au moins une mauvaise réponse.";
        if (ms2.some(m => norm(m) === norm(bonne.value))) return "Une mauvaise réponse est identique à la bonne.";
        return { type, question: question.value, bonne: bonne.value, mauvaises: ms2, expl: expl.value };
      };
    } else {
      const question = champ("Question", v.question, "ex. : Conjugue « finir » au passé simple, 3e personne du singulier.");
      const reps = champ("✔ Réponse attendue", (v.reponses || []).join(" ; "), "Plusieurs réponses acceptées ? Séparez-les par un point-virgule (ex. : il finit ; elle finit). Les majuscules ne comptent pas.");
      const expl = champ("Explication (facultative)", v.expl, "Affichée après la réponse.");
      lire = () => {
        const rs = reps.value.split(";").map(s => s.trim()).filter(Boolean);
        if (!question.value.trim()) return "Écrivez la question.";
        if (!rs.length) return "Écrivez la réponse attendue.";
        return { type, question: question.value, reponses: rs, expl: expl.value };
      };
    }
    box.append(msg, el("p", {},
      el("button", { class: "btn principal", onclick: () => { const q = lire(); if (typeof q === "string") { msg.textContent = q; return; } formQuestion.dernierType = type; valider(ecrireLigne(q)); } }, ligne ? "Valider la modification" : "Ajouter cette question"), " ",
      el("button", { class: "btn", onclick: () => { qEdition = null; rendre(); } }, "Annuler")),
      el("p", { class: "aide-mini" }, "La question est ajoutée au lieu. N'oubliez pas « Enregistrer » en bas de page pour l'envoyer au jeu."));
  };
  dessiner();
  return box;
}
const norm = s => String(s || "").toLowerCase().normalize("NFC").trim();

/* ③ Règles du combat */
function sectionRegles(box, z) {
  const boss = () => estBoss(z);
  const types = el("div", { class: "ct-types" }, Object.entries(TYPES_ZONE).map(([t, [lbl, aide]]) =>
    el("button", { class: "ct-typecarte" + (z.type === t ? " actif" : ""), onclick: () => { z.type = t; rendre(); } }, el("b", {}, lbl), el("small", {}, aide))));
  const nombre = (lbl, cle, aide, min) => {
    const i = el("input", { type: "number", min, value: z[cle] ?? min }); i.oninput = () => { z[cle] = Math.max(min, +i.value || min); majBarre(); };
    return el("label", { class: "ct-champ court" }, el("span", { class: "ct-lbl" }, lbl), i, el("small", {}, aide));
  };
  // Traduction concrète des PV : combien de bonnes réponses « sûr » pour vaincre.
  const deg = ((D.config || {}).punition || {}).degats_bonne_sur || 20;
  const estimPV = el("small", { class: "ct-estim" });
  const majEstim = () => {
    const n = Math.ceil(z.pv / deg);
    estimPV.textContent = "≈ " + n + " bonne" + (n > 1 ? "s" : "") + " réponse" + (n > 1 ? "s" : "") + " « Je suis sûr(e) » pour le vaincre (" + deg + " dégâts chacune, réglable dans Réglages).";
  };
  const rb = (D.config || {}).boss || { seuil: 16, questions: 20 };
  const champPV = boss() ? el("div", { class: "ct-champ" }, el("span", { class: "ct-lbl" }, "Pour vaincre ce boss"), el("div", {}, rb.seuil + " bonnes réponses sur " + rb.questions),
    el("small", {}, "Règle commune à tous les boss, à changer dans Réglages." + (verif && verif.nb_questions < rb.questions ? " Ce boss n'a que " + verif.nb_questions + " questions : le seuil est réduit en proportion." : ""))) : nombre("Points de vie du monstre", "pv", "Plus il en a, plus le combat est long.", 10);
  if (!boss()) { champPV.querySelector("input").addEventListener("input", majEstim); champPV.append(estimPV); majEstim(); }
  box.append(el("h4", {}, "Type de lieu"), types,
    el("div", { class: "ct-deux" }, champPV,
      boss() ? nombre("Tentatives autorisées", "tentatives", "Nombre d'essais par élève. Vous pouvez en accorder une de plus à un élève dans Suivi (+1).", 1) : el("div")));
  box.append(el("div", { class: "ct-deux" }, nombre("Niveau du monstre (0 = automatique)", "niveau",
    "Automatique : " + (z.niveau_auto || "selon la carte") + ". Il règle l'XP gagnée : un monstre plus fort que le héros rapporte davantage.", 0), el("div")));
  const autres = D.zones.filter(x => x.id !== z.id && ((x.carte || "village") === (z.carte || "village") || z.prerequis.includes(x.id)));
  box.append(el("h4", {}, "Lieux à vaincre avant de pouvoir entrer"),
    autres.length ? el("div", { class: "cases" }, autres.map(x => {
      const c = el("input", { type: "checkbox", checked: z.prerequis.includes(x.id) });
      c.onchange = () => { z.prerequis = c.checked ? [...z.prerequis, x.id] : z.prerequis.filter(p => p !== x.id); majBarre(); };
      return el("label", {}, c, x.nom);
    })) : el("p", { class: "aide-mini" }, "Aucun autre lieu sur cette carte."),
    el("p", { class: "aide-mini" }, "Rien de coché : le lieu est accessible dès que la carte est ouverte."));
  if ((z.texte || "").split("\n").some(l => /^\s*classe\s*\|/i.test(l))) {
    box.append(el("h4", {}, "Réponses proposées pour les questions « Classe d'un mot »"),
      el("div", { class: "cases" }, D.classes.map(n => {
        const c = el("input", { type: "checkbox", checked: (z.choix_classes || []).includes(n) });
        c.onchange = () => { z.choix_classes = c.checked ? [...(z.choix_classes || []), n] : z.choix_classes.filter(p => p !== n); majBarre(); };
        return el("label", {}, c, n);
      })), el("p", { class: "aide-mini" }, "Aucune case cochée : les 8 classes sont proposées. En début d'apprentissage, limitez à 3 ou 4 classes pour réduire la charge."));
  }
  const carteSel = el("select", {}, D.cartes.map(c => el("option", { value: c.id, selected: (z.carte || "village") === c.id }, nomCarte(c))));
  carteSel.onchange = () => { z.carte = carteSel.value; z.region = (D.cartes.find(c => c.id === z.carte) || {}).nom || z.region; majBarre(); };
  const notion = el("input", { value: z.notion || "", placeholder: "ex. : homophones a / à" }); notion.oninput = () => { z.notion = notion.value; majBarre(); };
  box.append(el("details", { class: "ct-avance" }, el("summary", {}, "Réglages avancés"),
    el("label", { class: "ct-champ" }, el("span", { class: "ct-lbl" }, "Carte où se trouve ce lieu"), carteSel, el("small", {}, "Pour déplacer le lieu sur une autre carte.")),
    el("label", { class: "ct-champ" }, el("span", { class: "ct-lbl" }, "Notion évaluée"), notion, el("small", {}, "Regroupe les réponses dans « Erreurs fréquentes » (questions à choix multiple et à écrire).")),
    el("p", { class: "aide-mini" }, "Identifiant interne : ", el("code", {}, z.id)),
    el("p", {}, el("button", { class: "btn danger", onclick: async () => {
      if (!(await Dialogue.confirmer("Supprimer définitivement le lieu « " + z.nom + " » et ses " + (verif ? verif.nb_questions : 0) + " questions ?\nLes résultats déjà obtenus par les élèves restent dans le journal."))) return;
      await api("/api/prof/zone/supprimer", { id: z.id }); zoneEditee = null; toast("Lieu supprimé."); recharger();
    } }, "Supprimer ce lieu"))));
}

// image et musique partent au serveur dès l'import : elles ne comptent pas comme « modification non enregistrée »
function majOrigineMedias(r) {
  if (!zoneOrigine) return;
  const o = JSON.parse(zoneOrigine);
  o.image = r.image || undefined; o.musique = r.musique || undefined;
  if (!r.image) zoneEditee.image = undefined;
  if (!r.musique) zoneEditee.musique = undefined;
  zoneOrigine = JSON.stringify(o);
}
/* ---- Apparence du monstre (image importée) et musique propre à la zone */
function blocApparence(z) {
  const box = el("div", { class: "apparence" });
  if (z.nouvelle) { box.append(el("p", { class: "aide" }, "Enregistrez d'abord la zone pour pouvoir lui donner une image et une musique.")); return box; }
  const msg = el("div", { style: "color:#e07a5f" });
  const envoyer = async (sorte, fichier, max) => {
    if (fichier.size > max) { msg.textContent = "Fichier trop gros."; return; }
    msg.textContent = "Envoi…";
    try {
      const r = await api("/api/prof/media", { zone: z.id, sorte, donnees: await lireBase64(fichier) });
      z.image = r.image; z.musique = r.musique; msg.textContent = "";
      const zd = D.zones.find(x => x.id === z.id); if (zd) { zd.image = r.image; zd.musique = r.musique; }
      majOrigineMedias(r); rendre();
    } catch (e) { msg.textContent = e.message; }
  };
  const retirer = async sorte => {
    if (!(await Dialogue.confirmer(sorte === "image" ? "Retirer l'image et revenir au monstre dessiné ?" : "Retirer la musique de cette zone ?"))) return;
    const r = await api("/api/prof/media", { zone: z.id, sorte, supprimer: true });
    z.image = r.image; z.musique = r.musique;
    const zd = D.zones.find(x => x.id === z.id); if (zd) { zd.image = r.image; zd.musique = r.musique; }
    majOrigineMedias(r); rendre();
  };
  const fImg = el("input", { type: "file", accept: "image/png,image/jpeg,image/gif,image/webp", style: "display:none" });
  fImg.onchange = () => fImg.files[0] && envoyer("image", fImg.files[0], 5 * 1024 * 1024);
  const fMus = el("input", { type: "file", accept: ".mp3,audio/mpeg", style: "display:none" });
  fMus.onchange = () => fMus.files[0] && envoyer("musique", fMus.files[0], 20 * 1024 * 1024);
  box.append(el("h4", {}, "Image importée et musique du combat"),
    el("div", { class: "apparence-grille" },
      el("div", {},
        el("p", {}, el("b", {}, "Image : "), z.image ? "image importée (elle remplace le monstre dessiné)." : "le dessin choisi ci-dessus."),
        el("p", {}, el("button", { class: "btn petit", onclick: () => fImg.click() }, z.image ? "Changer l'image…" : "Importer une image…"), " ",
          z.image ? el("button", { class: "btn petit danger", onclick: () => retirer("image") }, "Retirer l'image") : null),
        el("p", { class: "aide" }, "PNG à fond transparent conseillé (JPEG, GIF et WebP acceptés), 5 Mo maximum. Pour un beau rendu : au moins 512 px, dessin recadré au plus près, personnage de face ou tourné vers la gauche (le héros est à gauche). L'image apparaît en combat, sur la carte du monde et devant l'entrée du donjon. Utilisez des images libres de droits ou vos propres dessins (ou ceux des élèves !)."),
        el("p", {}, el("b", {}, "Musique : "), z.musique ? "musique propre à cette zone." : (estBossZ(z) ? "musique des boss" : "musique de combat") + " par défaut (Réglages → Sons)."),
        el("p", {}, el("button", { class: "btn petit", onclick: () => fMus.click() }, z.musique ? "Changer la musique…" : "Importer un MP3…"), " ",
          z.musique ? el("button", { class: "btn petit", onclick: () => new Audio("/medias/mus-" + z.id + "?v=" + z.musique.v).play() }, "▶ Écouter") : null, " ",
          z.musique ? el("button", { class: "btn petit danger", onclick: () => retirer("musique") }, "Retirer la musique") : null),
        msg, fImg, fMus)));
  return box;
}
function estBossZ(z) { return z.type === "boss" || z.type === "boss_lecon"; }

/* ---------------------------------------------------------------- RÉGLAGES */
/* ---- profil professeur : jouer sans fausser le suivi */
async function jouerEnProf() {
  if (typeof zoneSale === "function" && zoneSale() && !(await Dialogue.confirmer("Les modifications du lieu ouvert dans Contenu ne sont pas enregistrées. Les abandonner ?"))) return;
  try {
    const r = await api("/api/prof/jouer", {});
    sessionStorage.setItem("grimoire-jeton", r.jeton);
    if (typeof zoneEditee !== "undefined") zoneEditee = null;
    location.href = "/";
  } catch (e) { Dialogue.alerte(e.message); }
}
$("#btn-jouer-prof").addEventListener("click", jouerEnProf);

function blocProfilProf() {
  const pp = D.profil_prof;
  return el("div", { class: "panneau", style: "margin-bottom:12px" }, el("h3", {}, "🎮 Mon profil de jeu (professeur)"),
    el("p", {}, pp && pp.heros ? "Héros : " + pp.heros + " — niveau " + pp.niveau + ", " + pp.or + " or." : "Pas encore de héros : il se crée à la première entrée dans le jeu."),
    el("p", { class: "aide" }, "Pour tester le jeu, vérifier une carte avant de l'ouvrir aux élèves ou faire une démonstration au vidéoprojecteur. " +
      "Toutes les cartes et tous les lieux sont accessibles, sans délai après défaite, sans limite de tentatives ni temps de lecture imposé. " +
      "Vos réponses ne comptent ni dans le suivi, ni dans les erreurs fréquentes, ni dans le raid. Accès : bouton « 🎮 Jouer en professeur » en haut de cette page, " +
      "ou « 🔑 Professeur » en bas de l'écran de connexion du jeu (avec ce mot de passe)."),
    el("p", {}, el("button", { class: "btn principal", onclick: jouerEnProf }, "🎮 Jouer en professeur"), " ",
      el("button", { class: "btn danger", onclick: async () => {
        if (!(await Dialogue.confirmer("Remettre votre profil de jeu à zéro (XP, or, objets, victoires) ? Votre héros est gardé."))) return;
        await api("/api/prof/profil_prof/remise_a_zero", {}); recharger();
      } }, "Remettre mon profil à zéro")));
}

function vueReglages(v) {
  v.append(blocProfilProf());
  const p = D.config.punition, r = D.config.raid;
  const champs = [
    ["pv_eleve", "PV du héros au début de chaque combat"],
    ["degats_erreur", "PV perdus par erreur (réponse « J'hésite »)"],
    ["degats_erreur_sur", "PV perdus par erreur (réponse « Je suis sûr(e) »)"],
    ["degats_bonne_sur", "Dégâts infligés par bonne réponse « Je suis sûr(e) »"],
    ["degats_bonne_hesitant", "Dégâts infligés par bonne réponse « J'hésite »"],
    ["perte_or_pct", "Or perdu en cas de défaite (en %)"],
    ["perte_xp", "Part de l'XP du niveau en cours perdue en cas de défaite, en % (jamais de niveau perdu)"],
    ["delai_apres_defaite_min", "Temps de récupération après une défaite dans une zone (minutes)"],
    ["delai_min_reponse_s", "Temps de lecture minimal avant de pouvoir répondre (secondes)"],
  ];
  const inputs = {};
  const box = el("div", { class: "panneau" }, el("h3", {}, "Punition"),
    el("p", { class: "aide" }, "Ces points de vie valent pour les donjons ; les boss ont leur propre règle, ci-dessus. Avec les réglages par défaut, 4 à 5 erreurs font perdre un combat. Surveillez la colonne « Défaites d'affilée » : au-delà de 3, l'élève apprend surtout qu'il échoue."));
  champs.forEach(([k, lbl]) => { inputs[k] = el("input", { type: "number", min: 0, value: p[k] }); box.append(el("div", { class: "reglage" }, inputs[k], el("span", {}, lbl))); });
  const rc = D.config.recompenses || {};
  const champsRec = [
    ["base_donjon", "XP de base d'un monstre de donjon"], ["or_donjon", "Or gagné pour un donjon vaincu"],
    ["base_boss", "XP de base d'un boss (et du dragon de raid)"], ["or_boss", "Or gagné pour un boss vaincu"],
    ["base_gardien", "XP de base d'un gardien de chapitre"], ["or_gardien", "Or gagné pour un gardien de chapitre vaincu"],
    ["or_revision", "Or gagné une fois par jour pour la révision du jour terminée"],
    ["pct_rejouer", "Gain quand on rebat une zone déjà vaincue (en % du gain de la 1re victoire)"],
  ];
  const inputsRec = {};
  const boxRec = el("div", { class: "panneau", style: "margin-top:12px" }, el("h3", {}, "Récompenses"),
    el("p", { class: "aide" }, "Niveaux 1 à 100, de plus en plus longs à franchir (≈ 100 000 XP au niveau 100). Chaque monstre a un niveau (carte 1 : 2 à 9 ; carte 15 : 93 à 100). " +
      "L'XP d'une victoire vaut à peu près « base × niveau du monstre ÷ 5 », augmentée si le monstre est plus fort que le héros, réduite s'il est plus faible : " +
      "rester sur les premières cartes ne fait presque plus monter. Chaque bonne réponse rapporte un dixième de ce gain (un trentième si la question est déjà acquise). " +
      "Tous les 10 niveaux, l'élève reçoit une récompense de sa classe de héros. L'or sert à la boutique (objets, potions)."));
  champsRec.forEach(([k, lbl]) => { inputsRec[k] = el("input", { type: "number", min: 0, value: rc[k] }); boxRec.append(el("div", { class: "reglage" }, inputsRec[k], el("span", {}, lbl))); });
  const pvDonjon = el("input", { type: "number", min: 10, value: 100 });
  const carteLong = el("select", {}, [el("option", { value: "" }, "Toutes les cartes"), ...D.cartes.filter(c => c.point).map(c => el("option", { value: c.id }, nomCarte(c)))]);
  const calc = el("p", { class: "aide" });
  const majCalc = () => {
    const d = p.degats_bonne_sur || 20;
    calc.textContent = "Avec " + d + " dégâts par bonne réponse « sûr(e) » : un donjon tombe en " + Math.ceil(pvDonjon.value / d) + " bonnes réponses. Pour qu'un combat dure ses 20 questions, mettez " + (20 * d) + " PV.";
  };
  pvDonjon.oninput = majCalc; majCalc();
  const boxPv = el("div", { class: "panneau", style: "margin-top:12px" }, el("h3", {}, "Longueur des combats de donjon (PV des monstres)"),
    el("p", { class: "aide" }, "Chaque monstre a ses PV (modifiables zone par zone dans Contenu). Ici, vous les changez d'un coup pour toute une carte ou tout le jeu."),
    el("label", {}, "Appliquer à ", carteLong),
    el("div", { class: "reglage" }, pvDonjon, el("span", {}, "PV des donjons")), calc,
    el("button", { class: "btn", onclick: async () => {
      const ou = carteLong.value ? "la carte choisie" : "TOUTES les cartes";
      if (!(await Dialogue.confirmer("Appliquer " + pvDonjon.value + " PV aux donjons de " + ou + " ?"))) return;
      const r = await api("/api/prof/zones/pv", { carte: carteLong.value || null, pv_donjon: +pvDonjon.value });
      Dialogue.alerte(r.n + " zone(s) modifiée(s)."); recharger();
    } }, "Appliquer les PV"));
  const raidNom = el("input", { value: r.nom, style: "width:100%" });
  const raidPv = el("input", { type: "number", min: 1, value: r.pv_max });
  const raidActif = el("input", { type: "checkbox", checked: r.actif });
  const raidSeuil = el("input", { type: "number", min: 0, max: 90, value: r.seuil_pct ?? 20 });
  const raidOr = el("input", { type: "number", min: 0, max: 10000, value: r.bonus_or ?? 50 });
  const raidXp = el("input", { type: "number", min: 0, max: 10000, value: r.bonus_xp ?? 50 });
  const raidNbq = el("input", { type: "number", min: 3, max: 30, value: r.nb_questions ?? 10 });
  const mdp = el("input", { type: "password", placeholder: "laisser vide pour ne pas changer" });
  const bq = D.config.boutique || { coffres_actifs: true, prix_petit: 50, prix_gros: 100 };
  const cofActifs = el("input", { type: "checkbox", checked: bq.coffres_actifs });
  const prixPetit = el("input", { type: "number", min: 1, max: 10000, value: bq.prix_petit });
  const prixGros = el("input", { type: "number", min: 1, max: 10000, value: bq.prix_gros });
  const boxBoutique = el("div", { class: "panneau", style: "margin-top:12px" }, el("h3", {}, "Boutique du Magicien Berbra : coffres"),
    el("p", { class: "aide" }, "Petit coffre : 65 % commun, 27 % rare, 7 % épique, 1 % légendaire. Gros coffre : 55 % rare, 35 % épique, 10 % légendaire. " +
      "Ces chances sont affichées aux élèves. Un coffre ne donne jamais un objet déjà possédé. Les objets « récompenses » (maîtrise des notions, boss) n'y sont jamais : ils restent à mériter."),
    el("label", {}, cofActifs, " Coffres ouverts aux élèves"),
    el("div", { class: "reglage" }, prixPetit, el("span", {}, "Prix du petit coffre (or)")),
    el("div", { class: "reglage" }, prixGros, el("span", {}, "Prix du gros coffre (or)")));
  const pres = D.config.presence || { actif: true, paroles_actives: true };
  const presActif = el("input", { type: "checkbox", checked: pres.actif });
  const parActives = el("input", { type: "checkbox", checked: pres.paroles_actives });
  const parListe = el("textarea", { rows: 8, style: "width:100%", spellcheck: "true" }, (D.config.paroles || []).join("\n"));
  const boxPresence = el("div", { class: "panneau", style: "margin-top:12px" }, el("h3", {}, "Présence des camarades et paroles"),
    el("p", { class: "aide" }, "Les élèves voient, en transparence, les camarades de leur classe présents sur la même carte (le profil professeur voit tout le monde et apparaît en bleu). " +
      "Les fantômes ne bloquent pas le passage. Les élèves peuvent « parler » uniquement en choisissant une phrase de cette liste (bouton 💬 ou touche T) : aucune écriture libre. " +
      "Rien n'est enregistré : positions et bulles restent en mémoire quelques secondes."),
    el("label", { style: "display:block;margin:6px 0" }, presActif, " Voir les camarades sur la carte"),
    el("label", { style: "display:block;margin:6px 0" }, parActives, " Paroles (phrases au choix, une toutes les 3 secondes au plus)"),
    el("p", { class: "aide" }, "Une phrase par ligne, 60 caractères au plus, 20 phrases au plus. Les 9 premières ont un raccourci (touches 1 à 9)."),
    parListe);
  const progLin = el("input", { type: "checkbox", checked: D.config.progression_lineaire !== false });
  const boxProg = el("div", { class: "panneau", style: "margin-top:12px" }, el("h3", {}, "Progression entre les cartes"),
    el("label", { style: "display:block;margin:6px 0" }, progLin, " Progression linéaire : le point N+1 reste verrouillé tant que l'élève n'a pas vaincu le boss du point N"),
    el("p", { class: "aide" }, "S'ajoute à l'ouverture des cartes par classe : une carte doit être ouverte par vous ET déverrouillée par le boss précédent. " +
      "Pour un élève bloqué sur un boss alors que la classe avance, utilisez « Débloquer le point N » dans Suivi. Décoché : seules vos ouvertures comptent."));
  const rv = D.config.revision, bo = D.config.boss;
  const rvActif = el("input", { type: "checkbox", checked: rv.actif }), rvOblig = el("input", { type: "checkbox", checked: rv.obligatoire }), rvNb = el("input", { type: "number", min: 3, max: 20, value: rv.nb });
  const boxRev = el("div", { class: "panneau", style: "margin-top:12px" }, el("h3", {}, "Révision du jour"),
    el("p", { class: "aide" }, "À la connexion, l'élève revoit quelques questions arrivées à échéance, prises dans tous les points déjà étudiés et mélangées. Il n'y perd rien. " +
      "Une question réussie revient 2, 4, 7 puis 14 jours plus tard ; une question ratée, le lendemain. Réussir plusieurs fois le même jour ne compte qu'une fois : c'est l'intervalle qui fixe le souvenir."),
    el("label", { style: "display:block;margin:6px 0" }, rvActif, " Proposer la révision du jour"),
    el("label", { style: "display:block;margin:6px 0" }, rvOblig, " Les donjons et les boss restent fermés tant qu'elle n'est pas faite"),
    el("div", { class: "reglage" }, rvNb, el("span", {}, "questions par jour au plus (3 à 20)")));
  const boSeuil = el("input", { type: "number", min: 1, max: 40, value: bo.seuil }), boNb = el("input", { type: "number", min: 5, max: 40, value: bo.questions }), boAides = el("input", { type: "checkbox", checked: bo.aides });
  const boInfo = el("p", { class: "aide" });
  const majBo = () => { const p = Math.round(100 * boSeuil.value / boNb.value); boInfo.textContent = "Soit " + p + " % de réussite exigés. " +
    (p > 100 ? "Impossible : le seuil dépasse le nombre de questions." : p >= 90 ? "Très exigeant : une ou deux étourderies suffisent à échouer." : p < 70 ? "Trop bas pour prouver que le point est compris : avec des QCM à trois choix, un élève qui sait la moitié des réponses en réussit environ deux sur trois." : "Assez exigeant pour écarter la chance, sans échouer pour une étourderie."); };
  boSeuil.oninput = boNb.oninput = majBo; majBo();
  const boxBoss = el("div", { class: "panneau", style: "margin-top:12px" }, el("h3", {}, "Seuil de réussite des boss"),
    el("div", { class: "reglage" }, boSeuil, el("span", {}, "bonnes réponses exigées")), el("div", { class: "reglage" }, boNb, el("span", {}, "questions posées au plus")), boInfo,
    el("label", { style: "display:block;margin:6px 0" }, boAides, " Autoriser la potion et la compétence de classe face au boss (elles effacent une erreur : la mesure est moins fiable)"));
  const majPostes = el("input", { type: "checkbox", checked: D.config.maj_postes !== false });
  const boxMaj = el("div", { class: "panneau", style: "margin-top:12px" }, el("h3", {}, "Mise à jour des postes élèves"),
    el("label", { style: "display:block;margin:6px 0" }, majPostes, " Les postes élèves récupèrent automatiquement la version de ce poste (" + D.version + ")"),
    el("p", { class: "aide" }, "Quand un PC élève se connecte avec une version plus ancienne, il télécharge l'application depuis votre poste pendant que l'élève joue " +
      "(deux PC à la fois au plus, reprise si le Wi-Fi coupe, fichier vérifié), puis la nouvelle version démarre au lancement suivant. " +
      "Pour mettre la salle à jour : lancez la nouvelle version sur votre poste seulement, hébergez la partie, et laissez les élèves se connecter."),
    D.app && !D.app.disponible && D.app.raison === "sans-appimage" ? el("p", { class: "aide", style: "color:#e07a5f" },
      "Ce serveur n'a pas été lancé depuis l'AppImage (mode développement) : il ne peut pas distribuer l'application.") : null,
    tableauPostes(D.postes || [], D.version));
  v.append(boxRev, boxBoss, box, boxRec, boxPv, boxBoutique, boxPresence, boxProg, boxMaj,
    blocRaid(r, { raidNom, raidPv, raidActif, raidSeuil, raidOr, raidXp, raidNbq }),
    blocSons(),
    el("div", { class: "panneau", style: "margin-top:12px" }, el("h3", {}, "Mot de passe enseignant"), mdp),
    el("p", {}, el("button", { class: "btn principal", onclick: async () => {
      const punition = {}; for (const k in inputs) punition[k] = +inputs[k].value;
      try {
        const recompenses = {}; for (const k in inputsRec) recompenses[k] = +inputsRec[k].value;
        await api("/api/prof/config", { punition, recompenses, revision: { actif: rvActif.checked, obligatoire: rvOblig.checked, nb: +rvNb.value }, boss: { seuil: +boSeuil.value, questions: +boNb.value, aides: boAides.checked }, raid: { nom: raidNom.value, pv_max: +raidPv.value, actif: raidActif.checked, seuil_pct: +raidSeuil.value, bonus_or: +raidOr.value, bonus_xp: +raidXp.value, nb_questions: +raidNbq.value },
          boutique: { coffres_actifs: cofActifs.checked, prix_petit: +prixPetit.value, prix_gros: +prixGros.value },
          presence: { actif: presActif.checked, paroles_actives: parActives.checked }, progression_lineaire: progLin.checked, maj_postes: majPostes.checked, paroles: parListe.value.split("\n").map(t => t.trim()).filter(Boolean), mot_de_passe: mdp.value || undefined });
        Dialogue.alerte("Réglages enregistrés."); recharger();
      } catch (e) { Dialogue.alerte(e.message); }
    } }, "Enregistrer les réglages")));
}

/* ---- Postes vus par le serveur depuis son lancement : version et état de la mise à jour */
function tableauPostes(postes, version) {
  if (!postes.length) return el("p", { class: "aide" }, "Aucun poste élève ne s'est encore connecté depuis le lancement du serveur.");
  const ETATS = { verification: "vérification…", attente: "attend son tour", telechargement: "téléchargement en cours", prete: "nouvelle version prête (au prochain lancement)", "a-jour": "à jour", erreur: "échec, nouvel essai à la prochaine connexion" };
  const depuis = s => s < 90 ? "à l'instant" : s < 3600 ? "il y a " + Math.round(s / 60) + " min" : "il y a " + Math.round(s / 3600) + " h";
  return el("table", { class: "collection" }, el("tr", {}, el("th", {}, "Poste"), el("th", {}, "Version lancée"), el("th", {}, "Mise à jour"), el("th", {}, "Vu")),
    ...postes.map(p => el("tr", {}, el("td", {}, p.poste + " (" + p.ip + ")"),
      el("td", { style: p.version === version ? "" : "color:#e0a05f" }, p.version || "?"),
      el("td", {}, p.version === version ? "à jour" : (ETATS[p.etat] || p.etat)), el("td", {}, depuis(p.il_y_a)))));
}

/* ---- Raid de classe : siège, assaut, victoire collective ; image et musique du boss */
function blocRaid(r, ch) {
  const limite = r.seuil_pct ? r.pv_max - Math.ceil(r.pv_max * r.seuil_pct / 100) : r.pv_max;
  const phase = r.degats >= r.pv_max ? "vaincu" : r.degats >= limite ? "assaut" : "siege";
  const etat = { siege: "Siège en cours : " + r.degats + " / " + limite + " PV retirés avant l'apparition du boss.",
    assaut: "ASSAUT en cours : il reste " + (r.pv_max - r.degats) + " PV au boss. Les élèves voient le bouton « ⚔ Charger ! ».",
    vaincu: "Boss vaincu" + (r.vaincu_le ? " le " + r.vaincu_le : "") + (r.vainqueur ? " (coup final : " + r.vainqueur + ")" : "") + ". Remettez le raid à zéro pour en lancer un nouveau." }[phase];
  const msg = el("div", { style: "color:#e07a5f" });
  const media = async (sorte, fichier, supprimer) => {
    msg.textContent = supprimer ? "" : "Envoi…";
    try {
      const x = await api("/api/prof/media", supprimer ? { zone: "raid", sorte, supprimer: true } : { zone: "raid", sorte, donnees: await lireBase64(fichier) });
      D.config.raid.image = x.image; D.config.raid.musique = x.musique; msg.textContent = ""; rendre();
    } catch (e) { msg.textContent = e.message; }
  };
  const fImg = el("input", { type: "file", accept: "image/png,image/jpeg,image/gif,image/webp", style: "display:none" });
  fImg.onchange = () => { const f = fImg.files[0]; if (f) { if (f.size > 5 * 1024 * 1024) msg.textContent = "Image trop grosse (5 Mo maximum)."; else media("image", f); } };
  const fMus = el("input", { type: "file", accept: ".mp3,audio/mpeg", style: "display:none" });
  fMus.onchange = () => { const f = fMus.files[0]; if (f) { if (f.size > 20 * 1024 * 1024) msg.textContent = "Fichier trop gros (20 Mo maximum)."; else media("musique", f); } };
  const apercu = el("canvas", { style: "width:96px;height:96px;image-rendering:pixelated;background:#1a0c0c;border:1px solid #5a2a1a" });
  Sprites.peindreMonstreZone(apercu, { id: "raid", type: "raid", image: r.image, monstre: { type: "dragon", couleur: "#6e1010" } }, 1, null, () => {});
  const action = async (corps, question) => {
    if (!(await Dialogue.confirmer(question))) return;
    try { await api("/api/prof/config", { raid: corps }); recharger(); } catch (e) { Dialogue.alerte(e.message); }
  };
  return el("div", { class: "panneau", style: "margin-top:12px" }, el("h3", {}, "Raid de classe"),
    el("p", { class: "aide" }, "1. Le siège : chaque bonne réponse d'un élève, dans n'importe quel combat, retire 1 PV au boss collectif, jusqu'au seuil d'apparition. " +
      "2. L'assaut : le boss sort de son antre ; les élèves le chargent (questions mêlées des cartes ouvertes, 5 dégâts si sûr, 3 si hésitant, sans perte d'or ni d'XP) " +
      "et voient leurs camarades qui chargent en même temps. 3. La victoire : toute la classe reçoit le bonus. Les élèves sont prévenus à 75 %, 50 % et 25 % de PV, puis à l'apparition."),
    el("p", {}, el("b", {}, etat)),
    el("label", {}, "Nom du boss collectif ", ch.raidNom),
    el("div", { class: "reglage" }, ch.raidPv, el("span", {}, "PV du boss collectif")),
    el("div", { class: "reglage" }, ch.raidSeuil, el("span", {}, "Seuil d'apparition (% de PV restants ; 0 = pas d'assaut, le siège l'achève)")),
    el("div", { class: "reglage" }, ch.raidNbq, el("span", {}, "Questions par charge")),
    el("div", { class: "reglage" }, ch.raidOr, el("span", {}, "Bonus d'or pour chaque élève à la victoire")),
    el("div", { class: "reglage" }, ch.raidXp, el("span", {}, "Bonus d'XP pour chaque élève à la victoire")),
    el("label", {}, ch.raidActif, " Raid actif"),
    el("h4", {}, "Image et musique du combat de raid"),
    el("div", { style: "display:flex;gap:14px;align-items:center;flex-wrap:wrap" }, apercu,
      el("div", {},
        el("p", {}, el("b", {}, "Image : "), r.image ? "image importée." : "dragon dessiné par le jeu. Pour la grande vue du raid, une image d'au moins 512 px, fond transparent, rend bien mieux.",
          " ", el("button", { class: "btn petit", onclick: () => fImg.click() }, r.image ? "Changer…" : "Importer une image…"),
          r.image ? el("button", { class: "btn petit danger", onclick: () => media("image", null, true) }, "Retirer") : null),
        el("p", {}, el("b", {}, "Musique : "), r.musique ? "MP3 importé." : "musique des boss (Sons), à défaut musique de combat.",
          " ", el("button", { class: "btn petit", onclick: () => fMus.click() }, r.musique ? "Changer…" : "Importer un MP3…"),
          r.musique ? el("button", { class: "btn petit danger", onclick: () => media("musique", null, true) }, "Retirer") : null),
        msg, fImg, fMus)),
    el("p", {},
      phase === "siege" ? el("button", { class: "btn petit", onclick: () => action({ declencher_assaut: true }, "Faire sortir le boss maintenant ? Le siège s'arrête et l'assaut commence.") }, "⚔ Déclencher l'assaut maintenant") : null, " ",
      el("button", { class: "btn petit danger", onclick: () => action({ remettre_a_zero: true }, "Remettre le raid à zéro ? Un nouveau raid commence (PV pleins).") }, "Remettre à zéro")));
}

/* ---- Sons : dépôt des MP3 */
const SONS_LIBELLES = [
  ["menu", "Musique du menu", "Boucle jouée sur l'écran titre de l'application. Privilégiez une musique instrumentale."],
  ["clic", "Clic (onglets, boutons)", "Son très court (moins d'une demi-seconde)."],
  ["victoire", "Victoire", "Joué à la fin d'un combat gagné."],
  ["defaite", "Défaite", "Joué à la fin d'un combat perdu."],
  ["monde", "Musique d'exploration (par défaut)", "Boucle jouée pendant l'exploration des cartes qui n'ont pas leur propre musique (onglet Cartes)."],
  ["combat", "Musique de combat (donjons)", "Boucle jouée pendant les combats de donjon. Un donjon peut avoir sa propre musique (onglet Contenu)."],
  ["boutique", "Musique de la boutique", "Boucle jouée chez le Magicien Berbra. À défaut, la musique de la carte continue."],
  ["coffre", "Ouverture d'un coffre", "Son court joué quand un élève ouvre un coffre (roulement, grincement…)."],
  ["teleportation", "Téléportation", "Son court (environ 1 seconde) joué à chaque changement de carte : passage, table des cartes, retour au village. À défaut, un son synthétisé est joué."],
  ["boss", "Musique des boss", "Boucle jouée pendant les combats de boss, sauf si le boss a sa propre musique (onglet Contenu). À défaut, la musique de combat est utilisée."],
];
function lireBase64(fichier) {
  return new Promise((ok, ko) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(",")[1] || "");
    r.onerror = () => ko(new Error("lecture du fichier impossible"));
    r.readAsDataURL(fichier);
  });
}
function blocSons() {
  const box = el("div", { class: "panneau", style: "margin-top:12px" }, el("h3", {}, "Sons"),
    el("p", { class: "aide" }, "Déposez vos fichiers MP3 (20 Mo maximum chacun). Ils sont envoyés à tous les postes. " +
      "Chaque poste peut couper le son (menu Pause du jeu) et régler le volume (Paramètres de l'application). Casques recommandés."));
  const lignes = el("div", {});
  box.append(lignes);
  async function rendreLignes(sons) {
    lignes.innerHTML = "";
    SONS_LIBELLES.forEach(([nom, titre, aide]) => {
      const present = sons[nom];
      const entree = el("input", { type: "file", accept: ".mp3,audio/mpeg", style: "display:none" });
      const msg = el("span", { style: "color:#e07a5f" });
      entree.addEventListener("change", async () => {
        const f = entree.files[0]; if (!f) return;
        if (f.size > 20 * 1024 * 1024) { msg.textContent = "Fichier trop gros (20 Mo maximum)."; return; }
        msg.textContent = "Envoi…";
        try {
          const r = await api("/api/prof/son", { nom, donnees: await lireBase64(f) });
          await Son.recharger(); rendreLignes(r.sons);
        } catch (e) { msg.textContent = e.message; }
      });
      const taille = present ? (present.taille < 1048576 ? Math.ceil(present.taille / 1024) + " Ko" : (present.taille / 1048576).toFixed(1) + " Mo") : "";
      lignes.append(el("div", { class: "ligne-son" },
        el("div", { class: "ligne-son-titre" }, el("b", {}, titre), el("small", {}, aide)),
        el("span", { class: present ? "son-ok" : "son-absent" }, present ? "✔ " + taille : "— aucun fichier"),
        el("button", { class: "btn petit", onclick: () => entree.click() }, present ? "Remplacer…" : "Choisir un MP3…"),
        present ? el("button", { class: "btn petit", onclick: () => new Audio("/sons/" + nom + ".mp3?v=" + present.v).play() }, "▶ Écouter") : null,
        present ? el("button", { class: "btn petit danger", onclick: async () => {
          if (!(await Dialogue.confirmer("Supprimer le son « " + titre + " » ?"))) return;
          const r = await api("/api/prof/son", { nom, supprimer: true }); await Son.recharger(); rendreLignes(r.sons);
        } }, "Supprimer") : null,
        entree, msg));
    });
  }
  api("/api/sons").then(rendreLignes).catch(() => {});
  return box;
}

if (JETON) ouvrir().catch(() => { sessionStorage.removeItem("grimoire-prof"); location.reload(); });
