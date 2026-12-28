/* Donjons et Conjugaisons — client élève */
"use strict";

if (typeof Icones !== "undefined") Icones.observer(document.body);   // émojis → icônes pixel (même rendu sur tous les postes)
document.fonts && document.fonts.load("16px 'Pixelify Sans'").catch(() => {});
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

let JETON = sessionStorage.getItem("grimoire-jeton");
let ETAT = null;

async function api(chemin, corps) {
  const opts = { method: corps === undefined ? "GET" : "POST", headers: { "Content-Type": "application/json" } };
  if (JETON) opts.headers["X-Jeton"] = JETON;
  if (corps !== undefined) opts.body = JSON.stringify(corps);
  let rep;
  try { rep = await fetch(chemin, opts); }
  catch (e) { throw new Error("Impossible de joindre le serveur du professeur. Vérifie le réseau."); }
  const data = await rep.json().catch(() => ({}));
  if (rep.status === 401 && chemin !== "/api/connexion") { deconnexion(); throw new Error(data.erreur || "Session expirée"); }
  if (!rep.ok) { const err = new Error(data.erreur || "Erreur " + rep.status); err.code = rep.status; throw err; }
  return data;
}

function montrer(id) {
  if (id !== "boutique" && $("#ecran-boutique").classList.contains("actif")) Son.quitterBoutique();
  $$(".ecran").forEach(e => e.classList.toggle("actif", e.id === "ecran-" + id));
  document.body.classList.toggle("en-monde", id === "monde");
  if (id === "monde") Monde.demarrer(); else Monde.arreter();
  window.scrollTo(0, 0);
}

function majBourses() {
  if (!ETAT) return;
  $$(".bourse").forEach(b => b.textContent = "🪙 " + ETAT.eleve.or + " or   🧪 " + ETAT.eleve.potions);
}

function peindre(canvas, grille, echelle) { grille.peindre(canvas, echelle); }

const nomClasseHeros = c => (ETAT.classes[c] || { nom: c }).nom;

function texteCondition(cond) {
  if (!cond) return "";
  if (cond.or) return "à acheter : " + cond.or + " or";
  if (cond.coffre) return "dans les coffres du Magicien Berbra";
  if (cond.maitrise) return "maîtriser " + cond.maitrise + " notion" + (cond.maitrise > 1 ? "s" : "");
  if (cond.boss) { const z = ETAT.zones.find(z => z.id === cond.boss); return "vaincre « " + (z ? z.nom : cond.boss) + " »"; }
  if (cond.niveau && cond.classe) return "récompense " + nomClasseHeros(cond.classe) + " du niveau " + cond.niveau;
  if (cond.niveau) return "atteindre le niveau " + cond.niveau;
  return "";
}

/* ============================================================ CONNEXION */
/* Étape 1 : la classe (6e A, 6e B…) — étape 2 : le nom — étape 3 : le code.
   « groupe » = classe d'élèves ; le mot « classe » désigne déjà la classe du héros. */
let eleveChoisi = null, pin = "";
let ELEVES = [], GROUPES = [], groupeChoisi = null;   // groupeChoisi : nom de la classe, "" = sans classe, null = pas de choix
const SANS_CLASSE = "";

(function boutonMenu() {
  const app = window.grimoireApp;
  const b = $("#btn-connexion-menu");
  if (!app || !b) return;            // navigateur seul : pas de menu à rejoindre
  b.classList.remove("cache");
  b.addEventListener("click", () => { revoquerSessions(); app.menu(); });
})();
$("#btn-changer-classe").addEventListener("click", () => { groupeChoisi = null; afficherClasses(); });

/* Profil professeur : mot de passe de l'espace enseignant, puis le jeu sans verrou ni statistiques. */
let vueAvantProf = null;
function ouvrirBlocProf() {
  vueAvantProf = ["#liste-classes", "#liste-eleves", "#connexion-fil", "#bloc-pin"].filter(s => !$(s).classList.contains("cache"));
  vueAvantProf.forEach(s => $(s).classList.add("cache"));
  $("#btn-connexion-prof").classList.add("cache");
  $("#bloc-prof").classList.remove("cache");
  $("#prof-erreur").textContent = ""; $("#prof-mdp").value = ""; $("#prof-mdp").focus();
}
function fermerBlocProf() {
  $("#bloc-prof").classList.add("cache"); $("#btn-connexion-prof").classList.remove("cache");
  (vueAvantProf || ["#liste-eleves"]).forEach(s => $(s).classList.remove("cache"));
}
async function entrerProf() {
  try {
    const r = await api("/api/prof/jouer", { mot_de_passe: $("#prof-mdp").value });
    JETON = r.jeton; sessionStorage.setItem("grimoire-jeton", JETON);
    fermerBlocProf(); appliquerEtat(r.etat); demarrer();
  } catch (e) { $("#prof-erreur").textContent = e.message; $("#prof-mdp").select(); }
}
$("#btn-connexion-prof").addEventListener("click", ouvrirBlocProf);
$("#btn-prof-annuler").addEventListener("click", fermerBlocProf);
$("#btn-prof-entrer").addEventListener("click", entrerProf);
$("#prof-mdp").addEventListener("keydown", e => { if (e.key === "Enter") entrerProf(); else if (e.key === "Escape") fermerBlocProf(); });

function regrouper(eleves) {
  const parNom = new Map();
  for (const e of eleves) {
    const nom = e.classe || SANS_CLASSE;
    if (!parNom.has(nom)) parNom.set(nom, { nom, rang: e.classe ? (e.rang ?? 999) : 9999, eleves: [] });
    parNom.get(nom).eleves.push(e);
  }
  return [...parNom.values()].sort((a, b) => a.rang - b.rang || a.nom.localeCompare(b.nom, "fr"));
}

async function initConnexion() {
  montrer("connexion");
  $("#bloc-pin").classList.add("cache");
  $("#bloc-prof").classList.add("cache"); $("#btn-connexion-prof").classList.remove("cache");
  const liste = $("#liste-eleves");
  $("#liste-classes").classList.add("cache");
  $("#connexion-fil").classList.add("cache");
  liste.classList.remove("cache");
  liste.innerHTML = "Chargement…";
  try {
    ELEVES = await api("/api/eleves");
    GROUPES = regrouper(ELEVES);
  } catch (e) { liste.innerHTML = ""; liste.append(el("p", { class: "erreur" }, e.message)); return; }
  // La classe choisie reste mémorisée le temps de la séance (retour après déconnexion).
  if (groupeChoisi == null) groupeChoisi = sessionStorage.getItem("grimoire-classe");
  if (groupeChoisi != null && !GROUPES.some(g => g.nom === groupeChoisi)) groupeChoisi = null;
  if (GROUPES.length <= 1) { groupeChoisi = GROUPES.length ? GROUPES[0].nom : null; afficherNoms(); }
  else if (groupeChoisi != null) afficherNoms();
  else afficherClasses();
}

function afficherClasses() {
  sessionStorage.removeItem("grimoire-classe");
  $("#bloc-pin").classList.add("cache");
  $("#liste-eleves").classList.add("cache");
  $("#connexion-fil").classList.add("cache");
  $("#connexion-consigne").textContent = "Choisis ta classe";
  const box = $("#liste-classes");
  box.innerHTML = "";
  box.classList.remove("cache");
  for (const g of GROUPES) {
    box.append(el("button", { class: g.nom ? "" : "sans-classe", onclick: () => choisirClasse(g.nom) },
      el("span", { class: "nom-classe" }, g.nom || "Élèves sans classe"),
      el("small", {}, g.eleves.length + " élève" + (g.eleves.length > 1 ? "s" : ""))));
  }
}

function choisirClasse(nom) {
  groupeChoisi = nom;
  sessionStorage.setItem("grimoire-classe", nom);
  afficherNoms();
}

function afficherNoms() {
  const liste = $("#liste-eleves");
  $("#bloc-pin").classList.add("cache");
  $("#liste-classes").classList.add("cache");
  liste.classList.remove("cache");
  liste.innerHTML = "";
  $("#connexion-consigne").textContent = "Choisis ton nom d'aventurier";
  const fil = $("#connexion-fil");
  if (GROUPES.length > 1) {
    fil.classList.remove("cache");
    $("#connexion-classe").textContent = groupeChoisi ? "Classe : " + groupeChoisi : "Élèves sans classe";
  } else fil.classList.add("cache");
  if (!ELEVES.length) { liste.append(el("p", { class: "aide" }, "Aucun élève inscrit. Le professeur doit d'abord créer la liste de la classe.")); return; }
  const g = GROUPES.find(g => g.nom === groupeChoisi) || GROUPES[0];
  g.eleves.forEach(e => liste.append(el("button", { onclick: () => choisirEleve(e) }, e.pseudo)));
}

function choisirEleve(e) {
  eleveChoisi = e; pin = "";
  $("#pin-pseudo").textContent = e.pseudo;
  $("#pin-erreur").textContent = "";
  $("#liste-eleves").classList.add("cache");
  $("#connexion-fil").classList.add("cache");
  $("#bloc-pin").classList.remove("cache");
  majPin();
}

function majPin() { $$(".pin-points span").forEach((s, i) => s.classList.toggle("plein", i < pin.length)); }

$$(".pave button").forEach(b => b.addEventListener("click", () => toucheePin(b.dataset.k || b.textContent)));
document.addEventListener("keydown", ev => {
  if (!$("#ecran-connexion").classList.contains("actif")) return;
  if (!$("#bloc-prof").classList.contains("cache")) return;
  if ($("#bloc-pin").classList.contains("cache")) {
    // Échap sur la liste des noms : retour au choix de la classe
    if (ev.key === "Escape" && GROUPES.length > 1 && !$("#liste-eleves").classList.contains("cache")) { groupeChoisi = null; afficherClasses(); }
    return;
  }
  if (/^[0-9]$/.test(ev.key)) toucheePin(ev.key);
  else if (ev.key === "Backspace") toucheePin("retour");
  else if (ev.key === "Escape") toucheePin("annuler");
});

async function toucheePin(k) {
  if (k === "annuler") { pin = ""; afficherNoms(); return; }   // retour à la liste de SA classe
  if (k === "retour") { pin = pin.slice(0, -1); majPin(); return; }
  if (pin.length >= 4) return;
  pin += k; majPin();
  if (pin.length === 4) {
    try {
      const r = await api("/api/connexion", { id: eleveChoisi.id, pin });
      JETON = r.jeton; sessionStorage.setItem("grimoire-jeton", JETON);
      appliquerEtat(r.etat);
      demarrer();
    } catch (e) { $("#pin-erreur").textContent = e.message; pin = ""; majPin(); }
  }
}

// Ferme les sessions de cet onglet, côté serveur aussi : la session de jeu et, s'il y en a une,
// la session enseignant (profil prof). Après un retour au menu, le mot de passe est redemandé.
function revoquerSessions() {
  const jetonProf = sessionStorage.getItem("grimoire-prof");
  if (JETON || jetonProf) {
    const h = { "Content-Type": "application/json" };
    if (JETON) h["X-Jeton"] = JETON;
    fetch("/api/deconnexion", { method: "POST", headers: h, body: JSON.stringify({ jeton_prof: jetonProf || "" }), keepalive: true }).catch(() => {});
  }
  sessionStorage.removeItem("grimoire-jeton"); sessionStorage.removeItem("grimoire-prof");
}

function deconnexion() {
  revoquerSessions();
  JETON = null; ETAT = null; Monde.arreter();
  document.body.classList.remove("mode-prof"); $("#bandeau-prof").classList.add("cache");
  document.body.classList.remove("aere", "police-classique");
  initConnexion();
}

function effetsReduits() { return localStorage.getItem("grimoire-effets-" + ETAT.eleve.id) === "reduits"; }
function appliquerEtat(etat) {
  ETAT = etat;
  const prof = !!(ETAT.eleve && ETAT.eleve.prof);
  document.body.classList.toggle("mode-prof", prof);
  $("#bandeau-prof").classList.toggle("cache", !prof);
  document.body.classList.toggle("aere", localStorage.getItem("grimoire-aere-" + ETAT.eleve.id) === "1");
  document.body.classList.toggle("police-classique", localStorage.getItem("grimoire-police-" + ETAT.eleve.id) === "classique");
  Arene.effetsReduits(effetsReduits()); Monde.effetsReduits(effetsReduits() || Arene.estReduit());
  majBourses();
  const parler = !!(ETAT.presence && ETAT.presence.paroles && ETAT.presence.paroles.length);
  $("#btn-parler").classList.toggle("cache", !parler);
  if (!parler) $("#menu-paroles").classList.add("cache");
  if (ETAT.presence && !ETAT.presence.actif) Monde.majAutres([]);
}

/* ============================================================ PRÉSENCE DES CAMARADES ET PAROLES
   Toutes les 0,8 s, la position du héros part au serveur, qui renvoie les camarades de la même classe sur la même carte.
   Les paroles sont choisies dans la liste de l'enseignant : pas d'écriture libre. */
let suiviPresence = null, envoiPresence = false;
function demarrerPresence() {
  if (suiviPresence) return;
  suiviPresence = setInterval(async () => {
    if (!JETON || !ETAT || !ETAT.presence || !ETAT.presence.actif || envoiPresence) return;
    if (!$("#ecran-monde").classList.contains("actif")) return;
    const pos = Monde.position(); if (!pos) return;
    envoiPresence = true;
    try { const r = await api("/api/presence", pos); Monde.majAutres(r.autres); }
    catch (e) { /* réseau faible : on réessaiera */ }
    finally { envoiPresence = false; }
  }, 800);
}
function ouvrirParoles() {
  const m = $("#menu-paroles");
  if (!m.classList.contains("cache")) { m.classList.add("cache"); return; }
  const paroles = (ETAT.presence && ETAT.presence.paroles) || [];
  if (!paroles.length) return;
  m.innerHTML = "";
  m.append(el("div", { class: "titre-paroles" }, "💬 Dire à tes camarades (touches 1 à 9)"));
  paroles.forEach((t, i) => m.append(el("button", { class: "btn petit", onclick: () => dire(i) }, (i < 9 ? (i + 1) + ". " : "") + t)));
  m.classList.remove("cache");
}
async function dire(i) {
  const m = $("#menu-paroles");
  try { const r = await api("/api/parole", { i }); Monde.bulle(r.texte); m.classList.add("cache"); }
  catch (e) {
    const x = el("div", { class: "erreur" }, e.message); m.append(x);
    setTimeout(() => { x.remove(); }, 1800);
  }
}
window.addEventListener("keydown", ev => {   // phase de capture : passe avant le clavier du monde
  if (!$("#ecran-monde").classList.contains("actif") || ["INPUT", "TEXTAREA"].includes(ev.target.tagName) || !$("#modale").classList.contains("cache")) return;
  const ouvert = !$("#menu-paroles").classList.contains("cache");
  if (ev.key === "t" || ev.key === "T") { ev.preventDefault(); ouvrirParoles(); }
  else if (ouvert && /^[1-9]$/.test(ev.key) && +ev.key <= ((ETAT.presence && ETAT.presence.paroles) || []).length) { ev.preventDefault(); dire(+ev.key - 1); }
  else if (ouvert && ev.key === "Escape") { ev.preventDefault(); ev.stopImmediatePropagation(); $("#menu-paroles").classList.add("cache"); }
}, true);

function demarrer() {
  demarrerPresence();
  if (!ETAT.eleve.heros) ouvrirVestiaire(true);
  else rendreCarte();
}

$$("[data-vers]").forEach(b => b.addEventListener("click", () => {
  const v = b.dataset.vers;
  if (v === "carte") rendreCarte();
  else if (v === "liste") rendreListeZones();
  else if (v === "boutique") rendreBoutique();
  else if (v === "grimoire") rendreGrimoire();
  else if (v === "vestiaire") ouvrirVestiaire(false);
}));

/* ============================================================ MONDE OUVERT */
async function rafraichir() { appliquerEtat(await api("/api/etat")); }

Monde.init($("#canvas-monde"), {
  onProche(o) {
    const inv = $("#invite");
    if (!o) { inv.classList.add("cache"); return; }
    let txt = "<b class=\"pour-clavier\">E</b><i class=\"bt pour-manette\" data-b=\"✕\"></i> : " + (o.genre === "zone" ? "entrer dans « " + o.nom + " »"
      : o.genre === "village" ? ({ pnj: "parler à ", maison: "entrer : ", objet: "examiner : " }[o.obj.type] || "") + o.obj.nom + (o.obj.fait ? " ✓" : " ❗")
      : o.nom);
    if (o.genre === "zone") {
      const s = o.obj.zone.statut;
      if (s.verrouillee) txt = "🔒 " + o.nom + " — scellé";
      else if (s.rappels) txt += " · ⟳ " + s.rappels + " rappel(s)";
    }
    inv.innerHTML = txt; inv.classList.remove("cache");
  },
  onZone(z) { entrerCombat(z); },
  onVillage(it) { ouvrirInteraction(it); },
  onScelle(c) {
    if (c.verrou) { afficherMessage("🔒 Passage verrouillé", (c.point ? "Point " + c.point + " — " + c.lecon + ". " : "") + c.verrou +
      " Chaque point s'appuie sur le précédent : maîtrise-le d'abord."); return; }
    afficherMessage("🔒 Passage scellé", (c.point ? "Point " + c.point + " — " + c.lecon + ". " : "") +
      "Cette carte est encore scellée : ton professeur l'ouvrira quand la classe aura étudié cette leçon. En attendant, entraîne-toi sur les cartes ouvertes.");
  },
  onPnj(id) {
    if (id === "memo") { const c = Monde.carteCourante(), cc = (ETAT.cartes || []).find(x => x.id === c.id) || c; ouvrirLecon(cc); return; }
    if (id === "boutique") rendreBoutique();
    else if (id === "vestiaire") ouvrirVestiaire(false);
    else if (id === "grimoire") rendreGrimoire();
    else if (id === "carte") rendreListeZones();
  },
  onPause: ouvrirPause,
});

/* ============================================================ VILLAGE : PARLER, ENTRER, TOUCHER */
let dialogue = null;   // { it, pages, i, anim, touche }
function sonInteraction(it) {
  if (it.son === "mp3" && it.son_v) Son.jouerUrl("/medias/vil-" + it.id + "?v=" + it.son_v);
  else if (it.son) Son.bruitage(it.son);
}
function fermerDialogue() {
  if (!dialogue) return;
  cancelAnimationFrame(dialogue.anim); document.removeEventListener("keydown", dialogue.touche, true); Son.arreterVoix();
  $("#modale-contenu").classList.remove("modale-village");
  dialogue = null; fermerModale();
}
function ouvrirInteraction(it) {
  const maison = it.type === "maison";
  const pages = String(it.texte || "").split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
  const c = $("#modale-contenu"); c.className = "panneau modale-contenu modale-village"; c.innerHTML = "";
  const scene = el("canvas", { class: maison ? "vil-interieur" : "vil-portrait", width: maison ? 128 : 16, height: maison ? 80 : 24 });
  const titre = el("h2", {}, (maison ? "🏠 " : it.type === "objet" ? "🔎 " : "💬 ") + it.nom);
  const bulle = el("div", { class: "vil-bulle", "aria-live": "polite" });
  const bas = el("div", { class: "actions-bas" });
  c.append(titre, el("div", { class: "vil-scene" }, scene), bulle, bas);
  dialogue = { it, pages, i: 0, anim: 0, touche: null };
  // la scène est animée : flammes de l'intérieur, l'occupant qui respire
  const ctx = scene.getContext("2d"), t0 = performance.now();
  const dessiner = () => {
    if (!dialogue) return;
    const t = (performance.now() - t0) / 1000;
    if (maison) ctx.drawImage(Village.interieur(it.interieur, it.apparence, effetsReduits() ? 0 : t), 0, 0);
    else { ctx.clearRect(0, 0, 16, 24); ctx.drawImage(it.type === "objet" ? Village.objet(it.apparence) : Village.personnage(it.apparence), 0, 0); }
    if (maison && !effetsReduits()) dialogue.anim = requestAnimationFrame(dessiner);
  };
  dessiner();
  if (maison) { Son.bruitage("porte"); if (it.son && it.son !== "porte") setTimeout(() => dialogue && dialogue.it === it && sonInteraction(it), 900); }
  else sonInteraction(it);

  const bouton = (txt, f, principal = true) => el("button", { class: "btn " + (principal ? "principal" : "secondaire"), onclick: f }, txt);
  const fin = maison ? "🚪 Sortir de la maison" : it.type === "objet" ? "Continuer" : "Au revoir !";
  const terminer = async (reponse) => {
    try {
      const corps = { id: it.id }; if (reponse !== undefined) corps.reponse = reponse;
      const res = await api("/api/village/interagir", corps);
      appliquerEtat(res.etat); Monde.charger(ETAT);
      return res;
    } catch (e) { bulle.append(el("p", { class: "erreur" }, e.message)); return null; }
  };
  const recompense = res => {
    if (res && res.gain > 0) { Son.bruitage("piece"); bulle.append(el("p", { class: "vil-gain" }, "🪙 +" + res.gain + " or : bien joué, une découverte de plus !")); }
    else if (res && res.deja) bulle.append(el("p", { class: "vil-deja" }, "✓ Tu avais déjà fait cette découverte."));
  };
  const montrerFin = (res) => {
    bas.innerHTML = ""; recompense(res);
    bas.append(bouton(fin, fermerDialogue));
  };
  const poserQuestion = () => {
    const q = it.question;
    bulle.innerHTML = ""; bas.innerHTML = "";
    bulle.append(el("p", { class: "vil-question" }, boutonVoix(q.voix), "❓ " + q.enonce)); lireAuto(q.voix);
    if (it.perte > 0 || (it.or > 0 && !it.fait)) bulle.append(el("p", { class: "vil-enjeu" },
      (it.or > 0 && !it.fait ? "Bonne réponse : +" + it.or + " or. " : "") + (it.perte > 0 ? "Attention : chaque erreur te coûte " + it.perte + " or." : "")));
    const choix = el("div", { class: "vil-choix" });
    q.choix.forEach((txt, k) => {
      const b = el("button", { class: "btn", title: "Touche " + (k + 1) }, el("kbd", {}, String(k + 1)), " " + txt);
      b.onclick = async () => {
        choix.querySelectorAll("button").forEach(x => x.disabled = true);
        const res = await terminer(txt); if (!res) { choix.querySelectorAll("button").forEach(x => x.disabled = false); return; }
        if (res.ok) {
          b.classList.add("bon");
          bulle.append(el("p", { class: "vil-bravo" }, "✔ Bonne réponse !" + (res.explication ? " " + res.explication : "")));
          montrerFin(res);
        } else {
          b.classList.add("faux"); Son.jouer("defaite");
          bulle.querySelectorAll(".vil-rate").forEach(x => x.remove());
          bulle.append(el("p", { class: "vil-rate" }, "✘ Pas tout à fait." + (res.perte > 0 ? " Tu perds " + res.perte + " or." : "") +
            " Relis la question et essaie une autre réponse."));
          choix.querySelectorAll("button").forEach(x => { if (!x.classList.contains("faux")) x.disabled = false; });
        }
      };
      choix.append(b);
    });
    bulle.append(choix);
    bas.append(bouton("Plus tard", fermerDialogue, false));
  };
  const montrerPage = async () => {
    bulle.innerHTML = ""; bas.innerHTML = "";
    const v = (it.voix || [])[dialogue.i];
    bulle.append(el("p", {}, boutonVoix(v), pages[dialogue.i] || "")); lireAuto(v);
    if (pages.length > 1) bulle.append(el("small", { class: "vil-pages" }, (dialogue.i + 1) + " / " + pages.length));
    if (dialogue.i < pages.length - 1) { bas.append(bouton("Suite ▸", () => { dialogue.i++; montrerPage(); })); return; }
    if (it.question) { bas.append(bouton("Répondre ▸", poserQuestion)); return; }
    montrerFin(await terminer());
  };
  // au clavier comme dans le monde : E, Entrée ou Espace pour avancer ; 1 à 4 pour répondre
  dialogue.touche = ev => {
    if (!dialogue || ev.repeat || $("#modale").classList.contains("cache")) return;
    const n = parseInt(ev.key, 10);
    if (n >= 1 && n <= 4) { const b = c.querySelectorAll(".vil-choix button")[n - 1]; if (b && !b.disabled) { ev.preventDefault(); b.click(); } return; }
    if (["e", "E", "Enter", " "].includes(ev.key)) { const b = bas.querySelector(".btn.principal"); if (b) { ev.preventDefault(); ev.stopPropagation(); b.click(); } }
    else if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); fermerDialogue(); }
  };
  document.addEventListener("keydown", dialogue.touche, true);
  montrerPage();
  ouvrirModale();
}

async function rendreCarte(recharger = true) {
  if (recharger) { try { await rafraichir(); } catch (e) { Dialogue.alerte(e.message); return; } }
  const e = ETAT.eleve, h = e.heros;
  Sprites.dessinerAvatar(h.avatar, ETAT.palettes).peindre($("#mini-avatar"), 3, [14, 12, 32, 40]);   // portrait
  $("#carte-nom").textContent = h.nom;
  $("#carte-niveau").textContent = ETAT.classes[h.classe].nom + " · niv. " + e.niveau + " · " + e.nb_maitrise + "/8 notions";
  const ni = e.niveau_info;
  if (ni.suivant == null) { $("#jauge-xp").style.width = "100%"; $("#txt-xp").textContent = "Niveau maximum !"; }
  else {
    const fait = e.xp - ni.debut, total = ni.suivant - ni.debut;
    $("#jauge-xp").style.width = Math.floor(100 * fait / total) + "%";
    $("#txt-xp").textContent = fait + " / " + total + " XP";
  }
  const r = ETAT.raid, rm = $("#raid-mini");
  rm.classList.toggle("cache", !r.actif);
  rm.innerHTML = "";
  if (r.actif) {
    rm.append(el("small", {}, (r.phase === "assaut" ? "⚔ Assaut : " : r.phase === "vaincu" ? "👑 Vaincu : " : "Raid : ") + r.nom), jaugeRaid(r, "jauge raid-j"));
    if (r.phase === "assaut") rm.append(el("button", { class: "btn petit principal assaut", onclick: confirmerRaid }, "⚔ Charger !"));
    rm.title = texteRaid(r);
  }
  const rv = ETAT.revision, br = $("#btn-revision");
  br.classList.toggle("cache", !rv.n); br.classList.toggle("principal", rv.a_faire);
  br.textContent = "⟳ Révision (" + rv.n + ")";
  Monde.charger(ETAT);
  montrer("monde");
  verifierRaid();
  if (rv.a_faire && !revisionProposee && $("#modale").classList.contains("cache")) proposerRevision();
}

/* ============================================================ RÉVISION DU JOUR
   Les questions arrivées à échéance, tous points mêlés. Proposée à la connexion ; si l'enseignant l'a rendue
   obligatoire, les donjons attendent qu'elle soit faite. On n'y perd rien : on s'y souvient. */
let revisionProposee = false;
const zoneRevision = () => ({ id: "revision", type: "revision", nom: "Révision du jour", carte: "village", statut: {},
  monstre: { type: "spectre", couleur: "#7f8fd6", nom: "L'Ombre de l'Oubli" } });
function proposerRevision(avant) {
  revisionProposee = true;
  const rv = ETAT.revision, c = $("#modale-contenu"), cv = el("canvas"), z = zoneRevision(), s = rv.n > 1 ? "s" : "";
  Sprites.peindreMonstreZone(cv, z, 4);
  c.className = "panneau modale-contenu"; c.innerHTML = "";
  c.append(cv, el("h2", {}, "⟳ Révision du jour"),
    avant ? el("p", { class: "gros" }, avant) : "",
    el("p", { class: "gros" }, rv.n + " question" + s + " à revoir, prise" + s + " dans les points que tu as déjà étudiés."),
    el("div", { class: "aide", style: "text-align:left" },
      el("div", {}, "• Ton cerveau oublie ce qu'il ne revoit pas. Retrouver une réponse juste avant de l'oublier, c'est ce qui la fixe."),
      el("div", {}, "• Ici, tu ne perds ni vie, ni or, ni expérience. Une question ratée revient une fois à la fin."),
      rv.prime ? el("div", {}, "• Révision terminée : +" + rv.prime + " or.") : null,
      rv.obligatoire ? el("div", {}, "• Les donjons s'ouvriront ensuite.") : null),
    el("div", { class: "actions-bas" }, el("button", { class: "btn secondaire", "data-retour": true, onclick: () => { fermerModale(); } }, "Plus tard"),
      el("button", { class: "btn principal", onclick: () => { fermerModale(); entrerCombat(z); } }, "⟳ Commencer")));
  ouvrirModale();
}
$("#btn-revision").addEventListener("click", () => proposerRevision());

function afficherMessage(titre, texte, voixUrl) {
  const c = $("#modale-contenu"); c.className = "panneau modale-contenu"; c.innerHTML = "";
  c.append(el("h2", {}, titre), el("p", { class: "memo" }, boutonVoix(voixUrl), texte),
    el("button", { class: "btn principal", "data-retour": true, onclick: () => { Son.arreterVoix(); fermerModale(); } }, "Compris"));
  ouvrirModale(); lireAuto(voixUrl);
}

/* ============================================================ LEÇON COMPLÈTE (stèle du savoir) */
// Les diapositives du cours (outils/lecons_pptx.py) : une page par diapositive, flèches ◀ ▶ ou ← →.
let indexLecons = null, toucheLecon = null;
async function lecons() {
  if (indexLecons) return indexLecons;
  try { const r = await fetch("/lecons/index.json"); indexLecons = r.ok ? await r.json() : {}; }
  catch (e) { indexLecons = {}; }
  return indexLecons;
}
function fermerLecon() {
  if (toucheLecon) { document.removeEventListener("keydown", toucheLecon, true); toucheLecon = null; }
  Son.arreterVoix(); fermerModale();
}
async function ouvrirLecon(c) {
  const L = (await lecons())[c.id];
  if (!L || !L.pages || !L.pages.length) { afficherMessage("📜 " + (c.lecon || c.nom), c.memo, c.memo_voix); return; }
  const n = L.pages.length, cle = "grimoire-lecon-" + (ETAT.eleve ? ETAT.eleve.id : "x") + "-" + c.id;
  let i = parseInt(localStorage.getItem(cle) || "0", 10);
  if (!(i >= 0 && i < n - 1)) i = 0;   // leçon finie la dernière fois : on repart du début
  const url = p => "/lecons/" + c.id + "/" + p.f + "?v=" + p.v;
  const box = $("#modale-contenu"); box.className = "panneau modale-contenu modale-lecon"; box.innerHTML = "";
  const img = el("img", { class: "page-lecon", alt: "" }), num = el("span", { class: "num-page" });
  const prec = el("button", { class: "btn secondaire", type: "button", "aria-label": "Page précédente", onclick: () => aller(i - 1) }, "◀ Précédente");
  const suiv = el("button", { class: "btn principal", type: "button", onclick: () => (i >= n - 1 ? fermerLecon() : aller(i + 1)) });
  const memo = c.memo ? el("details", { class: "memo-lecon" }, el("summary", {}, "📜 À retenir"), el("p", { class: "memo" }, boutonVoix(c.memo_voix), c.memo)) : null;
  function aller(j) {
    if (j < 0 || j >= n) return;
    i = j; const p = L.pages[i];
    img.src = url(p); img.alt = p.texte || ("Page " + (i + 1));
    num.textContent = "Page " + (i + 1) + " / " + n;
    prec.disabled = i === 0;
    suiv.textContent = i >= n - 1 ? "✔ Fermer" : "Suivante ▶";
    localStorage.setItem(cle, String(i));
    if (i + 1 < n) new Image().src = url(L.pages[i + 1]);   // page suivante déjà prête
  }
  box.append(el("h2", {}, "📖 " + (L.titre || c.lecon || c.nom)), img,
    el("div", { class: "nav-lecon" }, prec, num, suiv), memo);
  toucheLecon = ev => {
    if ($("#modale").classList.contains("cache")) return;
    if (ev.key === "ArrowRight") { ev.preventDefault(); ev.stopPropagation(); aller(i + 1); }
    else if (ev.key === "ArrowLeft") { ev.preventDefault(); ev.stopPropagation(); aller(i - 1); }
    else if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); fermerLecon(); }
  };
  document.addEventListener("keydown", toucheLecon, true);
  aller(i); ouvrirModale();
}

/* ============================================================ LECTURE À VOIX HAUTE */
// 🔊 à côté d'un texte que l'enseignant a enregistré ; touche L pour l'écouter ; lecture automatique au choix de l'élève.
const lectureAuto = () => !!(ETAT && ETAT.eleve && localStorage.getItem("grimoire-voix-" + ETAT.eleve.id) === "1");
function boutonVoix(url) {
  if (!url) return null;
  return el("button", { class: "btn-voix", type: "button", title: "Écouter (touche L)", "aria-label": "Écouter ce texte",
    onclick: ev => { ev.stopPropagation(); Son.voix(url); } }, "🔊");
}
function lireAuto(url) { if (url && lectureAuto()) Son.voix(url); else Son.arreterVoix(); }
document.addEventListener("keydown", ev => {
  if (ev.key !== "l" && ev.key !== "L") return;
  if (ev.target && (ev.target.tagName === "INPUT" || ev.target.tagName === "TEXTAREA")) return;
  const b = $$(".btn-voix").find(x => x.offsetParent !== null);
  if (b) { ev.preventDefault(); b.click(); }
});

let carteChoisie = null;
function rendreListeZones() {
  montrer("carte"); majBourses();
  const r = ETAT.raid, raid = $("#raid");
  raid.classList.toggle("cache", !r.actif);
  raid.classList.toggle("en-assaut", r.phase === "assaut");
  if (r.actif) {
    raid.innerHTML = "";
    const cv = el("canvas");
    Sprites.peindreMonstreZone(cv, zoneRaid(), 3);
    raid.append(cv, el("div", { class: "info" },
      el("b", {}, "Raid de classe : " + r.nom), jaugeRaid(r, "jauge"), el("small", {}, texteRaid(r))),
      ...(r.phase === "assaut" ? [el("button", { class: "btn principal", onclick: confirmerRaid }, "⚔ Charger !")] : []));
  }
  const regions = $("#regions"); regions.innerHTML = "";
  const ici = Monde.carteCourante();
  if (!carteChoisie || !ETAT.cartes.some(c => c.id === carteChoisie)) carteChoisie = ici ? ici.id : "village";
  // grille du monde
  const grille = el("div", { class: "grille-monde" });
  ETAT.cartes.slice().sort((a, b) => a.gy - b.gy || a.gx - b.gx).forEach(c => {
    const zs = ETAT.zones.filter(z => z.carte === c.id);
    const donjons = zs.filter(z => !estBossZ(z)), boss = zs.filter(estBossZ);
    const faits = donjons.filter(z => z.statut.victoires > 0).length;
    const bossOk = boss.length && boss.every(z => z.statut.victoires > 0);
    const ouverte = c.ouverte || c.id === "village";
    grille.append(el("button", {
      class: "case-monde biome-" + c.biome + (ouverte ? "" : " scellee") + (c.id === carteChoisie ? " choisie" : "") + (ici && ici.id === c.id ? " ici" : ""),
      style: "grid-column:" + (c.gx + 1) + ";grid-row:" + (c.gy + 1),
      onclick: () => { carteChoisie = c.id; rendreListeZones(); },
    }, el("div", { class: "num" }, c.point ? c.point : "⌂"), el("div", { class: "titre" }, c.point ? c.lecon : c.nom),
      el("div", { class: "etat" }, c.verrou ? "🔒 boss du point " + (c.point - 1) + " à vaincre" : !ouverte ? "🔒 scellée" : c.point ? (bossOk ? "👑 boss vaincu" : faits + "/" + donjons.length + " donjons") : "village"),
      ici && ici.id === c.id ? el("div", { class: "vous" }, "● tu es ici") : null));
  });
  // détail de la carte choisie
  const c = ETAT.cartes.find(x => x.id === carteChoisie), ouverte = c.ouverte || c.id === "village";
  const chemin = el("div", { class: "chemin" });
  ETAT.zones.filter(z => z.carte === c.id).forEach(z => chemin.append(noeudZone(z)));
  const detail = el("div", { class: "region panneau" },
    el("h3", {}, (c.point ? "Point " + c.point + " — " + c.lecon + " · " : "") + c.nom),
    ouverte ? el("button", { class: "btn principal", onclick: () => { rendreCarte(false); Monde.allerCarte(c.id); } }, "➜ Voyager jusqu'ici")
      : el("p", { class: "aide" }, c.verrou ? "🔒 " + c.verrou : "🔒 Carte scellée : ton professeur l'ouvrira quand la classe aura étudié cette leçon."),
    c.point ? el("button", { class: "btn secondaire", onclick: () => ouvrirLecon(c) }, "📖 Lire la leçon") : null,
    c.point ? el("details", {}, el("summary", {}, "📜 Mémo de la leçon"), el("p", { class: "memo" }, boutonVoix(c.memo_voix), c.memo)) : null,
    chemin);
  regions.append(el("div", { class: "monde-carte" }, grille, detail));
}
function estBossZ(z) { return z.type === "boss" || z.type === "boss_lecon"; }

function noeudZone(z) {
  const s = z.statut, estBoss = z.type === "boss" || z.type === "boss_lecon";
  const surCarte = Monde.estSurCarte(z.id), connu = !surCarte || Monde.decouverte(z.id);
  const cv = el("canvas");
  Sprites.peindreMonstreZone(cv, z, 3, connu ? null : "#2a2633");
  const etat = el("div", { class: "etat" });
  if (s.scellee) etat.append("🔒 Carte scellée");
  else if (s.verrou) etat.append("🔒 " + s.verrou);
  else if (!connu) etat.append("❔ Lieu pas encore découvert : explore le monde !");
  else if (s.verrouillee) etat.append("🔒 Bats d'abord : " + s.manque.join(", "));
  else if (estBoss) {
    etat.append(el("span", { class: "badge eval" }, "ÉVALUATION"), " ",
      el("span", { class: "badge boss" }, s.tentatives_restantes + " tentative" + (s.tentatives_restantes > 1 ? "s" : "")));
    etat.append(el("div", {}, s.but + " bonnes réponses sur " + s.sur + " pour gagner"));
    if (s.meilleur != null) etat.append(el("div", {}, "Meilleur score : " + s.meilleur + " %"));
  } else {
    etat.append("Victoires : " + s.victoires + " · Défaites : " + s.defaites);
    if (s.rappels) etat.append(el("div", {}, el("span", { class: "badge rappel" }, "⟳ " + s.rappels + " monstre" + (s.rappels > 1 ? "s" : "") + " de rappel")));
  }
  if (s.attente_s > 0) etat.append(el("div", { class: "erreur" }, "Récupération : " + Math.ceil(s.attente_s / 60) + " min"));
  const classes = ["noeud", z.type === "gardien" ? "gardien" : "", estBoss ? "boss" : "", (s.verrouillee || !connu) ? "verrou" : "", s.victoires ? "vaincu" : ""].join(" ");
  return el("button", { class: classes, onclick: () => {
    if (!connu) return;
    if (s.scellee || s.verrou) { Dialogue.alerte(refusCombat(z)); return; }   // carte fermée : ni combat ni téléportation
    if (surCarte) { rendreCarte(false); Monde.teleporter(z.id); }
    else entrerCombat(z);
  } }, cv, el("div", { class: "nom" }, connu ? z.nom : "???", connu && z.niveau ? el("span", { class: "niv-monstre" + (z.niveau > ETAT.eleve.niveau + 5 ? " fort" : "") }, " N." + z.niveau) : null),
    el("div", { class: "desc" }, connu ? z.description : ""), etat,
    connu && surCarte ? el("div", { class: "etat" }, "➜ S'y rendre") : null);
}

function ouvrirPause() {
  const c = $("#modale-contenu"); c.className = "panneau modale-contenu"; c.innerHTML = "";
  const app = window.grimoireApp;
  c.append(el("h2", {}, "Pause"),
    el("div", { class: "menu-pause" },
      el("button", { class: "btn principal", "data-retour": true, onclick: fermerModale }, "Reprendre"),
      el("button", { class: "btn", onclick: () => {
        const on = !document.body.classList.contains("aere");
        document.body.classList.toggle("aere", on);
        localStorage.setItem("grimoire-aere-" + ETAT.eleve.id, on ? "1" : "0");
      } }, "Aa  Texte plus grand et aéré (activer / désactiver)"),
      el("button", { class: "btn", onclick: e => {
        const cl = !document.body.classList.contains("police-classique");
        document.body.classList.toggle("police-classique", cl);
        localStorage.setItem("grimoire-police-" + ETAT.eleve.id, cl ? "classique" : "pixel");
        e.currentTarget.textContent = libellePolice(cl);
      } }, libellePolice(document.body.classList.contains("police-classique"))),
      el("button", { class: "btn", onclick: e => { const on = Son.basculer(); e.currentTarget.textContent = libelleSon(on); } }, libelleSon(Son.estActif())),
      el("button", { class: "btn", onclick: e => {
        const on = !lectureAuto(); localStorage.setItem("grimoire-voix-" + ETAT.eleve.id, on ? "1" : "0");
        e.currentTarget.textContent = libelleVoix(on);
      } }, libelleVoix(lectureAuto())),
      el("button", { class: "btn", onclick: e => {
        const red = !effetsReduits();
        localStorage.setItem("grimoire-effets-" + ETAT.eleve.id, red ? "reduits" : "complets");
        Arene.effetsReduits(red); Monde.effetsReduits(red || Arene.estReduit());
        e.currentTarget.textContent = libelleEffets(red);
      } }, libelleEffets(effetsReduits())),
      el("button", { class: "btn", onclick: e => {
        const suite = { auto: "relief", relief: "plat", plat: "auto" };
        Monde.graphismes(suite[Monde.graphismes().choix]); e.currentTarget.textContent = libelleGraphismes();
      } }, libelleGraphismes()),
      el("button", { class: "btn", onclick: () => { fermerModale(); Monde.retourVillage(); } }, "⌂ Retourner au village"),
      app ? el("button", { class: "btn", onclick: () => app.pleinEcran() }, "⛶ Plein écran (activer / désactiver)") : null,
      ETAT.eleve.prof ? el("button", { class: "btn", onclick: () => { location.href = "/prof"; } }, "📜 Espace enseignant") : null,
      el("button", { class: "btn danger", onclick: () => { fermerModale(); deconnexion(); } }, "Se déconnecter"),
      app ? el("button", { class: "btn danger", onclick: () => { deconnexion(); app.menu(); } }, "Retour au menu principal") : null),
    el("p", { class: "aide", style: "text-align:center;margin-top:10px" }, "Donjons et Conjugaisons — version " + (ETAT.version || "?")));
  ouvrirModale();
}
$("#btn-pause").addEventListener("click", ouvrirPause);
function libellePolice(cl) { return cl ? "Aa  Police classique (cliquer pour la police pixel)" : "Aa  Police pixel des titres (cliquer pour la police classique)"; }
function libelleEffets(red) { return red ? "✨ Effets visuels réduits (cliquer pour tout afficher)" : "✨ Effets visuels complets (cliquer pour réduire)"; }
// le choix vaut pour ce poste, quel que soit l'élève : il dépend de la puissance de la machine
function libelleGraphismes() {
  const g = Monde.graphismes(), allege = g.niveau < 4 ? ", allégés pour ce poste" : "";
  return { auto: "🖥 Graphismes : automatiques" + allege, relief: "🖥 Graphismes : relief, tous les effets", plat: "🖥 Graphismes : ancienne vue, à plat" }[g.choix] + " (cliquer pour changer)";
}
function libelleVoix(on) { return on ? "🗣 Lecture à voix haute automatique : activée (cliquer pour arrêter)" : "🗣 Lecture à voix haute automatique : désactivée (le bouton 🔊 ou la touche L restent disponibles)"; }
function libelleSon(on) { return on ? "🔊 Sons activés (cliquer pour couper)" : "🔇 Sons coupés (cliquer pour activer)"; }

/* Son de clic sur les boutons de navigation. Jamais pendant la question d'un combat :
   le seul retour sonore doit y rester la victoire ou la défaite. */
document.addEventListener("click", e => {
  const b = e.target.closest("button, [data-vers], .noeud");
  if (!b || b.disabled || b.closest("#ecran-combat")) return;
  Son.jouer("clic");
}, true);

/* Entrée en combat : pas de fenêtre de confirmation. Fondu au noir ; la musique du combat monte pendant le fondu ;
   le nom du monstre (et, pour un boss, l'avertissement d'évaluation) s'affiche sur le noir. Les règles restent visibles
   pendant le combat (sur les boutons « sûr » et « j'hésite »). */
function refusCombat(z) {
  const s = z.statut || {}, estBoss = z.type === "boss" || z.type === "boss_lecon";
  if (s.scellee) return "🔒 Cette carte est scellée par ton professeur.";
  if (s.verrou) return "🔒 " + s.verrou;
  if (s.verrouillee) return "🔒 Ce lieu est scellé. Bats d'abord : " + s.manque.join(", ") + ".";
  if (s.attente_s > 0) return "Tu récupères de ta dernière défaite : encore " + s.attente_s + " secondes.";
  if (estBoss && s.tentatives_restantes <= 0) return "Plus de tentative pour ce boss : demande à ton professeur.";
  return null;
}
const attendre = ms => new Promise(r => setTimeout(r, ms));
let entreeEnCours = false;
// univers de la carte où se trouve un lieu
function biomeDe(z) { const c = ETAT.cartes.find(c => c.id === (z.carte || "village")); return c ? c.biome : "village"; }
async function entrerCombat(z) {
  if (entreeEnCours) return;
  const refus = refusCombat(z);
  if (refus) { Dialogue.alerte(refus); return; }
  if (ETAT.revision.obligatoire && z.type !== "revision" && z.type !== "raid") { proposerRevision("Avant d'entrer dans « " + z.nom + " », fais ta révision."); return; }
  entreeEnCours = true;
  const s = z.statut || {}, estBoss = z.type === "boss" || z.type === "boss_lecon";
  const voile = $("#fondu-noir");
  voile.innerHTML = "";
  voile.append(el("div", { class: "fondu-nom" }, z.monstre.nom), el("div", { class: "fondu-lieu" }, z.nom));
  if (estBoss) voile.append(el("div", { class: "fondu-eval" }, "ÉVALUATION — " + s.but + " bonnes réponses sur " + s.sur + " pour gagner"),
    el("div", { class: "fondu-lieu" }, s.tentatives_restantes + " tentative" + (s.tentatives_restantes > 1 ? "s" : "") + " (commencer en consomme une, même si tu fuis)"));
  voile.classList.toggle("boss", estBoss);
  Monde.arreter();
  voile.classList.remove("cache"); void voile.offsetWidth; voile.classList.add("noir");
  Son.musiqueCombat(z, true);
  if (estBoss || z.type === "revision") setTimeout(() => Arenes.preparer(biomeDe(z)), estBoss ? 600 : 450);   // l'arène se construit pendant que l'écran est noir
  const [r] = await Promise.all([api("/api/combat/debut", { zone: z.id }).then(x => ({ x }), e => ({ e })), attendre(estBoss ? 2200 : 700)]);
  if (r.e) {
    Son.arreterMusique(); rendreCarte(false);
    voile.classList.remove("noir"); setTimeout(() => voile.classList.add("cache"), 500);
    entreeEnCours = false; Dialogue.alerte(r.e.message); return;
  }
  // quoi qu'il arrive à l'affichage, l'écran ne reste jamais noir
  try { installerCombat(z, r.x); await attendre(80); } finally { entreeEnCours = false; voile.classList.remove("noir"); }
  setTimeout(() => { if (!voile.classList.contains("noir")) voile.classList.add("cache"); }, 600);
}
function ouvrirModale() { Monde.arreter(); $("#modale").classList.remove("cache"); }
function fermerModale() {
  if (toucheLecon) { document.removeEventListener("keydown", toucheLecon, true); toucheLecon = null; }
  $("#modale").classList.add("cache");
  if ($("#ecran-monde").classList.contains("actif")) Monde.demarrer();
}

/* ============================================================ VESTIAIRE */
let brouillon = null;
const CATS_ITEMS = [["coiffure", "Coiffure"], ["tenue", "Tenue"], ["chapeau", "Couvre-chef"], ["arme", "Arme"],
  ["cape", "Cape"], ["accessoire", "Accessoire"], ["familier", "Familier"], ["aura", "Aura"]];
const CATS_COULEURS = [["teint", "teint", "Peau"], ["yeux", "yeux", "Yeux"], ["cheveux", "cheveux", "Cheveux"],
  ["couleur_tenue", "tenue", "Couleur de la tenue"], ["bas", "bas", "Pantalon"]];

function ouvrirVestiaire(creation) {
  const h = ETAT.eleve.heros;
  brouillon = h ? { nom: h.nom, classe: h.classe, avatar: Object.assign({}, h.avatar) }
    : { nom: ETAT.eleve.pseudo, classe: "guerrier", avatar: { teint: 1, yeux: 0, cheveux: 1, coiffure: "court", tenue: "tunique", couleur_tenue: 5, bas: 0, chapeau: "aucun", arme: "epee", cape: "aucune", accessoire: "aucun", familier: "aucun", aura: "aucune" } };
  $("#vestiaire-titre").textContent = creation ? "Crée ton héros" : "🎨 Vestiaire";
  $("#btn-vestiaire-retour").classList.toggle("cache", creation);
  $("#nom-heros").value = brouillon.nom;
  rendreVestiaire();
  montrer("vestiaire");
}

/* Le chemin des récompenses d'une classe : 10 paliers, du niveau 10 au niveau 100. */
function cheminRecompenses(classe, avatar, niveauActuel) {
  const box = el("div", { class: "chemin-recompenses" });
  for (const r of ETAT.recompenses_classe[classe] || []) {
    const cv = el("canvas", { class: "apercu-objet" });
    Sprites.dessinerAvatar(Object.assign({}, avatar, { [r.cat]: r.id }), ETAT.palettes).peindre(cv, 3);
    const ok = niveauActuel != null && niveauActuel >= r.niveau;
    box.append(el("div", { class: "palier" + (ok ? " obtenu" : ""), title: r.nom + " (" + nomCategorie(r.cat) + ")" },
      el("b", {}, "Niv. " + r.niveau), cv, el("small", {}, (ok ? "✔ " : "🔒 ") + r.nom)));
  }
  return box;
}

function rendreVestiaire() {
  const cc = $("#choix-classe"); cc.innerHTML = "";
  const h = ETAT.eleve.heros, figee = !!h && !ETAT.eleve.prof;   // la classe est définitive une fois le héros créé
  for (const [id, c] of Object.entries(ETAT.classes)) {
    if (figee && id !== h.classe) continue;
    cc.append(el("button", { class: brouillon.classe === id ? "sel" : "", title: c.desc, disabled: figee,
      onclick: () => { brouillon.classe = id; rendreVestiaire(); } },
      el("b", {}, c.nom), c.competence + " : " + c.desc));
  }
  const opts = $("#options-avatar"); opts.innerHTML = "";
  opts.append(el("div", { class: "opt opt-chemin" }, el("h4", {}, "Récompenses " + nomClasseHeros(brouillon.classe) + " (tous les 10 niveaux)"),
    el("p", { class: "aide avertissement-classe" + (h ? "" : " alerte") }, figee
      ? "Ta classe est définitive. Chaque palier atteint t'offre un objet ou un familier que seule ta classe peut porter."
      : h ? "Profil professeur : la classe peut changer."
        : "⚠ Choisis bien : la classe est DÉFINITIVE. Elle décide des récompenses que tu gagneras en montant de niveau."),
    cheminRecompenses(brouillon.classe, brouillon.avatar, h ? ETAT.eleve.niveau : null)));
  for (const [cle, pal, titre] of CATS_COULEURS) {
    const past = el("div", { class: "pastilles" });
    ETAT.palettes[pal].forEach((col, i) => past.append(el("button", {
      class: brouillon.avatar[cle] === i ? "sel" : "", style: "background:" + col, title: titre,
      onclick: () => { brouillon.avatar[cle] = i; rendreVestiaire(); }
    })));
    opts.append(el("div", { class: "opt" }, el("h4", {}, titre), past));
  }
  let bloque = [];
  for (const [cat, titre] of CATS_ITEMS) {
    const tous = ETAT.catalogue[cat], items = tous.filter(it => it.dispo || it.id === brouillon.avatar[cat]);
    let idx = items.findIndex(it => it.id === brouillon.avatar[cat]); if (idx < 0) idx = 0;
    const it = items[idx];
    if (!it.dispo) bloque.push(it.nom + " (" + texteCondition(it.cond) + ")");
    const changer = d => { brouillon.avatar[cat] = items[(idx + d + items.length) % items.length].id; rendreVestiaire(); };
    const nb = tous.filter(x => x.dispo).length;
    opts.append(el("div", { class: "opt" }, el("h4", {}, titre, el("small", { class: "compte-objets" }, " " + nb + "/" + tous.length)), el("div", { class: "selecteur" },
      el("button", { onclick: () => changer(-1), "aria-label": "précédent" }, "◀"),
      el("span", { class: (it.dispo ? "" : "bloque ") + "r-" + (it.rarete || "base") }, (it.dispo ? "" : "🔒 ") + it.nom),
      el("button", { onclick: () => changer(1), "aria-label": "suivant" }, "▶"))));
  }
  peindre($("#apercu-avatar"), Sprites.dessinerAvatar(brouillon.avatar, ETAT.palettes), 4);
  const msg = $("#vestiaire-msg");
  msg.textContent = bloque.length ? "Pas encore débloqué : " + bloque.join(" · ") : "";
  $("#btn-vestiaire-ok").disabled = bloque.length > 0;
  majBourses();
}

$("#btn-vestiaire-ok").addEventListener("click", async () => {
  brouillon.nom = $("#nom-heros").value;
  if (!ETAT.eleve.heros && !ETAT.eleve.prof && !(await Dialogue.confirmer("Tu choisis la classe « " + nomClasseHeros(brouillon.classe) +
    " ». Ce choix est définitif : tu ne pourras plus en changer. On y va ?"))) return;
  try { appliquerEtat(await api("/api/profil", brouillon)); rendreCarte(false); }
  catch (e) { $("#vestiaire-msg").textContent = e.message; }
});
$("#btn-vestiaire-retour").addEventListener("click", () => rendreCarte(false));

/* ============================================================ BOUTIQUE DU MAGICIEN BERBRA */
const RARETES = { commun: { nom: "Commun", ordre: 0 }, rare: { nom: "Rare", ordre: 1 }, epique: { nom: "Épique", ordre: 2 }, legendaire: { nom: "Légendaire", ordre: 3 } };
const PAROLES_BERBRA = {
  accueil: ["Ah, un aventurier ! Entre, entre… mais essuie tes bottes, les grimoires détestent la boue.",
    "Bienvenue dans mon échoppe. Tout ce qui brille ici a été gagné à la sueur des conjugaisons.",
    "Hmm… je sens l'odeur de l'or bien gagné. Que puis-je pour toi ?",
    "Mes coffres sont pleins de surprises. Certains disent qu'un légendaire dort au fond du gros…",
    "Un bon aventurier connaît ses classes grammaticales. Un grand aventurier a aussi une belle cape."],
  pauvre: ["Ta bourse sonne creux, mon ami. Retourne combattre : chaque bonne réponse te rapproche de mes trésors.",
    "Pas assez d'or… mais l'or se gagne dans les donjons, pas en me regardant avec ces yeux-là."],
  achat: ["Excellent choix ! Il te va à ravir.", "Vendu ! Prends-en soin, c'est du fait main.", "Marché conclu. Reviens quand ta bourse sera pleine !"],
  commun: ["Un classique ! Tout bon héros en a besoin.", "Simple, solide, efficace."],
  rare: ["Oh, un objet rare ! La chance te sourit.", "Pas mal du tout… ça ne se trouve pas sous le sabot d'un cheval."],
  epique: ["ÉPIQUE ! Même moi, je suis un peu jaloux.", "Par ma barbe ! Un objet épique !"],
  legendaire: ["LÉGENDAIRE !!! Je… je n'en avais pas vu sortir depuis des lunes !", "Incroyable ! Les bardes chanteront ce jour-là !"],
  prof: ["Ah, Professeur ! Tout est à vous, bien sûr. Les coffres s'ouvrent gratuitement pour la démonstration."],
};
const auHasard = t => t[Math.floor(Math.random() * t.length)];
let ongletBoutique = "coffres", filtreBoutique = "tout", animBerbra = null;

function direBerbra(cle, texte) {
  const b = $("#berbra-bulle"); if (!b) return;
  b.textContent = texte || auHasard(PAROLES_BERBRA[cle] || PAROLES_BERBRA.accueil);
  b.classList.remove("parle"); void b.offsetWidth; b.classList.add("parle");
}
function peindreBerbra() {
  const cv = $("#berbra-portrait"); if (!cv) return;
  clearInterval(animBerbra);
  let pas = 0; Sprites.dessinerBerbra(0).peindre(cv, 5);
  if (effetsReduits()) return;
  animBerbra = setInterval(() => {
    if (!$("#ecran-boutique").classList.contains("actif")) { clearInterval(animBerbra); return; }
    pas = 1 - pas; Sprites.dessinerBerbra(pas).peindre(cv, 5);
  }, 700);
}
/* Petit et gros coffres, dessinés en pixels. */
function dessinerCoffre(cv, gros, ouvert) {
  const w = 20, h = 16; cv.width = w; cv.height = h;
  const c = cv.getContext("2d"), r = (x, y, ww, hh, col) => { c.fillStyle = col; c.fillRect(x, y, ww, hh); };
  const B = gros ? "#4a2a6a" : "#7a4a24", Bd = gros ? "#2e1845" : "#4e2e14", M = gros ? "#f1c40f" : "#b2bec3", Md = gros ? "#b7950b" : "#636e72";
  r(1, 7, 18, 8, B); r(1, 13, 18, 2, Bd); r(1, 7, 18, 1, M); r(1, 14, 18, 1, Md); r(4, 7, 2, 8, M); r(14, 7, 2, 8, M);
  if (ouvert) { r(1, 1, 18, 4, Bd); r(2, 5, 16, 2, "#ffe066"); r(4, 4, 12, 1, "#fff7c2"); }
  else { r(1, 2, 18, 5, B); r(2, 1, 16, 1, B); r(1, 2, 18, 1, M); r(4, 1, 2, 6, M); r(14, 1, 2, 6, M); r(8, 5, 4, 4, M); r(9, 6, 2, 2, "#1a1424"); }
  c.strokeStyle = "#1a1424"; c.lineWidth = 1; c.strokeRect(0.5, ouvert ? 0.5 : 0.5, w - 1, h - 1.5);
}
function apercuObjet(cat, id, echelle) {
  const cv = el("canvas", { class: "apercu-objet" });
  const av = Object.assign({}, ETAT.eleve.heros ? ETAT.eleve.heros.avatar : {}, { [cat]: id });
  Sprites.dessinerAvatar(av, ETAT.palettes).peindre(cv, echelle || 3);
  return cv;
}
const nomCategorie = cat => (CATS_ITEMS.find(c => c[0] === cat) || [cat, cat])[1];
async function equiper(cat, id) {
  const h = ETAT.eleve.heros; if (!h) return;
  const avatar = Object.assign({}, h.avatar, { [cat]: id });
  appliquerEtat(await api("/api/profil", { nom: h.nom, classe: h.classe, avatar }));
}

function rendreBoutique() {
  const premiere = !$("#ecran-boutique").classList.contains("actif");
  montrer("boutique"); majBourses();
  if (premiere) { peindreBerbra(); direBerbra(ETAT.eleve.prof ? "prof" : "accueil"); Son.musiqueBoutique(); }
  const ong = $("#onglets-boutique"); ong.innerHTML = "";
  [["coffres", "🎁 Coffres"], ["objets", "✨ Objets"], ["potions", "🧪 Potions"], ["collection", "📜 Ma collection"]].forEach(([id, t]) =>
    ong.append(el("button", { class: "btn petit" + (ongletBoutique === id ? " sel" : ""), onclick: () => { ongletBoutique = id; rendreBoutique(); Son.jouer("clic"); } }, t)));
  const box = $("#boutique-contenu"); box.innerHTML = "";
  ({ coffres: vueCoffres, objets: vueObjets, potions: vuePotions, collection: vueCollection })[ongletBoutique](box);
}

function vueCoffres(box) {
  const C = ETAT.coffres, prof = ETAT.eleve.prof;
  if (!C.actifs && !prof) { box.append(el("p", { class: "aide" }, "Le Magicien Berbra a rangé ses coffres pour le moment : ton professeur les a fermés.")); return; }
  const grille = el("div", { class: "coffres" });
  for (const [taille, nom, desc] of [["petit", "Petit coffre", "Surtout des objets communs, parfois un rare… et qui sait ?"],
    ["gros", "Gros coffre", "Jamais d'objet commun : rare au minimum, et de vraies chances d'épique ou de légendaire."]]) {
    const prix = C.prix[taille], cv = el("canvas", { class: "img-coffre" + (taille === "gros" ? " gros" : "") }); dessinerCoffre(cv, taille === "gros", false);
    const taux = C.taux[taille];
    const ok = prof || (ETAT.eleve.or >= prix && C.restants > 0);
    grille.append(el("div", { class: "coffre-carte " + taille }, cv, el("h3", {}, nom), el("p", { class: "aide" }, desc),
      el("ul", { class: "taux" }, ...Object.keys(RARETES).filter(k => taux[k] > 0).map(k => el("li", { class: "r-" + k }, el("span", {}, RARETES[k].nom), el("b", {}, taux[k] + " %")))),
      el("button", { class: "btn principal", disabled: !ok, onclick: () => ouvrirCoffre(taille) }, prof ? "Ouvrir (démonstration)" : "Ouvrir — " + prix + " or")));
  }
  box.append(grille);
  box.append(el("p", { class: "aide centre" }, prof ? "Profil professeur : les coffres sont gratuits et ne modifient rien." :
    C.restants > 0 ? "Un coffre ne contient jamais un objet que tu possèdes déjà. Il te reste " + C.restants + " objet(s) à découvrir sur " + C.total + "."
      : "Collection complète : tu possèdes tous les objets des coffres. Respect !"));
  if (!prof && ETAT.eleve.or < C.prix.petit) direBerbra("pauvre");
}

async function ouvrirCoffre(taille) {
  let r;
  try { r = await api("/api/acheter", { item: "coffre:" + taille }); }
  catch (e) { direBerbra(null, e.message); return; }
  appliquerEtat(r.etat); majBourses();
  const g = r.gain, R = RARETES[g.rarete];
  const cv = el("canvas", { class: "img-coffre grand" + (taille === "gros" ? " gros" : "") }); dessinerCoffre(cv, taille === "gros", false);
  const scene = el("div", { class: "scene-coffre" }, cv);
  const c = $("#modale-contenu"); c.className = "panneau modale-contenu modale-coffre r-" + g.rarete; c.innerHTML = "";
  c.append(el("h2", {}, taille === "gros" ? "Gros coffre" : "Petit coffre"), scene);
  ouvrirModale();
  Son.jouer("coffre");
  const reveler = () => {
    dessinerCoffre(cv, taille === "gros", true);
    scene.classList.remove("secoue"); scene.classList.add("ouvert");
    const dejaPorte = ETAT.eleve.heros && ETAT.eleve.heros.avatar[g.cat] === g.id;
    c.append(el("div", { class: "gain" }, apercuObjet(g.cat, g.id, 5),
      el("div", { class: "rarete r-" + g.rarete }, R.nom), el("h3", {}, g.nom), el("small", {}, nomCategorie(g.cat) + (r.demo ? " · démonstration, rien n'est enregistré" : ""))),
      el("div", { class: "actions" },
        r.demo || dejaPorte ? null : el("button", { class: "btn principal", onclick: async () => { try { await equiper(g.cat, g.id); } catch (e) {} fermerModale(); rendreBoutique(); direBerbra("achat"); } }, "Équiper maintenant"),
        el("button", { class: "btn", "data-retour": true, onclick: () => { fermerModale(); rendreBoutique(); } }, "Fermer")));
    if (g.rarete === "epique" || g.rarete === "legendaire") Son.jouer("victoire");
    direBerbra(g.rarete);
  };
  if (effetsReduits()) reveler();
  else { scene.classList.add("secoue"); setTimeout(reveler, 1300); }
}

function carteObjet(cat, it) {
  const h = ETAT.eleve.heros, porte = h && h.avatar[cat] === it.id;
  const cond = it.cond || {};
  let bas;
  if (porte) bas = el("span", { class: "etat-objet" }, "✔ Porté");
  else if (it.dispo) bas = el("button", { class: "btn", onclick: async () => { try { await equiper(cat, it.id); rendreBoutique(); direBerbra("achat"); } catch (e) { direBerbra(null, e.message); } } }, "Équiper");
  else if (cond.or) bas = el("button", { class: "btn principal", disabled: ETAT.eleve.or < cond.or, onclick: () => acheterObjet(cat, it) }, "Acheter · " + cond.or + " or");
  else if (cond.coffre) bas = el("span", { class: "etat-objet" }, "🎁 Dans les coffres uniquement");
  else bas = el("span", { class: "etat-objet" }, "🏆 " + texteCondition(cond));
  return el("div", { class: "objet r-" + (it.rarete || "base") + (it.dispo ? " possede" : " manquant") },
    apercuObjet(cat, it.id, 3),
    el("div", { class: "rarete r-" + (it.rarete || "base") }, it.rarete ? RARETES[it.rarete].nom : "De base"),
    el("b", {}, it.nom), el("small", {}, nomCategorie(cat)), bas);
}
async function acheterObjet(cat, it) {
  try { appliquerEtat(await api("/api/acheter", { item: cat + ":" + it.id })); Son.jouer("clic"); rendreBoutique(); direBerbra("achat"); }
  catch (e) { direBerbra(null, e.message); }
}

function vueObjets(box) {
  const filtres = el("div", { class: "filtres-boutique" });
  [["tout", "Tout"], ...CATS_ITEMS].forEach(([id, t]) =>
    filtres.append(el("button", { class: "puce" + (filtreBoutique === id ? " sel" : ""), onclick: () => { filtreBoutique = id; rendreBoutique(); } }, t)));
  box.append(filtres);
  const grille = el("div", { class: "grille-objets" }), liste = [];
  for (const [cat] of CATS_ITEMS) {
    if (filtreBoutique !== "tout" && filtreBoutique !== cat) continue;
    for (const it of ETAT.catalogue[cat]) if (it.rarete) liste.push([cat, it]);
  }
  // à acheter d'abord (par prix), puis coffres, puis récompenses ; à rareté égale, l'ordre du catalogue
  const rang = ([, it]) => (it.cond.or ? 0 : it.cond.coffre ? 1 : 2) * 10 + RARETES[it.rarete].ordre;
  liste.sort((a, b) => rang(a) - rang(b));
  liste.forEach(([cat, it]) => grille.append(carteObjet(cat, it)));
  box.append(grille);
}

function vuePotions(box) {
  box.append(el("div", { class: "grille-objets" }, el("div", { class: "objet r-base" },
    el("div", { class: "fiole" }, "🧪"), el("b", {}, "Potion de soin"),
    el("small", {}, "Rend 30 PV. Une seule par combat. Ton sac en contient 3 au maximum (" + ETAT.eleve.potions + "/3)."),
    el("button", { class: "btn principal", disabled: ETAT.eleve.or < ETAT.prix_potion || ETAT.eleve.potions >= 3,
      onclick: async () => { try { appliquerEtat(await api("/api/acheter", { item: "potion" })); rendreBoutique(); direBerbra("achat"); } catch (e) { direBerbra(null, e.message); } } },
    "Acheter — " + ETAT.prix_potion + " or"))));
}

function vueCollection(box) {
  const tab = el("table", { class: "collection" });
  tab.append(el("tr", {}, el("th", {}, ""), ...Object.keys(RARETES).map(k => el("th", { class: "r-" + k }, RARETES[k].nom)), el("th", {}, "Total")));
  let tot = 0, totMax = 0;
  for (const [cat, titre] of CATS_ITEMS) {
    const items = ETAT.catalogue[cat].filter(it => it.rarete);
    const cell = k => { const l = items.filter(it => it.rarete === k); return el("td", { class: "r-" + k }, l.length ? l.filter(it => it.dispo).length + " / " + l.length : "—"); };
    const n = items.filter(it => it.dispo).length; tot += n; totMax += items.length;
    tab.append(el("tr", {}, el("th", {}, titre), ...Object.keys(RARETES).map(cell), el("td", {}, n + " / " + items.length)));
  }
  box.append(el("p", {}, "Objets spéciaux possédés : ", el("b", {}, tot + " sur " + totMax)), tab,
    el("p", { class: "aide" }, "Les objets « 🏆 » ne s'achètent pas et ne sortent pas des coffres : ils se méritent en maîtrisant les notions, en battant certains boss, et — pour les familiers — en montant de niveau avec ta classe (tous les 10 niveaux)."));
}

/* ============================================================ GRIMOIRE */
async function rendreGrimoire() {
  try { await rafraichir(); } catch (e) { Dialogue.alerte(e.message); return; }
  montrer("grimoire");
  const box = $("#grimoire-notions"); box.innerHTML = "";
  for (const [notion, ok] of Object.entries(ETAT.eleve.maitrise)) {
    const hist = ETAT.eleve.progression[notion] || [];
    const pts = el("div", { class: "points" });
    for (let i = 0; i < 10; i++) { const h = hist[i]; pts.append(el("i", { class: h ? (h[1] ? "v" : "r") : "" })); }
    const jours = new Set(hist.filter(h => h[1]).map(h => h[0])).size;
    box.append(el("div", { class: "notion" + (ok ? " ok" : "") }, el("b", {}, (ok ? "✔ " : "") + notion[0].toUpperCase() + notion.slice(1)),
      pts, el("small", {}, ok ? "Maîtrisée !" : hist.length + "/10 réponses récentes · réussites sur " + jours + " jour(s) différent(s)")));
  }
  const rec = $("#grimoire-recompenses"); rec.innerHTML = "";
  for (const [cat, titre] of CATS_ITEMS) for (const it of ETAT.catalogue[cat]) {
    if (!it.cond || it.cond.or || it.cond.coffre || it.dispo) continue;
    rec.append(el("div", { class: "article" }, el("b", {}, "🔒 " + it.nom), el("span", {}, titre), el("small", {}, "Pour l'obtenir : " + texteCondition(it.cond))));
  }
  if (!rec.children.length) rec.append(el("p", {}, "Tu as tout débloqué. Respect."));
}

/* ============================================================ COMBAT */
let C = null;             // état du combat
let zoneC = null;
/* ============================================================ RAID DE CLASSE
   Siège (la jauge baisse à chaque bonne réponse) → assaut (charges en vue « escouade ») → victoire collective. */
function zoneRaid() {
  const r = ETAT.raid;
  return { id: "raid", type: "raid", nom: "Antre du dragon", carte: null, description: "Le boss collectif de la classe.",
    monstre: { type: "dragon", couleur: "#6e1010", nom: r.nom }, image: r.image, musique: r.musique, niveau: r.niveau };
}
function jaugeRaid(r, classe) {
  const restant = Math.max(0, r.pv_max - r.degats), seuil = 100 * (r.pv_max - r.limite_siege) / r.pv_max;
  return el("div", { class: classe + " jauge-raid" }, el("div", { style: "width:" + (100 * restant / r.pv_max) + "%" }),
    r.seuil_pct > 0 && r.phase === "siege" ? el("i", { class: "seuil", style: "left:" + seuil + "%", title: "Ici, il sort de son antre : l'assaut commence" }) : null);
}
function texteRaid(r) {
  const restant = Math.max(0, r.pv_max - r.degats);
  if (r.phase === "vaincu") return "VAINCU" + (r.vainqueur ? " (coup final : " + r.vainqueur + ")" : "") + " ! Toute la classe a triomphé ensemble.";
  if (r.phase === "assaut") return "Il est sorti de son antre ! Lance une charge pour l'achever avec tes camarades : il lui reste " + restant + " PV.";
  return "Le siège : chaque bonne réponse de la classe lui retire 1 PV. Encore " + Math.max(0, r.limite_siege - r.degats) +
    " PV avant qu'il ne sorte de son antre" + (r.seuil_pct > 0 ? "." : " (il lui reste " + restant + " PV).");
}
// Annonces : une seule fois par élève et par raid, pour le palier le plus haut atteint depuis la dernière visite
const PALIERS_RAID = [null,
  ["Le dragon vacille !", "La classe lui a déjà retiré un quart de ses PV. Chaque bonne réponse compte."],
  ["Le dragon est à moitié vaincu !", "La moitié du chemin est faite. Continuez, ensemble !"],
  ["Le dragon chancelle !", "Il ne lui reste qu'un quart de ses PV."],
  ["Le dragon sort de son antre !", "L'ASSAUT est lancé : clique sur « ⚔ Charger ! » en haut de l'écran pour l'affronter avec tes camarades."]];
function niveauRaid(r) {
  const pct = 100 * (r.pv_max - r.degats) / r.pv_max;
  return r.phase === "vaincu" ? 5 : r.phase === "assaut" ? 4 : pct <= 25 ? 3 : pct <= 50 ? 2 : pct <= 75 ? 1 : 0;
}
function verifierRaid() {
  const r = ETAT.raid;
  if (!r.actif || !ETAT.eleve.heros) return;
  const cle = "grimoire-raid-" + ETAT.eleve.id, vu = JSON.parse(localStorage.getItem(cle) || "null"), n = niveauRaid(r);
  localStorage.setItem(cle, JSON.stringify({ id: r.id, n }));
  if (!vu || vu.id !== r.id) { if (n === 5 && !vu) victoireRaid(r); return; }     // nouveau raid ou nouveau poste : pas d'annonce en retard
  if (n <= vu.n) return;
  if (n === 5) victoireRaid(r); else annonceRaid(PALIERS_RAID[n][0], PALIERS_RAID[n][1], n === 4);
}
let minuteurAnnonce = null;
function annonceRaid(titre, texte, assaut) {
  const box = $("#annonce-raid"), cv = el("canvas");
  Sprites.peindreMonstreZone(cv, zoneRaid(), 3);
  box.innerHTML = ""; box.className = "annonce-raid" + (assaut ? " assaut" : "");
  box.append(cv, el("div", {}, el("b", {}, titre), el("p", {}, texte),
    assaut ? el("button", { class: "btn principal", onclick: () => { box.classList.add("cache"); confirmerRaid(); } }, "⚔ Charger !") : null));
  box.onclick = ev => { if (ev.target.tagName !== "BUTTON") box.classList.add("cache"); };
  Son.jouer(assaut ? "boss" : "clic");
  clearTimeout(minuteurAnnonce); minuteurAnnonce = setTimeout(() => box.classList.add("cache"), assaut ? 12000 : 7000);
}
function victoireRaid(r) {
  const c = $("#modale-contenu"); c.innerHTML = ""; c.className = "panneau modale-contenu victoire victoire-raid";
  const cv = el("canvas"); Sprites.peindreMonstreZone(cv, zoneRaid(), 4, "#3a3040");
  c.append(el("div", { class: "confettis" }), cv, el("h2", {}, "Victoire collective !"),
    el("p", { class: "gros" }, r.nom + " est vaincu."),
    el("p", {}, (r.nb_participants ? r.nb_participants + " élève" + (r.nb_participants > 1 ? "s ont" : " a") + " participé à l'assaut final" : "La classe l'a vaincu") +
      (r.vainqueur ? " ; coup final : " + r.vainqueur + "." : ".") + " Mais c'est toute la classe, par ses bonnes réponses, qui l'a fait tomber."),
    r.bonus_or || r.bonus_xp ? el("p", { class: "gros" }, "🎁 Récompense pour chaque élève : " + [r.bonus_or ? "+" + r.bonus_or + " or" : "", r.bonus_xp ? "+" + r.bonus_xp + " XP" : ""].filter(Boolean).join(", ")) : null,
    el("button", { class: "btn principal", "data-retour": true, onclick: () => { fermerModale(); majBourses(); } }, "Hourra !"));
  Son.jouer("victoire");
  ouvrirModale();
}
function confirmerRaid() {
  const r = ETAT.raid, z = zoneRaid(), p = ETAT.punition;
  const contenu = $("#modale-contenu"); contenu.className = "panneau modale-contenu"; contenu.innerHTML = "";
  const cv = el("canvas"); Sprites.peindreMonstreZone(cv, z, 4);
  contenu.append(cv, el("h2", {}, r.nom), el("p", {}, "Assaut final : il lui reste " + Math.max(0, r.pv_max - r.degats) + " PV."),
    el("div", { class: "aide", style: "text-align:left" },
      el("div", {}, "• Une charge = " + r.nb_questions + " questions mêlées, tirées des cartes déjà ouvertes."),
      el("div", {}, "• Bonne réponse : 5 dégâts si tu es sûr(e), 3 si tu hésites."),
      el("div", {}, "• Erreur : tu perds " + p.degats_erreur_sur + " PV si tu étais sûr(e), " + p.degats_erreur + " si tu hésitais. Si tu tombes, tu es repoussé(e), sans perdre d'or ni d'XP."),
      el("div", {}, "• Les camarades qui chargent en même temps que toi combattent à tes côtés.")));
  contenu.append(el("div", { class: "actions-bas" }, el("button", { class: "btn secondaire", "data-retour": true, onclick: fermerModale }, "Pas maintenant"),
    el("button", { class: "btn principal", onclick: () => { fermerModale(); lancerCombat(z); } }, "⚔ Charger !")));
  ouvrirModale();
}
// pendant une charge : PV communs, camarades présents et coups de la classe (toutes les 3 s)
let suiviRaid = null, filVu = new Set();
function demarrerSuiviRaid() {
  arreterSuiviRaid();
  filVu = new Set(((C.raid && C.raid.fil) || []).map(f => f.n));
  majFilRaid(C.raid, false);
  suiviRaid = setInterval(async () => {
    if (!C || !zoneC || zoneC.type !== "raid" || !$("#ecran-combat").classList.contains("actif")) { arreterSuiviRaid(); return; }
    try {
      const s = await api("/api/combat/raid", { cid: C.cid });
      if (s.fini) { arreterSuiviRaid(); return; }
      C.pv_m = s.pv_m; majFilRaid(s.raid, true); majCombat();
    } catch (e) { /* réseau faible : on réessaiera */ }
  }, 3000);
}
function arreterSuiviRaid() { clearInterval(suiviRaid); suiviRaid = null; }
function majFilRaid(b, animer) {
  if (!b) return;
  Arene.escouade(b.escouade);
  for (const f of b.fil) if (!filVu.has(f.n)) { filVu.add(f.n); if (animer && !f.moi) Arene.coupAllie(f.pseudo, f.degats); }
  const box = $("#fil-raid"); box.classList.remove("cache"); box.innerHTML = "";
  box.append(el("div", { class: "titre-fil" }, "⚔ La classe à l'assaut" + (b.escouade.length ? " · " + (b.escouade.length + 1) + " en charge" : "")));
  if (!b.fil.length) box.append(el("div", { class: "vide" }, "Sois le premier à frapper !"));
  b.fil.slice().reverse().forEach(f => box.append(el("div", { class: f.moi ? "moi" : "" }, (f.moi ? "Toi" : f.pseudo) + " : −" + f.degats + " PV")));
}

let selection = null;     // string | Set
let minuteur = null;
let enAttente = false;

async function lancerCombat(z) {
  let c;
  try { c = await api("/api/combat/debut", { zone: z.id }); }
  catch (e) { Dialogue.alerte(e.message); return; }
  Son.musiqueCombat(z);
  installerCombat(z, c);
}
function installerCombat(z, c) {
  C = c; zoneC = z;
  const h = ETAT.eleve.heros;
  $("#c-nom-heros").textContent = h.nom; $("#c-niv-heros").textContent = "N." + ETAT.eleve.niveau;
  $("#c-nom-monstre").textContent = $("#c-nom-monstre").title = z.monstre.nom; $("#c-niv-monstre").textContent = z.niveau ? "N." + z.niveau : "";
  $("#c-zone").textContent = z.nom;
  const arene = $("#arene");
  arene.className = "arene " + (z.type === "raid" ? "boss-fond vue-raid" : z.type === "boss" || z.type === "boss_lecon" ? "vue-dos boss-fond" : z.type === "gardien" ? "vue-dos" : "vue-dos donjon-sombre");
  $("#fil-raid").classList.add("cache");
  montrer("combat");
  Arene.demarrer(z, z.type === "raid" ? "volcan" : biomeDe(z), h.avatar, ETAT.palettes);
  if (z.type === "raid") demarrerSuiviRaid();
  $("#btn-fuir").textContent = z.type === "raid" ? "Se replier (sans pénalité)" : z.type === "revision" ? "Arrêter là (sans pénalité)" : "Fuir (= défaite)";
  // face à un boss ou en révision, ni compétence ni potion : seul le savoir compte
  const sansAide = !!C.revision || (C.boss && !C.boss.aides);
  $("#btn-competence").classList.toggle("cache", sansAide); $("#btn-potion").classList.toggle("cache", sansAide);
  majCombat();
  rendreQuestion();
}

function majCombat() {
  $("#pv-heros").style.width = (100 * C.pv_e / C.pv_e_max) + "%";
  $("#pv-heros-txt").textContent = C.pv_e + " / " + C.pv_e_max + " PV";
  $("#pv-monstre").style.width = (100 * C.pv_m / C.pv_m_max) + "%";
  // la traînée claire rattrape la barre avec un temps de retard : on « voit » les dégâts
  $("#pv-heros-tr").style.width = (100 * C.pv_e / C.pv_e_max) + "%";
  $("#pv-monstre-tr").style.width = (100 * C.pv_m / C.pv_m_max) + "%";
  Arene.pv(C.pv_m / C.pv_m_max);
  $("#pv-monstre-txt").textContent = C.pv_m + " / " + C.pv_m_max + " PV";
  if (C.boss) {
    const b = C.boss, reste = b.max - b.err;
    $("#pv-monstre-txt").textContent = Math.min(b.pts, b.but) + " / " + b.but + " bonnes réponses";
    $("#pv-heros-txt").textContent = reste > 0 ? "Encore " + reste + " erreur" + (reste > 1 ? "s" : "") + " permise" + (reste > 1 ? "s" : "") : reste === 0 ? "Plus aucune erreur permise" : "Trop d'erreurs";
  } else if (C.revision) {
    $("#pv-monstre-txt").textContent = C.pv_m ? "Encore " + C.pv_m + " question" + (C.pv_m > 1 ? "s" : "") : "Tout est revu";
    $("#pv-heros-txt").textContent = "Révision : rien à perdre";
  }
  const cl = ETAT.classes[ETAT.eleve.heros.classe];
  const bc = $("#btn-competence");
  bc.textContent = "✨ " + cl.competence + (C.esquive ? " (prête)" : C.cri ? " (prêt)" : "");
  bc.title = cl.desc;
  bc.disabled = C.competence_utilisee || enAttente;
  const bp = $("#btn-potion");
  bp.textContent = "🧪 Potion (" + ETAT.eleve.potions + ")";
  bp.disabled = C.potion_utilisee || ETAT.eleve.potions <= 0 || enAttente || C.pv_e >= C.pv_e_max;
}

// espaces insécables : un « » », un « ? » ou un « : » ne se retrouve jamais seul en début de ligne
const insecables = t => String(t || "").replace(/ ([»?!:;])/g, "\u00a0$1").replace(/« /g, "«\u00a0");
function rendreQuestion() {
  const q = C.question;
  selection = q.type === "trouver" ? new Set() : null;
  enAttente = false;
  $("#retour").classList.add("cache");
  $("#barre-combat").classList.remove("corrige");
  $("#tag-rappel").classList.toggle("cache", !q.rappel);
  const consigne = $("#q-consigne"), phrase = $("#q-phrase"), choix = $("#q-choix"), saisie = $("#q-saisie");
  phrase.innerHTML = ""; choix.innerHTML = ""; choix.className = "choix"; saisie.classList.add("cache");
  // « trouver » : les mots de la phrase SONT les réponses, elle passe donc dans le cartouche
  $(q.type === "trouver" ? "#q-reponses" : "#q-texte").append(phrase);
  if (q.type === "classe") {
    consigne.textContent = "Quelle est la classe grammaticale du mot surligné ?";
    rendrePhrase(q, false);
    rendreChoix(q.choix);
  } else if (q.type === "trouver") {
    consigne.textContent = q.consigne + "  (" + q.nb + " mot" + (q.nb > 1 ? "s" : "") + " à trouver)";
    rendrePhrase(q, true);
  } else if (q.type === "qcm") {
    consigne.textContent = insecables(q.enonce);
    rendreChoix(q.choix);
  } else {
    consigne.textContent = insecables(q.enonce);
    saisie.classList.remove("cache");
    const inp = $(q.phrase ? "#q-long" : "#q-input"); inp.value = ""; inp.disabled = false;
    $("#q-long").classList.toggle("cache", !q.phrase); $("#q-input").classList.toggle("cache", !!q.phrase);
    inp.onkeydown = ev => { if (ev.key === "Enter") ev.preventDefault(); };
    inp.oninput = () => { selection = inp.value.trim() || null; majBoutons(); };
    setTimeout(() => inp.focus(), 50);
  }
  if (q.voix) consigne.prepend(boutonVoix(q.voix));
  lireAuto(q.voix);
  majEnjeux();
  // délai de lecture obligatoire
  const delai = ETAT.punition.delai_min_reponse_s;
  let reste = delai;
  clearInterval(minuteur);
  const tic = () => {
    $("#btn-sur").dataset.attente = reste > 0 ? "1" : "";
    $("#lib-sur").textContent = reste > 0 ? "Lis bien… " + reste : "⚔ Je suis sûr(e)";
    $("#lib-hesite").textContent = reste > 0 ? "…" : "🛡 J'hésite";
    majBoutons();
    if (reste <= 0) clearInterval(minuteur);
    reste--;
  };
  tic(); minuteur = setInterval(tic, 1000);
  majCombat();
}

function majEnjeux() {
  const p = ETAT.punition;
  const raid_ = zoneC && zoneC.type === "raid";
  if (C.boss || C.revision) {
    // ici la certitude joue sur l'expérience, jamais sur le nombre de bonnes réponses à atteindre
    const b = !!C.boss;
    $("#enjeu-sur").textContent = b ? "✔ XP entière  ✘ −XP" : "✔ XP entière"; $("#enjeu-hesite").textContent = "✔ XP réduite";
    $("#btn-sur").title = "Bonne réponse : toute l'expérience." + (b ? " Erreur : tu en perds." : "");
    $("#btn-hesite").title = "Bonne réponse : un peu moins d'expérience." + (b ? " Erreur : aucune expérience perdue." : "");
    return;
  }
  const enjeu = (id, nom, dg, pv) => {
    if (C.cri) dg *= 2;
    $("#enjeu-" + id).textContent = "✔ " + dg + " dégâts  ✘ " + (C.esquive ? "esquive" : "−" + pv + " PV");
    $("#btn-" + id).title = nom + " : " + dg + " dégâts si c'est juste, " + (C.esquive ? "aucun PV perdu (esquive prête)" : "−" + pv + " PV") + " si c'est faux";
  };
  enjeu("sur", "Je suis sûr(e)", raid_ ? 5 : p.degats_bonne_sur, p.degats_erreur_sur);
  enjeu("hesite", "J'hésite", raid_ ? 3 : p.degats_bonne_hesitant, p.degats_erreur);
}

function rendrePhrase(q, cliquable) {
  const phrase = $("#q-phrase");
  q.jetons.forEach((j, i) => {
    if (j.e && i > 0) phrase.append(" ");
    const span = el("span", { class: j.m ? "j" : "j ponct" }, j.t);
    if (!cliquable && q.cibles.includes(i)) span.classList.add("cible");
    if (cliquable && j.m) {
      span.classList.add("cliquable");
      span.addEventListener("click", () => {
        if (enAttente) return;
        selection.has(i) ? selection.delete(i) : selection.add(i);
        span.classList.toggle("choisi", selection.has(i));
        majBoutons();
      });
    }
    span.dataset.i = i;
    phrase.append(span);
  });
}

function rendreChoix(liste) {
  const box = $("#q-choix"), long = Math.max(...liste.map(c => c.length));
  // deux colonnes, comme une liste d'attaques ; une seule si une réponse est trop longue pour une demi-largeur
  box.classList.add(long > 44 ? "une-colonne" : "deux-colonnes"); box.classList.toggle("serre", liste.length > 4 || long > 44);
  liste.forEach(c => {
    const b = el("button", { onclick: () => {
      if (enAttente) return;
      selection = c;
      $$("#q-choix button").forEach(x => x.classList.toggle("sel", x === b));
      majBoutons();
    } }, c);
    b.dataset.val = c;
    if ((C.retires || []).includes(c)) { b.classList.add("retire"); b.disabled = true; }
    box.append(b);
  });
}

function majBoutons() {
  const attente = $("#btn-sur").dataset.attente === "1";
  const vide = selection == null || (selection instanceof Set && selection.size === 0);
  $("#btn-sur").disabled = $("#btn-hesite").disabled = attente || vide || enAttente;
}

$("#btn-sur").addEventListener("click", () => repondre("sur"));
$("#btn-hesite").addEventListener("click", () => repondre("hesitant"));

async function repondre(certitude) {
  if (enAttente) return;
  enAttente = true; majBoutons();
  const reponse = selection instanceof Set ? Array.from(selection) : selection;
  let r;
  try { r = await api("/api/combat/repondre", { cid: C.cid, reponse, certitude }); }
  catch (e) { enAttente = false; majBoutons(); Dialogue.alerte(e.message); return; }
  // lieu modifié par l'enseignant avant la correction : pas de retour à afficher
  if (r.fini && r.correct === undefined) { enAttente = false; finCombat(r.resultat); return; }
  afficherRetour(r);
}

function afficherRetour(r) {
  const q = C.question;
  clearInterval(minuteur);
  $("#barre-combat").classList.add("corrige");
  $("#q-input").disabled = $("#q-long").disabled = true;
  // marquage visuel
  if (q.type === "classe" || q.type === "qcm") {
    $$("#q-choix button").forEach(b => {
      b.disabled = true;
      if (b.dataset.val === r.solution) b.classList.add("bon");
      else if (b.classList.contains("sel")) b.classList.add("faux");
    });
  }
  if (q.type === "trouver" && r.cibles) {
    $$("#q-phrase .j").forEach(s => {
      const i = +s.dataset.i;
      if (r.cibles.includes(i)) s.classList.add(selection.has(i) ? "bon" : "manque");
    });
  }
  // animation : élan, impact, et si c'est fini, la chute du vaincu
  const fin = r.fini && r.resultat, victoire = fin && r.resultat.victoire;
  const bo = r.etat && r.etat.boss, rv = r.etat && r.etat.revision;
  if (r.correct) Arene.attaqueHeros(bo ? Math.min(bo.pts, bo.but) + " / " + bo.but : rv ? "✔" : r.degats_m, victoire);
  else if (rv) Arene.texte(rv.redemandee ? "À revoir demain" : "Elle reviendra", "#cfd6ff", "d", 0.8);
  else Arene.attaqueMonstre(bo ? "Erreur " + bo.err + " / " + bo.max : r.degats_e, r.esquive, fin && !victoire);
  if (fin && !rv && victoire !== r.correct) setTimeout(() => Arene.fin(victoire), 700);
  const box = $("#retour");
  box.classList.remove("cache", "bien", "mal");
  box.classList.add(r.correct ? "bien" : "mal");
  if (r.raid && zoneC.type !== "raid") setTimeout(() => Arene.texte("🐉 −1 au raid", "#ff9a5a", "d", 0.75), 700);
  $("#retour-titre").textContent = r.correct ? "✔ Bonne réponse ! (" + r.degats_m + " dégâts" + (zoneC.type === "raid" ? " au boss" : r.raid ? " · −1 PV au raid" : "") + ")" :
    (r.esquive ? "✘ Erreur… mais tu l'as esquivée." : "✘ Erreur : tu perds " + r.degats_e + " PV.");
  if (bo) $("#retour-titre").textContent = r.correct ? "✔ Bonne réponse ! " + Math.min(bo.pts, bo.but) + " sur " + bo.but + "." :
    r.esquive ? "✘ Erreur… mais tu l'as esquivée." : "✘ Erreur : " + (bo.err > bo.max ? "c'était celle de trop." : bo.err === bo.max ? "plus aucune n'est permise." : "encore " + (bo.max - bo.err) + " permise" + (bo.max - bo.err > 1 ? "s." : "."));
  if (rv) $("#retour-titre").textContent = r.correct ? (rv.redemandee ? "✔ Rattrapée !" : "✔ Bonne réponse !") : rv.redemandee ? "✘ Pas encore : tu la reverras demain." : "✘ Pas encore : elle reviendra à la fin.";
  const ecrit = q.type === "saisie" && !r.correct ? comparerMots($(q.phrase ? "#q-long" : "#q-input").value, r.solution) : null;
  const pe = $("#retour-ecrit"), ps = $("#retour-solution"); pe.innerHTML = ps.innerHTML = "";
  if (ecrit) { pe.append("Tu as écrit : ", ...ecrit.donnee); ps.append("Réponse attendue : ", ...ecrit.attendue); }
  else if (!r.correct) ps.textContent = "Réponse attendue : " + r.solution;
  blocSignaler();
  $("#retour-expl").textContent = insecables(r.explication) || "";
  $("#retour-expl").classList.toggle("cache", !r.explication);
  if (r.etat) { C = Object.assign(C, r.etat); C.question = r.etat.question; }
  if (zoneC.type === "raid" && r.etat && r.etat.raid) majFilRaid(r.etat.raid, true);
  if (!C.cri && !C.esquive) setTimeout(() => Arene.aura(null), 500);
  setTimeout(majCombat, 250);
  const bc = $("#btn-continuer");
  // une erreur oblige à lire l'explication quelques secondes
  bc.disabled = !r.correct;
  if (!r.correct) setTimeout(() => bc.disabled = false, Math.min(6000, Math.max(2500, 220 * (r.explication || "").split(" ").length)));
  bc.onclick = () => {
    if (r.fini) finCombat(r.resultat);
    else rendreQuestion();
  };
  bc.textContent = r.fini ? "Voir le bilan" : "Continuer";
  $("#retour").scrollIntoView({ block: "nearest" });   // petit écran : la correction ne reste jamais hors de vue
}

/* Réponse écrite fausse : on montre où elle diffère, mot à mot (plus longue suite commune). Voir l'écart exact évite
   de relire deux phrases presque identiques sans trouver la faute. */
function comparerMots(donnee, attendue) {
  const mots = t => String(t).trim().split(/\s+/).filter(Boolean);
  const cle = m => m.normalize("NFC").toLowerCase().replace(/’/g, "'").replace(/œ/g, "oe").replace(/[.,;:!?…«»"“”()]/g, "");
  const a = mots(donnee), b = mots(attendue), L = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--)
    L[i][j] = cle(a[i]) === cle(b[j]) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const okA = new Set(), okB = new Set();
  for (let i = 0, j = 0; i < a.length && j < b.length;) {
    if (cle(a[i]) === cle(b[j])) { okA.add(i++); okB.add(j++); }
    else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++;
  }
  const rendre = (l, ok, cl) => l.flatMap((m, i) => [i ? " " : "", ok.has(i) || !cle(m) ? m : el("mark", { class: cl }, m)]);
  return { donnee: rendre(a, okA, "ecart-faux"), attendue: rendre(b, okB, "ecart-bon") };
}

/* « Signaler cette question » : trois motifs au choix, aucun texte libre. */
const MOTIFS_SIGNAL = [["reponse", "Je pense que ma réponse était juste"], ["explication", "Je ne comprends pas l'explication"], ["question", "Je ne comprends pas la question"]];
function blocSignaler() {
  const box = $("#signaler"), cid = C.cid; box.innerHTML = "";
  if (ETAT.eleve.prof) return;
  const envoyer = async m => {
    try { await api("/api/combat/signaler", { cid, motif: m }); box.innerHTML = ""; box.append("🚩 Merci : ton professeur va vérifier cette question."); }
    catch (e) { Dialogue.alerte(e.message); }
  };
  box.append(el("button", { onclick: () => { box.innerHTML = ""; MOTIFS_SIGNAL.forEach(([m, t]) => box.append(el("button", { onclick: () => envoyer(m) }, t))); $("#retour").scrollIntoView({ block: "nearest" }); } }, "🚩 Signaler cette question"));
}

document.addEventListener("keydown", ev => {
  if (!$("#ecran-combat").classList.contains("actif")) return;
  if (ev.key === "Enter" && !$("#retour").classList.contains("cache") && !$("#btn-continuer").disabled) $("#btn-continuer").click();
});

$("#btn-competence").addEventListener("click", async () => {
  try {
    const nv = await api("/api/combat/competence", { cid: C.cid });
    if (nv.fini) { finCombat(nv.resultat); return; }       // lieu modifié par l'enseignant : combat interrompu
    const q = C.question; C = Object.assign(C, nv); C.question = q;
    if (ETAT.eleve.heros.classe === "mage") {
      $$("#q-choix button").forEach(b => { if (C.retires.includes(b.dataset.val)) { b.classList.add("retire"); b.disabled = true; b.classList.remove("sel"); if (selection === b.dataset.val) selection = null; } });
    }
    const cl = ETAT.eleve.heros.classe;
    if (cl === "druide") Arene.soin(25);
    else if (cl === "mage") Arene.magie();
    else if (C.cri) Arene.aura("#ff5a3a");
    else if (C.esquive) Arene.aura("#8ad0ff");
    majEnjeux(); majCombat(); majBoutons();
  } catch (e) { Dialogue.alerte(e.message); }
});

$("#btn-potion").addEventListener("click", async () => {
  try {
    const nv = await api("/api/combat/potion", { cid: C.cid });
    if (nv.fini) { finCombat(nv.resultat); return; }
    const q = C.question; C = Object.assign(C, nv); C.question = q;
    ETAT.eleve.potions--; Arene.soin(30); majCombat();
  } catch (e) { Dialogue.alerte(e.message); }
});

$("#btn-fuir").addEventListener("click", async () => {
  if (zoneC.type === "raid") {
    if (!(await Dialogue.confirmer("Te replier ? Ta charge s'arrête là, sans aucune pénalité."))) return;
  } else if (zoneC.type === "revision") {
    if (!(await Dialogue.confirmer("Arrêter la révision ? Ce que tu as déjà revu est enregistré." + (ETAT.revision.obligatoire ? " Les donjons resteront fermés tant qu'elle n'est pas finie." : "")))) return;
  } else if (!(await Dialogue.confirmer("Fuir compte comme une DÉFAITE (perte d'or et d'XP" + (zoneC.type.startsWith("boss") ? ", tentative perdue" : "") + "). Fuir quand même ?"))) return;
  try { const r = await api("/api/combat/abandon", { cid: C.cid }); finCombat(r.resultat); }
  catch (e) { Dialogue.alerte(e.message); }
});

/* Récompenses de classe gagnées pendant ce combat (tous les 10 niveaux) : aperçu sur le héros + « Équiper ». */
function blocRecompenses(c, res) {
  const l = res.recompenses_classe || [];
  if (!l.length) return;
  const box = el("div", { class: "recompenses-gagnees" });
  for (const r of l) {
    const bt = el("button", { class: "btn petit" }, "Équiper");
    bt.onclick = async () => { try { await equiper(r.cat, r.id); bt.replaceWith(el("span", { class: "etat-objet" }, "✔ Équipé")); } catch (e) { Dialogue.alerte(e.message); } };
    box.append(el("div", { class: "recompense" }, apercuObjet(r.cat, r.id, 3),
      el("div", {}, el("small", {}, "Récompense " + nomClasseHeros(ETAT.eleve.heros.classe) + " · niveau " + r.niveau),
        el("b", {}, r.nom), el("small", {}, nomCategorie(r.cat))), bt));
  }
  c.append(el("h3", { class: "titre-recompense" }, "🎁 Nouvelle récompense de classe !"), box);
}

function finCharge(res) {
  const c = $("#modale-contenu"); c.innerHTML = "";
  const vaincu = res.issue === "vaincu";
  c.className = "panneau modale-contenu " + (vaincu ? "victoire" : res.issue === "repousse" ? "defaite" : "");
  const cv = el("canvas");
  if (vaincu || res.issue === "charge") peindre(cv, Sprites.dessinerAvatar(ETAT.eleve.heros.avatar, ETAT.palettes), 2);
  else Sprites.peindreMonstreZone(cv, zoneC, 4);
  c.append(cv, el("h2", {}, { vaincu: "Le boss est vaincu !", charge: "Charge terminée", repousse: "Repoussé(e) !", repli: "Repli" }[res.issue] || "Fin de la charge"));
  if (res.motif) c.append(el("p", {}, res.motif));
  const ligne = (a, b) => el("div", { class: "ligne-bilan" }, el("span", {}, a), el("b", {}, b));
  c.append(ligne("Bonnes réponses", res.ok + " / " + res.n), ligne("Dégâts portés au boss", "−" + res.degats_raid + " PV"),
    ligne("Expérience", "+" + (res.xp - res.xp_avant) + " XP"));
  if (res.niveau > res.niveau_avant) c.append(el("p", { class: "gros" }, "⭐ Niveau " + res.niveau + " atteint !"));
  blocRecompenses(c, res);
  c.append(el("button", { class: "btn principal", "data-retour": true, onclick: () => { fermerModale(); rendreCarte(); } }, "Retour au monde"));
  ouvrirModale();
}

function finRevision(res) {
  const c = $("#modale-contenu"), cv = el("canvas"); c.innerHTML = "";
  c.className = "panneau modale-contenu " + (res.terminee ? "victoire" : "");
  peindre(cv, Sprites.dessinerAvatar(ETAT.eleve.heros.avatar, ETAT.palettes), 2);
  const ligne = (a, b) => el("div", { class: "ligne-bilan" }, el("span", {}, a), el("b", {}, b));
  c.append(cv, el("h2", {}, res.terminee ? "Révision terminée !" : "Révision interrompue"),
    ligne("Retrouvées du premier coup", res.ok + " / " + res.n));
  if (res.rates) c.append(ligne("Ratées, puis rattrapées", res.rattrapees + " / " + res.rates));
  c.append(ligne("Expérience", "+" + (res.xp - res.xp_avant) + " XP"));
  if (res.prime) c.append(ligne("Or", "+" + res.prime));
  if (res.niveau > res.niveau_avant) c.append(el("p", { class: "gros" }, "⭐ Niveau " + res.niveau + " atteint !"));
  blocRecompenses(c, res);
  c.append(el("p", { class: "aide", style: "text-align:left" }, res.rates ? "Les questions ratées reviennent demain. Les autres attendront de plus en plus longtemps : c'est l'écart entre deux rappels qui fixe le souvenir."
    : "Ces questions reviendront plus tard, à intervalles de plus en plus longs : c'est ce qui fixe le souvenir."));
  c.append(el("div", { class: "actions-bas" }, el("button", { class: "btn principal", "data-retour": true, onclick: () => { fermerModale(); rendreCarte(); } }, "Retour au monde")));
  ouvrirModale();
}

function finCombat(res) {
  Arene.arreter();
  Son.arreterMusique();
  arreterSuiviRaid(); $("#fil-raid").classList.add("cache");
  if (res.raid) {
    clearInterval(minuteur);
    if (res.issue === "vaincu") Son.jouer("victoire"); else if (res.issue === "repousse") Son.jouer("defaite");
    finCharge(res); return;
  }
  if (res.revision) { clearInterval(minuteur); if (res.terminee) Son.jouer("victoire"); finRevision(res); return; }
  if (!res.interrompu) Son.jouer(res.victoire ? "victoire" : "defaite");
  clearInterval(minuteur);
  const c = $("#modale-contenu"); c.innerHTML = "";
  c.className = "panneau modale-contenu " + (res.victoire ? "victoire" : "defaite");
  const cv = el("canvas");
  if (res.victoire) peindre(cv, Sprites.dessinerAvatar(ETAT.eleve.heros.avatar, ETAT.palettes), 2);
  else Sprites.peindreMonstreZone(cv, zoneC, 4);
  c.append(cv, el("h2", {}, res.victoire ? "Victoire !" : res.interrompu ? "Combat interrompu" : "Défaite…"));
  if (res.motif) c.append(el("p", {}, res.motif));
  const ligne = (a, b) => el("div", { class: "ligne-bilan" }, el("span", {}, a), el("b", {}, b));
  c.append(ligne("Bonnes réponses", res.ok + " / " + res.n));
  if (res.score != null) c.append(ligne("Score d'évaluation", res.score + " %"));
  c.append(ligne("Expérience", (res.xp - res.xp_avant >= 0 ? "+" : "") + (res.xp - res.xp_avant) + " XP"));
  c.append(ligne("Or", (res.or - res.or_avant >= 0 ? "+" : "") + (res.or - res.or_avant)));
  if (res.niveau > res.niveau_avant) c.append(el("p", { class: "gros" }, "⭐ Niveau " + res.niveau + " atteint !"));
  blocRecompenses(c, res);
  if (res.carte_debloquee) { const cd = res.carte_debloquee;
    c.append(el("p", { class: "gros carte-debloquee" }, "🗝 Point " + cd.point + " déverrouillé : " + cd.nom +
      (cd.ouverte ? " ! Le passage est ouvert." : ". Il s'ouvrira dès que ton professeur l'aura ouvert à la classe."))); }
  if (!res.victoire && !res.interrompu) c.append(el("p", { class: "aide", style: "text-align:left" },
    "Les questions ratées reviendront dans ta révision du jour. Relis les explications : c'est en comprenant tes erreurs que tu progresses."));
  else if (res.premiere) c.append(el("p", { class: "gros" }, "Première victoire dans cette zone : récompense complète !"));
  c.append(el("button", { class: "btn principal", "data-retour": true, onclick: () => { fermerModale(); rendreCarte(); } }, "Retour au monde"));
  ouvrirModale();
}

/* ============================================================ DÉMARRAGE */
(async function () {
  if (JETON) {
    try { await rafraichir(); demarrer(); return; } catch (e) { /* session expirée */ }
  }
  initConnexion();
})();
