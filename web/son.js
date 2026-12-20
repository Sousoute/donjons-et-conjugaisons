/* Effets sonores déposés par l'enseignant (Réglages → Sons). Silencieux si aucun fichier. */
"use strict";
const Son = (() => {
  let ctx = null, dispo = {}, tampons = {}, volume = 0.8, volumeMusique = 0.5, piste = null;
  let pisteMonde = null, urlMonde = null, derniereCarte = null;
  let actif = localStorage.getItem("grimoire-son") !== "0";
  const pret = (async () => {
    try { dispo = await (await fetch("/api/sons")).json(); } catch (e) { dispo = {}; }
    try {   // volume choisi dans les Paramètres de l'application
      const r = window.grimoireApp && await window.grimoireApp.reglages();
      if (r && typeof r.volumeEffets === "number") volume = r.volumeEffets;
      if (r && typeof r.volumeMusique === "number") volumeMusique = r.volumeMusique;
    } catch (e) {}
  })();

  function contexte() {
    if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }
  async function tampon(nom) {
    if (!dispo[nom]) return null;
    if (!tampons[nom]) tampons[nom] = (async () => {
      const r = await fetch("/sons/" + nom + ".mp3?v=" + dispo[nom].v);
      if (!r.ok) throw new Error("son absent");
      return contexte().decodeAudioData(await r.arrayBuffer());
    })().catch(() => null);
    return tampons[nom];
  }
  async function jouer(nom) {
    await pret;
    if (!actif || !dispo[nom] || volume <= 0) return;
    const c = contexte(); if (!c) return;
    const t = await tampon(nom); if (!t) return;
    const src = c.createBufferSource(), g = c.createGain();
    g.gain.value = volume; src.buffer = t; src.connect(g).connect(c.destination); src.start();
  }
  /* Téléportation : le MP3 déposé par l'enseignant (Réglages → Sons), sinon un bruissement montant synthétisé (≈ 1 s). */
  async function teleportation() {
    await pret;
    if (!actif || volume <= 0) return;
    if (dispo.teleportation) return jouer("teleportation");
    const c = contexte(); if (!c) return;
    const t0 = c.currentTime + 0.02, sortie = c.createGain();
    sortie.gain.value = volume * 0.32; sortie.connect(c.destination);
    // balayage montant
    const o = c.createOscillator(), g = c.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(180, t0); o.frequency.exponentialRampToValueAtTime(1400, t0 + 0.85);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.6, t0 + 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.0);
    o.connect(g).connect(sortie); o.start(t0); o.stop(t0 + 1.05);
    // scintillement : arpège cristallin
    [1047, 1319, 1568, 2093, 2637].forEach((f, i) => {
      const n = c.createOscillator(), gn = c.createGain(), d = t0 + 0.12 + i * 0.11;
      n.type = "triangle"; n.frequency.value = f;
      gn.gain.setValueAtTime(0.0001, d); gn.gain.exponentialRampToValueAtTime(0.25, d + 0.02); gn.gain.exponentialRampToValueAtTime(0.0001, d + 0.35);
      n.connect(gn).connect(sortie); n.start(d); n.stop(d + 0.4);
    });
  }
  /* Village : bruitage synthétisé (village.js) ou MP3 déposé par l'enseignant pour une interaction. */
  function bruitage(nom) {
    if (!actif || volume <= 0 || typeof Village === "undefined" || !Village.BRUITAGES[nom]) return;
    const c = contexte(); if (!c) return;
    const g = c.createGain(); g.gain.value = volume; g.connect(c.destination);
    Village.jouerBruitage(c, g, nom);
  }
  const tamponsUrl = {};
  async function jouerUrl(url) {
    if (!actif || volume <= 0) return;
    const c = contexte(); if (!c) return;
    if (!tamponsUrl[url]) tamponsUrl[url] = fetch(url).then(r => { if (!r.ok) throw new Error("absent"); return r.arrayBuffer(); })
      .then(b => c.decodeAudioData(b)).catch(() => { delete tamponsUrl[url]; return null; });
    const t = await tamponsUrl[url]; if (!t) return;
    const src = c.createBufferSource(), g = c.createGain();
    g.gain.value = volume; src.buffer = t; src.connect(g).connect(c.destination); src.start();
  }
  /* Lecture à voix haute (voix enregistrée par l'enseignant). Indépendante du bouton « sons coupés » :
     c'est une aide à la lecture, pas un effet. Une seule voix à la fois ; la musique baisse pendant qu'elle parle. */
  let voixEnCours = null;
  function arreterVoix() {
    if (!voixEnCours) return;
    const a = voixEnCours; voixEnCours = null; a.pause();
    if (pisteMonde && !pisteMonde.paused) fondre(pisteMonde, volumeMusique, 400);
    if (piste) fondre(piste, volumeMusique, 400);
  }
  function voix(url) {
    arreterVoix(); if (!url) return;
    const a = new Audio(url); a.volume = 1; voixEnCours = a;
    if (pisteMonde && !pisteMonde.paused) fondre(pisteMonde, volumeMusique * 0.25, 300);
    if (piste) fondre(piste, volumeMusique * 0.25, 300);
    a.onended = () => { if (voixEnCours === a) arreterVoix(); };
    a.play().catch(() => { if (voixEnCours === a) arreterVoix(); });
  }
  /* Musique de combat : celle de la zone si l'enseignant en a déposé une, sinon « boss » ou « combat ». */
  function arreterMusique() {
    if (!piste) return;
    const a = piste; piste = null;
    let v = a.volume; const i = setInterval(() => { v -= 0.05; if (v <= 0) { clearInterval(i); a.pause(); a.src = ""; } else a.volume = v; }, 40);
  }
  /* Fondu de volume sur un élément <audio> ; un nouveau fondu annule le précédent. */
  function fondre(a, cible, duree, fin) {
    clearInterval(a._fondu);
    const v0 = a.volume, t0 = performance.now();
    a._fondu = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / duree);
      a.volume = Math.max(0, Math.min(1, v0 + (cible - v0) * k));
      if (k >= 1) { clearInterval(a._fondu); fin && fin(); }
    }, 40);
  }
  function lancer(a) {
    a.play().catch(() => addEventListener("pointerdown", () => { if (a === pisteMonde || a === piste) a.play().catch(() => {}); }, { once: true, capture: true }));
  }
  /* Musique d'exploration : celle de la carte si l'enseignant en a déposé une, sinon « monde ».
     Même musique qu'avant : elle reprend là où elle s'était arrêtée (pas de redémarrage à chaque combat). */
  function urlCarte(c) {
    if (c && c.musique) return "/medias/carte-" + c.id + "?v=" + c.musique.v;
    if (dispo.monde) return "/sons/monde.mp3?v=" + dispo.monde.v;
    return null;
  }
  function couperMonde(duree) {
    if (!pisteMonde) return;
    const a = pisteMonde; pisteMonde = null; urlMonde = null;
    fondre(a, 0, duree, () => { a.pause(); a.src = ""; });
  }
  async function musiqueMonde(c) {
    derniereCarte = c;
    await pret;
    if (piste) return;      // en combat, la musique de combat a la priorité
    const url = actif && volumeMusique > 0 ? urlCarte(c) : null;
    if (url && url === urlMonde) {
      if (pisteMonde.paused) lancer(pisteMonde);
      fondre(pisteMonde, volumeMusique, 900);
      return;
    }
    couperMonde(1000);      // fondu enchaîné : l'ancienne s'éteint pendant que la nouvelle monte
    if (!url) return;
    const a = new Audio(url); a.loop = true; a.volume = 0;
    pisteMonde = a; urlMonde = url;
    lancer(a); fondre(a, volumeMusique, 1500);
  }
  function pauseMonde() {
    if (!pisteMonde) return;
    const a = pisteMonde;
    fondre(a, 0, 400, () => a.pause());
  }
  async function musiqueCombat(z, monter) {
    await pret;
    arreterMusique();
    pauseMonde();
    if (!actif || volumeMusique <= 0) return;
    const boss = z.type === "boss" || z.type === "boss_lecon" || z.type === "raid";
    let url = null;
    if (z.musique) url = "/medias/mus-" + z.id + "?v=" + z.musique.v;
    else if (boss && dispo.boss) url = "/sons/boss.mp3?v=" + dispo.boss.v;
    else if (dispo.combat) url = "/sons/combat.mp3?v=" + dispo.combat.v;
    if (!url) return;
    const a = new Audio(url); a.loop = true; a.volume = monter ? 0 : volumeMusique; piste = a;
    lancer(a);
    if (monter) fondre(a, volumeMusique, 900);
  }
  /* Musique de la boutique (« boutique » dans Réglages → Sons) : elle remplace celle de la carte le temps de la visite. */
  let enBoutique = false;
  async function musiqueBoutique() {
    await pret;
    if (!dispo.boutique || !actif || volumeMusique <= 0) return;
    enBoutique = true;
    arreterMusique(); pauseMonde();
    const a = new Audio("/sons/boutique.mp3?v=" + dispo.boutique.v); a.loop = true; a.volume = 0; piste = a;
    lancer(a); fondre(a, volumeMusique, 900);
  }
  function quitterBoutique() {
    if (!enBoutique) return;
    enBoutique = false; arreterMusique();
    if (derniereCarte) musiqueMonde(derniereCarte);
  }
  // précharger les effets courts dès le premier geste (le navigateur interdit l'audio avant)
  addEventListener("pointerdown", () => { pret.then(() => ["clic", "victoire", "defaite", "coffre", "teleportation"].forEach(tampon)); }, { once: true, capture: true });

  return {
    jouer, teleportation, bruitage, jouerUrl, voix, arreterVoix, musiqueCombat, arreterMusique, musiqueMonde, musiqueBoutique, quitterBoutique,
    estActif: () => actif,
    basculer() {
      actif = !actif; localStorage.setItem("grimoire-son", actif ? "1" : "0");
      if (!actif) { arreterMusique(); couperMonde(300); } else if (derniereCarte) musiqueMonde(derniereCarte);
      return actif;
    },
    oublier(nom) { delete tampons[nom]; },
    async recharger() { try { dispo = await (await fetch("/api/sons")).json(); } catch (e) {} tampons = {}; return dispo; },
  };
})();
