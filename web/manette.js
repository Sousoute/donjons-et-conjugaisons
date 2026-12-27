/* Jouer à la manette (DualShock 4, et toute manette que le navigateur reconnaît comme « standard »).
 *
 * Ce fichier ne connaît pas le jeu : il lit la manette, déplace un cadre d'un élément à l'autre et appelle les actions
 * de l'écran en cours. Chaque écran est décrit par un « contexte », relu à chaque image :
 *
 *   Manette.demarrer(() => ({
 *     cle,        // change quand l'écran change : le cadre repart alors de « depart »
 *     racine,     // élément (ou liste d'éléments) dont les boutons se parcourent
 *     depart,     // sélecteurs du premier élément à encadrer, par ordre de préférence
 *     auto,       // false : aucun cadre tant que l'élève n'a pas touché une direction (réponses à une question)
 *     exclure,    // sélecteur des éléments que le cadre ne doit pas atteindre
 *     boutons,    // { rond: fn, triangle: fn, … } ; sans « croix », ✕ clique l'élément encadré
 *     manche,     // fn(x, y) : les directions vont au jeu, et non au cadre
 *     aide,       // texte (HTML) de la ligne d'aide, en bas de l'écran
 *   }));          // null : la manette n'agit pas (fondu, chargement)
 *
 * Deux protections contre le ✕ martelé : il n'agit que sur un élément déjà encadré à l'écran, et jamais dans les
 * 300 ms qui suivent un changement d'écran.
 * Ce fichier existe en deux copies identiques : web/manette.js et application/menu/manette.js (vérifié par tests/test_manette.py).
 */
const Manette = (() => {
  const NOMS = { 0: "croix", 1: "rond", 2: "carre", 3: "triangle", 4: "l1", 5: "r1", 9: "options" };
  const SYMBOLES = { croix: "✕", rond: "○", carre: "□", triangle: "△", l1: "L1", r1: "R1", options: "OPTIONS" };
  const NAVIGABLES = "button, summary, input, textarea, a[href], .cliquable";
  const SEUIL_MARCHE = 0.3, SEUIL_CADRE = 0.55, PROTECTION = 300, REPETITION = [400, 130];
  // couleur neutre : dans le jeu, le vert et le rouge disent « juste » et « faux »
  const STYLE = `
.bt { display: inline-block; min-width: 1.5em; padding: 0 .35em; margin: 0 .15em; border-radius: 1em; background: #efe6d2; color: #1b1420; font: bold .92em/1.5em "DejaVu Sans", sans-serif;
  text-align: center; box-shadow: 0 1px 0 #000; }
.bt::before { content: attr(data-b); }
body:not(.manette) .pour-manette, body.manette .pour-clavier { display: none !important; }
body.manette .manette-ici { outline: 4px solid #ffc53d !important; outline-offset: 2px; box-shadow: 0 0 0 7px #000, 0 0 16px 7px #ffc53d !important; }
.manette-aide { position: fixed; left: 50%; bottom: 4px; transform: translateX(-50%); z-index: 1100; pointer-events: none; white-space: nowrap;
  background: #0b0810f2; color: #e8dcc0; border: 1px solid #7a5a2a; padding: 3px 14px; font: 14px/1.6 "DejaVu Sans", sans-serif; }
body:not(.manette) .manette-aide, .manette-aide:empty { display: none; }
body.manette, body.manette * { cursor: none !important; }`;

  const touche = n => `<i class="bt" data-b="${SYMBOLES[n]}"></i>`;
  let lire = () => null, rafId = 0, dernier = 0;
  let avant = null;                        // boutons enfoncés à l'image précédente (null : on vient d'arriver)
  let ctx = null, cleVue, depuis = 0, mancheActif = null;
  let ici = null, trace = null;            // élément encadré ; sa place et son nom, pour le retrouver si l'écran est redessiné
  let dirTenue = null, prochaine = 0, aide = null;

  /* ---------------------------------------------------------------- lecture de la manette */
  function normaliser(p) {
    const b = i => !!(p.buttons[i] && p.buttons[i].pressed), a = i => p.axes[i] || 0;
    if (p.mapping === "standard") return { b: Object.keys(NOMS).filter(b).map(i => NOMS[i]), g: [a(0), a(1)], d: a(3), croix: [b(15) - b(14), b(13) - b(12)] };
    // DualShock 4 lue telle que Linux la donne (navigateur qui ne la reconnaît pas) : △ et □ inversés, croix sur les axes 6 et 7
    if (/054c|sony|dualshock|wireless controller/i.test(p.id) && p.axes.length >= 8)
      return { b: [0, 1, 3, 2, 4, 5].map((r, i) => b(r) ? NOMS[i] : null).concat(b(9) ? "options" : null).filter(Boolean), g: [a(0), a(1)], d: a(4), croix: [Math.round(a(6)), Math.round(a(7))] };
    return null;
  }
  function etat() {
    const l = Array.from(navigator.getGamepads ? navigator.getGamepads() : []).filter(p => p && p.connected).map(normaliser).filter(Boolean);
    if (!l.length) return null;
    const fort = f => l.map(f).reduce((x, y) => Math.abs(y) > Math.abs(x) ? y : x, 0);
    return { b: new Set(l.flatMap(p => p.b)), g: [fort(p => p.g[0]), fort(p => p.g[1])], d: fort(p => p.d), croix: [fort(p => p.croix[0]), fort(p => p.croix[1])] };
  }

  /* ---------------------------------------------------------------- le cadre */
  const visible = e => e.isConnected && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden";
  const racines = () => [].concat(ctx.racine).filter(Boolean);
  const dedans = e => racines().some(r => r.contains(e)) && !(ctx.exclure && e.closest(ctx.exclure));
  const candidats = () => racines().flatMap(r => Array.from(r.querySelectorAll(NAVIGABLES))).filter(e => !e.disabled && visible(e) && dedans(e));
  const milieu = r => [r.left + r.width / 2, r.top + r.height / 2];
  const nom = e => [e.tagName, e.getAttribute("aria-label") || e.textContent.trim(), e.getAttribute("style") || ""].join("|");
  const ecrit = e => !!e && (e.tagName === "TEXTAREA" || (e.tagName === "INPUT" && !["checkbox", "radio", "range", "button"].includes(e.type)));

  function encadrer(e, defiler = true) {
    if (ici && ici !== e) ici.classList.remove("manette-ici");
    ici = e; if (!e) { trace = null; return; }
    e.classList.add("manette-ici");
    const f = document.activeElement;
    if (f && f !== e && f !== document.body && f.blur && !(ecrit(f) && !defiler)) f.blur();
    if (defiler) e.scrollIntoView({ block: "nearest", inline: "nearest" });
    trace = { r: e.getBoundingClientRect(), nom: nom(e) };
  }
  function premier() {
    for (const s of ctx.depart || []) for (const r of racines()) { const e = Array.from(r.querySelectorAll(s)).find(x => visible(x) && dedans(x)); if (e) return e; }
    return candidats()[0] || null;
  }
  function plusProche(l, r) {
    const [x, y] = milieu(r), d = e => { const [a, b] = milieu(e.getBoundingClientRect()); return Math.hypot(a - x, b - y); };
    return l.reduce((m, e) => !m || d(e) < d(m) ? e : m, null);
  }
  // le cadre suit l'écran : nouvel écran, ou même écran redessiné
  function tenirCadre() {
    if (!ctx || !ctx.racine) { if (ici) encadrer(null); return; }
    if (ici && visible(ici) && dedans(ici)) return;
    const t = trace, l = t ? candidats() : [];
    if (t && l.length) {
      const memes = l.filter(e => nom(e) === t.nom);
      encadrer(plusProche(memes.length ? memes : l, t.r), false);
    } else { encadrer(null); if (ctx.auto !== false) { const e = premier(); if (e) encadrer(e, false); } }
  }
  function defileur(e) {
    for (; e && e !== document.body; e = e.parentElement) if (e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)) return e;
    return document.scrollingElement;
  }
  function defiler(dy) { defileur(ici || racines()[0]).scrollBy(0, dy); }

  function deplacer(dx, dy) {
    if (!ici) { const e = premier(); if (e) encadrer(e); return; }
    if (dx && ici.type === "range") {      // curseur de volume : gauche et droite le règlent
      if (dx > 0) ici.stepUp(); else ici.stepDown();
      ["input", "change"].forEach(t => ici.dispatchEvent(new Event(t, { bubbles: true }))); return;
    }
    const l = candidats().filter(e => e !== ici), r = ici.getBoundingClientRect();
    // le stick droit a fait défiler la page : on repart de ce qui est à l'écran
    if (r.bottom < 0 || r.top > innerHeight) { const v = l.filter(e => { const q = e.getBoundingClientRect(); return q.top >= 0 && q.bottom <= innerHeight; }); if (v.length) { encadrer(plusProche(v, r)); return; } }
    const [x, y] = milieu(r); let mieux = null, score = Infinity;
    for (const e of l) {
      const q = e.getBoundingClientRect(), [a, b] = milieu(q);
      const avance = dx ? (a - x) * dx : (b - y) * dy; if (avance < 2) continue;
      // un élément sur la même rangée (ou colonne) passe avant un élément plus proche mais décalé
      const chevauche = dx ? Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) : Math.min(r.right, q.right) - Math.max(r.left, q.left);
      if (dx && chevauche <= 0) continue;
      const ecart = dx ? Math.abs(b - y) : Math.abs(a - x), s = avance + (chevauche > 0 ? ecart * 0.1 : ecart * 2);
      if (s < score) { score = s; mieux = e; }
    }
    if (mieux) encadrer(mieux); else if (dy) defiler(dy * 90);
  }
  function valider() {
    if (!ici || !visible(ici) || ici.disabled) return;
    if (ecrit(ici)) ici.focus(); else ici.click();
  }

  /* ---------------------------------------------------------------- boîtes de dialogue (dialogue.js), dans le jeu comme dans le menu */
  function boite() {
    const d = document.querySelector(".dlg-fond"); if (!d) return null;
    const annuler = d.querySelector(".dlg-annuler");
    return { cle: d, racine: d, depart: [".dlg-annuler", ".dlg-ok"], boutons: { rond: () => (annuler || d.querySelector(".dlg-ok")).click() },
      aide: touche("croix") + " valider" + (annuler ? " · " + touche("rond") + " annuler" : "") };
  }

  /* ---------------------------------------------------------------- à chaque image */
  function arreterManche() { if (mancheActif) { mancheActif(0, 0); mancheActif = null; } }
  function mode(oui) { document.body.classList.toggle("manette", oui); }
  function tour(ts) {
    rafId = 0;
    const m = etat();
    if (!m) { arreterManche(); avant = null; return; }     // débranchée : on repart à « gamepadconnected »
    rafId = requestAnimationFrame(tour);
    const dt = Math.min(50, ts - dernier); dernier = ts;
    if (!document.hasFocus()) { arreterManche(); avant = m.b; dirTenue = null; return; }
    // un bouton déjà enfoncé en arrivant sur la page n'est pas un appui
    const appuis = avant ? [...m.b].filter(n => !avant.has(n)) : []; const arrivee = !avant; avant = m.b;
    const pousse = Math.hypot(m.g[0], m.g[1]) > SEUIL_MARCHE, etaitActif = document.body.classList.contains("manette");
    if (!arrivee && (appuis.length || pousse || m.croix[0] || m.croix[1] || Math.abs(m.d) > SEUIL_MARCHE)) mode(true);

    ctx = boite() || lire();
    const cle = ctx ? ctx.cle : null;
    if (cle !== cleVue) { cleVue = cle; depuis = ts; encadrer(null); }
    if (!ctx || !ctx.manche) arreterManche();
    if (!document.body.classList.contains("manette")) return;      // le cadre garde sa place : effleurer le pavé tactile (une souris, sous Linux) ne la fait pas perdre
    const texte = (ctx && ctx.aide) || "";
    if (aide.dataset.t !== texte) { aide.dataset.t = texte; aide.innerHTML = texte; }
    if (!ctx) return;
    const cadreVu = etaitActif && !!ici; tenirCadre();

    // directions
    let dx = m.croix[0], dy = m.croix[1];
    if (ctx.manche) {
      if (!dx && !dy && pousse) [dx, dy] = m.g;
      mancheActif = ctx.manche; ctx.manche(dx, dy);
    } else if (ctx.racine) {
      if (!dx && !dy && Math.hypot(m.g[0], m.g[1]) > SEUIL_CADRE) { if (Math.abs(m.g[0]) > Math.abs(m.g[1])) dx = Math.sign(m.g[0]); else dy = Math.sign(m.g[1]); }
      if (dx) dy = 0;
      const d = dx || dy ? dx + "," + dy : null;
      if (d && (d !== dirTenue || ts >= prochaine)) {
        prochaine = ts + REPETITION[d === dirTenue ? 1 : 0];
        if (cadreVu || !ici) deplacer(dx, dy);          // premier appui : il montre seulement où est le cadre
      }
      dirTenue = d;
      if (Math.abs(m.d) > SEUIL_MARCHE) defiler(m.d * dt * 1.1);
    }
    // boutons
    for (const n of appuis) {
      const f = ctx.boutons && ctx.boutons[n];
      if (n === "croix" && ts - depuis < PROTECTION) continue;
      if (f) { f(); break; }
      if (n === "croix" && cadreVu) { valider(); break; }
    }
  }
  function lancer() { if (!rafId) { dernier = performance.now(); rafId = requestAnimationFrame(tour); } }

  function demarrer(f) {
    lire = f;
    const s = document.createElement("style"); s.textContent = STYLE; document.head.append(s);
    aide = document.createElement("div"); aide.className = "manette-aide"; aide.setAttribute("aria-hidden", "true"); document.body.append(aide);
    addEventListener("gamepadconnected", lancer); addEventListener("gamepaddisconnected", lancer);
    // retour au clavier ou à la souris : l'aide et le cadre s'effacent. Écrire une réponse au clavier ne compte pas.
    addEventListener("keydown", e => { if (!ecrit(e.target)) mode(false); }, true);
    addEventListener("pointerdown", () => mode(false), true);
    addEventListener("mousemove", e => { if (e.movementX || e.movementY) mode(false); }, true);
    lancer();
  }
  return { demarrer, touche };
})();
