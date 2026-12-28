/* Menu titre de l'application */
"use strict";
const A = window.grimoireApp;
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
let reglages = {};

/* ---------------------------------------------------------------- sons du menu */
const Audio2 = (() => {
  let musique = null, clic = null, ctx = null;
  async function blob(nom) {
    const b = await A.sonMenu(nom);
    return b ? URL.createObjectURL(new Blob([b], { type: "audio/mpeg" })) : null;
  }
  async function demarrerMusique() {
    if (musique || !(reglages.volumeMusique > 0)) return;
    const url = await blob("menu"); if (!url) return;
    musique = new Audio(url); musique.loop = true; musique.volume = 0;
    const v = reglages.volumeMusique;
    musique.play().then(() => {   // fondu d'entrée sur 2 s
      let t = 0; const i = setInterval(() => { t += 0.05; musique.volume = Math.min(v, v * t / 2); if (t >= 2) clearInterval(i); }, 50);
    }).catch(() => {
      // lecture refusée avant un geste de l'utilisateur : on réessaie au premier clic ou touche
      const go = () => { musique.volume = v; musique.play().catch(() => {}); };
      addEventListener("pointerdown", go, { once: true }); addEventListener("keydown", go, { once: true });
    });
  }
  async function chargerClic() {
    const b = await A.sonMenu("clic"); if (!b) return;
    try {
      ctx = ctx || new AudioContext();
      clic = await ctx.decodeAudioData(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
    } catch (e) { clic = null; }
  }
  function jouerClic() {
    if (!clic || !(reglages.volumeEffets > 0)) return;
    if (ctx.state === "suspended") ctx.resume();
    const s = ctx.createBufferSource(), g = ctx.createGain();
    g.gain.value = reglages.volumeEffets; s.buffer = clic; s.connect(g).connect(ctx.destination); s.start();
  }
  return {
    async init() { await Promise.all([demarrerMusique(), chargerClic()]); },
    jouerClic,
    volumeMusique(v) { if (musique) { musique.volume = v; if (v > 0 && musique.paused) musique.play().catch(() => {}); } else if (v > 0) demarrerMusique(); },
  };
})();
document.addEventListener("click", e => { if (e.target.closest("button, summary")) Audio2.jouerClic(); }, true);

function panneau(nom) {
  $$(".panneau").forEach(p => p.classList.toggle("actif", p.id === "p-" + nom));
  if (nom === "jouer") rechercher();
  if (nom === "heberger") majHote();
  if (nom === "parametres") {
    $("#opt-plein").checked = !!reglages.pleinEcran; $("#opt-eleve").checked = !!reglages.posteEleve; $("#opt-adresse").value = reglages.adresse || "";
    $("#opt-vol-musique").value = reglages.volumeMusique; $("#opt-vol-effets").value = reglages.volumeEffets;
  }
  const premier = document.querySelector(".panneau.actif button"); if (premier) premier.focus();
}
$$("[data-aller]").forEach(b => b.addEventListener("click", () => panneau(b.dataset.aller)));
document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("#p-principal").classList.contains("actif")) panneau("principal"); });

function erreur(msg) { const e = $("#erreur"); e.textContent = msg || ""; e.classList.toggle("cache", !msg); }

/* ---------------------------------------------------------------- jouer */
async function rechercher() {
  const liste = $("#serveurs"); liste.innerHTML = "";
  $("#recherche").textContent = "Recherche du serveur de la classe sur le réseau…";
  const trouves = await A.decouvrir();
  if (reglages.adresse) {
    const t = await A.tester(reglages.adresse);
    if (t.ok && !trouves.some(s => t.url.endsWith(s.ip + ":" + s.port))) trouves.push({ url: t.url, nom: "Adresse mémorisée (" + reglages.adresse + ")" });
  }
  if (!trouves.length) {
    $("#recherche").textContent = "Aucun serveur trouvé. Vérifiez que le poste du professeur a lancé « Héberger la partie », puis cherchez à nouveau.";
    $("#manuel").open = true;
    return;
  }
  $("#recherche").textContent = trouves.length === 1 ? "Serveur trouvé :" : trouves.length + " serveurs trouvés :";
  // rapporter la musique et le clic du serveur de la classe, puis les jouer tout de suite
  const base = (trouves[0].url || ("http://" + trouves[0].ip + ":" + trouves[0].port)).replace(/\/$/, "");
  A.synchroniserSons(base).then(ok => { if (ok) Audio2.init(); });
  // copie des images et musiques du jeu sur ce poste (en arrière-plan ; seuls les fichiers nouveaux ou modifiés)
  A.synchroniserMedias(base).catch(() => {}).then(() => A.verifierMaj(base)).catch(() => {});
  trouves.forEach((s, i) => {
    const url = s.url || ("http://" + s.ip + ":" + s.port);
    const b = document.createElement("button");
    b.className = "entree"; b.textContent = "⚔ Rejoindre : " + s.nom + (s.ip ? "  (" + s.ip + ":" + s.port + ")" : "");
    b.addEventListener("click", () => A.aller(url + "/"));
    liste.append(b);
    if (i === 0) b.focus();
  });
}
$("#btn-rechercher").addEventListener("click", rechercher);
async function connexionManuelle() {
  const adr = $("#adresse").value.trim(); if (!adr) return;
  $("#msg-manuel").textContent = "Test de " + adr + "…";
  const t = await A.tester(adr);
  if (!t.ok) { $("#msg-manuel").textContent = "Échec : " + t.erreur + "."; return; }
  reglages = await A.ecrireReglages({ adresse: adr });
  A.aller(t.url + "/");
}
$("#btn-connecter").addEventListener("click", connexionManuelle);
$("#adresse").addEventListener("keydown", e => { if (e.key === "Enter") connexionManuelle(); });

/* ---------------------------------------------------------------- héberger */
async function majHote() {
  const info = await A.etatServeur();
  $("#hote-arrete").classList.toggle("cache", !!info);
  $("#hote-actif").classList.toggle("cache", !info);
  const eh = $("#etat-hote");
  eh.classList.toggle("cache", !info);
  if (info) {
    $("#adresses").innerHTML = "";
    info.ips.forEach(ip => { const d = document.createElement("div"); d.textContent = ip + ":" + info.port; $("#adresses").append(d); });
    eh.textContent = "✦ Ce poste héberge la partie (port " + info.port + ").";
  }
  return info;
}
$("#btn-lancer").addEventListener("click", async () => {
  erreur(""); $("#btn-lancer").disabled = true; $("#btn-lancer").textContent = "Lancement…";
  try { await A.heberger(); await majHote(); }
  catch (e) { erreur(String(e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, "")); }
  $("#btn-lancer").disabled = false; $("#btn-lancer").textContent = "Lancer le serveur";
});
$("#btn-arreter").addEventListener("click", async () => {
  if (!(await Dialogue.confirmer("Arrêter le serveur ? Les élèves seront déconnectés (leur progression est enregistrée)."))) return;
  await A.arreterServeur(); majHote();
});
$("#btn-jouer-local").addEventListener("click", async () => { const i = await A.etatServeur(); if (i) A.aller("http://127.0.0.1:" + i.port + "/"); });
$("#btn-oubli").addEventListener("click", async () => { const i = await A.etatServeur(); if (i) A.aller("http://127.0.0.1:" + i.port + "/prof?oubli"); });
$("#btn-prof-local").addEventListener("click", async () => { const i = await A.etatServeur(); if (i) A.aller("http://127.0.0.1:" + i.port + "/prof"); });
$("#btn-donnees").addEventListener("click", () => A.ouvrirDonnees());

$("#btn-espace-prof").addEventListener("click", async () => {
  erreur("");
  const i = await A.etatServeur();
  if (i) return A.aller("http://127.0.0.1:" + i.port + "/prof");
  const t = await A.decouvrir();
  if (t.length) return A.aller("http://" + t[0].ip + ":" + t[0].port + "/prof");
  erreur("Aucun serveur trouvé. Lancez d'abord « Héberger la partie » sur le poste du professeur.");
});

/* ---------------------------------------------------------------- paramètres */
$("#btn-sauver").addEventListener("click", async () => {
  reglages = await A.ecrireReglages({ pleinEcran: $("#opt-plein").checked, posteEleve: $("#opt-eleve").checked, adresse: $("#opt-adresse").value.trim(),
    volumeMusique: +$("#opt-vol-musique").value, volumeEffets: +$("#opt-vol-effets").value });
  document.body.classList.toggle("poste-eleve", !!reglages.posteEleve);
  panneau("principal");
});
// aperçu immédiat du volume (enregistré avec « Enregistrer »)
$("#opt-vol-musique").addEventListener("input", e => Audio2.volumeMusique(+e.target.value));
$("#opt-vol-effets").addEventListener("change", e => { const v = reglages.volumeEffets; reglages.volumeEffets = +e.target.value; Audio2.jouerClic(); reglages.volumeEffets = v; });
$("#btn-quitter").addEventListener("click", () => A.quitter());

/* ---------------------------------------------------------------- fond animé : château, lune, braises */
(function fond() {
  const cv = $("#fond"), c = cv.getContext("2d");
  const P = 4; let w, h, braises = [], etoiles = [];
  function taille() {
    w = Math.ceil(innerWidth / P); h = Math.ceil(innerHeight / P); cv.width = w; cv.height = h;
    etoiles = Array.from({ length: 90 }, () => ({ x: Math.random() * w, y: Math.random() * h * 0.6, b: Math.random() }));
  }
  taille(); addEventListener("resize", taille);
  function chateau(x0, base, col) {
    c.fillStyle = col;
    const r = (x, y, ww, hh) => c.fillRect(x0 + x, base - y - hh, ww, hh);
    r(0, 0, 70, 22); r(6, 22, 12, 26); r(52, 22, 12, 26); r(26, 22, 18, 40); r(31, 62, 8, 8);
    for (let i = 0; i < 70; i += 6) r(i, 22, 3, 3);
    [[6, 48], [52, 48], [26, 62]].forEach(([x, y]) => { for (let i = 0; i < 12; i += 4) r(x + i, y, 2, 3); });
  }
  function boucle(t) {
    t /= 1000;
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#07050d"); g.addColorStop(0.6, "#1a0c14"); g.addColorStop(1, "#2a0c0c");
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    etoiles.forEach(s => { c.fillStyle = "rgba(220,210,255," + (0.3 + 0.5 * Math.abs(Math.sin(t + s.b * 9))) + ")"; c.fillRect(s.x | 0, s.y | 0, 1, 1); });
    // lune
    c.fillStyle = "#e9d3a1"; c.beginPath(); c.arc(w * 0.78, h * 0.2, 12, 0, 7); c.fill();
    c.fillStyle = "#07050d"; c.beginPath(); c.arc(w * 0.78 + 5, h * 0.2 - 3, 11, 0, 7); c.fill();
    // collines et château
    c.fillStyle = "#0d0710"; for (let x = 0; x < w; x++) c.fillRect(x, h * 0.78 + Math.sin(x / 23) * 6, 1, h);
    chateau(Math.round(w * 0.12), Math.round(h * 0.8), "#0a0509");
    c.fillStyle = "#e0912f"; c.fillRect(Math.round(w * 0.12) + 33, Math.round(h * 0.8) - 52, 2, 3);
    c.fillStyle = "#050206"; for (let x = 0; x < w; x++) c.fillRect(x, h * 0.88 + Math.sin(x / 11 + 2) * 3, 1, h);
    // braises
    if (braises.length < 70) braises.push({ x: Math.random() * w, y: h + 2, v: 4 + Math.random() * 10, d: Math.random() * 6 });
    braises.forEach(b => { b.y -= b.v / 60; b.x += Math.sin(t * 2 + b.d) * 0.15; });
    braises = braises.filter(b => b.y > h * 0.25);
    braises.forEach(b => { c.fillStyle = "rgba(255," + (90 + (b.d * 20 | 0)) + ",30," + Math.min(1, (b.y - h * 0.25) / (h * 0.4)) + ")"; c.fillRect(b.x | 0, b.y | 0, 1, 1); });
    requestAnimationFrame(boucle);
  }
  requestAnimationFrame(boucle);
})();

/* ---------------------------------------------------------------- copie locale des images et musiques */
const taille = n => n < 1048576 ? Math.max(1, Math.round(n / 1024)) + " Ko" : (n / 1048576).toFixed(1).replace(".", ",") + " Mo";
function texteMedias(d) {
  if (d.heberge) return "Ce poste héberge la partie : ses images et musiques sont déjà sur place.";
  if (d.enCours) return d.total ? "Copie des images et musiques sur ce poste : " + d.fait + " / " + d.total + " (" + taille(d.octets) + " sur " + taille(d.octetsTotal) + ")…"
    : "Vérification des images et musiques…";
  if (d.erreur) return "Copie interrompue (" + d.erreur + "). " + d.nb + " fichier(s) déjà sur ce poste ; la suite se fera à la prochaine connexion.";
  if (!d.derniere) return d.nb ? d.nb + " fichier(s) sur ce poste (" + taille(d.taille) + ")." : "Rien n'est encore copié sur ce poste.";
  const quand = new Date(d.derniere).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
  return d.nb ? "✔ " + d.nb + " fichier(s) sur ce poste (" + taille(d.taille) + "), à jour le " + quand + "."
    : "✔ Le serveur n'a ni image ni musique ajoutée : rien à copier (vérifié le " + quand + ").";
}
function afficherMedias(d) {
  for (const id of ["#medias-jouer", "#medias-param"]) {
    const b = $(id);
    b.querySelector(".medias-texte").textContent = texteMedias(d);
    b.classList.toggle("en-cours", !!(d.enCours && d.total));
    b.querySelector(".jauge-medias div").style.width = (d.total ? Math.round(100 * (d.octetsTotal ? d.octets / d.octetsTotal : d.fait / d.total)) : 0) + "%";
  }
  $("#medias-jouer").classList.toggle("cache", !(d.enCours || d.erreur || (d.derniere && Date.now() - new Date(d.derniere) < 60000)));
  $("#btn-medias").disabled = !!d.enCours || !!d.heberge;
}
A.surMedias(afficherMedias);
$("#btn-medias").addEventListener("click", async () => {
  const p = $("#medias-param .medias-texte");
  p.textContent = "Recherche du serveur de la classe…";
  let base = null;
  const trouves = await A.decouvrir();
  if (trouves.length) base = "http://" + trouves[0].ip + ":" + trouves[0].port;
  else if (reglages.adresse) { const t = await A.tester(reglages.adresse); if (t.ok) base = t.url; }
  if (!base) { p.textContent = "Serveur introuvable : lancez d'abord « Héberger la partie » sur le poste du professeur."; return; }
  try { afficherMedias(await A.synchroniserMedias(base)); } catch (e) { p.textContent = "Échec : " + e.message; }
});

/* ---------------------------------------------------------------- mise à jour de l'application depuis le poste du professeur */
function texteMaj(d) {
  switch (d.etat) {
    case "telechargement": return "⬇ Nouvelle version " + d.version + " : téléchargement depuis le poste du professeur… " +
      (d.total ? Math.floor(100 * d.fait / d.total) + " % (" + taille(d.fait) + " sur " + taille(d.total) + ")" : "") + (d.message ? " — reprise après : " + d.message : "");
    case "attente": return "⏳ Nouvelle version " + d.version + " : le poste du professeur l'envoie déjà à d'autres PC, ce poste attend son tour.";
    case "extraction": return "⚙ Nouvelle version " + d.version + " : installation sur ce poste…";
    case "prete": return "✔ La version " + d.version + " est installée sur ce poste. Elle démarrera au prochain lancement.";
    case "erreur": return "⚠ Mise à jour interrompue (" + d.message + ") : elle reprendra à la prochaine connexion.";
    default: return "";
  }
}
function afficherMaj(d) {
  const b = $("#maj"), t = texteMaj(d);
  b.classList.toggle("cache", !t);
  b.classList.toggle("en-cours", d.etat === "telechargement" && !!d.total);
  b.classList.toggle("prete", d.etat === "prete");
  b.classList.toggle("erreur", d.etat === "erreur");
  b.querySelector(".maj-texte").textContent = t;
  b.querySelector(".jauge-medias div").style.width = (d.total ? Math.round(100 * d.fait / d.total) : 0) + "%";
  $("#btn-maj").classList.toggle("cache", d.etat !== "prete");
}
A.surMaj(afficherMaj);
$("#btn-maj").addEventListener("click", async () => {
  if (!(await Dialogue.confirmer("Redémarrer le jeu sur la nouvelle version ? (quelques secondes)"))) return;
  A.redemarrerMaj().catch(e => erreur(String(e.message || e)));
});

/* ---------------------------------------------------------------- démarrage */
(async function () {
  reglages = await A.reglages();
  document.body.classList.toggle("poste-eleve", !!reglages.posteEleve);
  $("#version").textContent = "Version " + await A.version();
  A.installation().then(i => {
    const p = $("#installation"), txt = {
      "installee": "✔ Installé sur ce poste : l'icône « Donjons et Conjugaisons » est dans le menu des applications et sur le bureau.",
      "mise-a-jour": "✔ Mise à jour installée (" + i.avant + " → " + i.version + ") : l'icône lance désormais cette version.",
      "plus-recente": "⚠ Ce fichier est une ANCIENNE version (" + i.version + "). La version " + i.installee + " est installée sur ce poste : quittez et lancez le jeu par son icône.",
      "erreur": "⚠ Installation sur ce poste impossible : " + i.message,
    }[i.etat];
    if (!txt) return;
    p.textContent = txt; p.classList.remove("cache"); p.classList.toggle("alerte", i.etat === "plus-recente" || i.etat === "erreur");
  }).catch(() => {});
  const q = new URLSearchParams(location.search);
  if (q.get("erreur")) erreur(q.get("erreur"));
  majHote();
  afficherMedias(await A.etatMedias());
  afficherMaj(await A.etatMaj());
  $(".entree").focus();
  Audio2.init();
})();

/* ---------------------------------------------------------------- manette (voir manette.js) */
Manette.demarrer(() => {
  const p = $(".panneau.actif"), trouve = !!$("#serveurs button"), T = Manette.touche, principal = p.id === "p-principal";
  return { cle: p.id + (p.id === "p-jouer" && trouve ? "+" : ""), racine: [$("#maj"), p], depart: ["#serveurs button", ".entree", ".bouton"],
    aide: T("croix") + " valider" + (principal ? "" : " · " + T("rond") + " retour"), boutons: { rond: () => { if (!principal) panneau("principal"); } } };
});
