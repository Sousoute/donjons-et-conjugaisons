/* Le jeu piloté par une fausse DualShock 4. Lancé par test_manette.py : node manette_navigateur.js <url> <code> <menu.html>
   CAPTURES=<dossier> enregistre une image de chaque écran. */
const { chromium } = require("playwright");
const [, , URL_JEU, PIN, MENU] = process.argv;
const N = { croix: 0, rond: 1, carre: 2, triangle: 3, l1: 4, r1: 5, options: 9, haut: 12, bas: 13, gauche: 14, droite: 15 };
let echecs = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "ÉCHEC ") + m); if (!c) echecs++; };

function fausseManette() {
  const p = { id: "Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)", index: 0, connected: true, mapping: "standard",
    axes: [0, 0, 0, 0], buttons: Array.from({ length: 18 }, () => ({ pressed: false, touched: false, value: 0 })), timestamp: 0 };
  window.__m = { p, la: true, brancher(v) { this.la = v; dispatchEvent(new Event(v ? "gamepadconnected" : "gamepaddisconnected")); } };
  navigator.getGamepads = () => window.__m.la ? [p, null, null, null] : [null, null, null, null];
}
(async () => {
  const nav = await chromium.launch();
  const page = await nav.newPage({ viewport: { width: 1366, height: 768 } });
  const erreurs = []; page.on("pageerror", e => erreurs.push(e.message));
  await page.addInitScript(fausseManette);
  const bouton = (n, v, p = page) => p.evaluate(([i, v]) => { __m.p.buttons[i] = { pressed: v, touched: v, value: +v }; }, [N[n], v]);
  const appui = async (n, p = page) => { await bouton(n, true, p); await p.waitForTimeout(60); await bouton(n, false, p); await p.waitForTimeout(60); };
  const croix = async (p = page) => { await p.waitForTimeout(330); await appui("croix", p); };
  const stick = (x, y) => page.evaluate(([x, y]) => { __m.p.axes[0] = x; __m.p.axes[1] = y; }, [x, y]);
  const cadre = (p = page) => p.evaluate(() => { const e = document.querySelector(".manette-ici"); return e && document.body.classList.contains("manette") ? (e.id || e.textContent.trim()) : null; });
  const actif = () => page.evaluate(() => document.querySelector(".ecran.actif").id);
  const modale = () => page.evaluate(() => !document.querySelector("#modale").classList.contains("cache"));
  const photo = async (n, p = page) => { if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + "/" + n + ".png" }); };
  // amène le cadre sur l'élément voulu par le plus court essai de directions, comme un joueur
  const aller = async (sel, p = page) => {
    for (let i = 0; i < 40; i++) {
      const d = await p.evaluate(sel => {
        const a = document.querySelector(".manette-ici"), b = document.querySelector(sel); if (a === b) return null; if (!a) return "bas";
        const r = a.getBoundingClientRect(), s = b.getBoundingClientRect(), dx = s.x + s.width / 2 - r.x - r.width / 2, dy = s.y + s.height / 2 - r.y - r.height / 2;
        const v = Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top) > 0;   // même rangée
        return v ? (dx > 0 ? "droite" : "gauche") : (dy > 0 ? "bas" : "haut");
      }, sel);
      if (!d) return true; await appui(d, p);
    }
    return false;
  };

  /* ---- arrivée sur la page, ✕ déjà enfoncé (il vient du menu de lancement) */
  await page.addInitScript(() => { __m.p.buttons[0] = { pressed: true, touched: true, value: 1 }; });
  await page.goto(URL_JEU); await page.waitForSelector("#liste-eleves button"); await page.waitForTimeout(500);
  ok(await page.isHidden("#bloc-pin"), "✕ resté enfoncé en changeant de page : rien n'est cliqué");
  await bouton("croix", false); await page.waitForTimeout(100);
  await appui("bas"); ok(await cadre() === "Léa", "connexion : le cadre arrive sur un nom (" + await cadre() + ")");
  await photo("1-connexion");
  await croix(); ok(await page.isVisible("#bloc-pin"), "✕ choisit le nom");
  await page.waitForTimeout(50); await appui("rond"); ok(await page.isHidden("#bloc-pin"), "○ revient à la liste des noms");
  await croix(); await page.waitForTimeout(350);
  for (const c of PIN) { ok(await aller(".pave button:nth-child(" + (c === "0" ? 11 : +c) + ")"), "code : chiffre atteint"); await appui("croix"); }
  await page.waitForSelector("#ecran-vestiaire.actif");

  /* ---- vestiaire : l'écran est redessiné à chaque choix */
  await page.waitForTimeout(400);
  await page.fill("#nom-heros", "Léa la Preuse");
  await aller(".selecteur button:last-child"); await croix(); const avant = await page.evaluate(() => [document.querySelector(".manette-ici") === document.querySelector(".selecteur button:last-child"), document.querySelector(".manette-ici").textContent]);
  ok(avant[0] && avant[1] === "▶", "vestiaire : le cadre reste sur ▶ quand l'écran se redessine");
  await photo("2-vestiaire");
  await aller("#btn-vestiaire-ok"); await croix(); await page.waitForSelector(".dlg-fond"); await page.waitForTimeout(100);
  ok(await cadre() === "Annuler", "confirmation : le cadre part sur « Annuler »");
  await appui("croix"); ok(await page.isVisible(".dlg-fond"), "✕ martelé dans les 300 ms : sans effet");
  await aller(".dlg-ok"); await croix(); await page.waitForSelector("#ecran-monde.actif"); await page.waitForTimeout(600);

  /* ---- monde */
  const pos = () => page.evaluate(() => { const p = Monde.position(); return [p.x, p.y]; });
  let a = await pos(), b, bouge = false;
  for (const [x, y] of [[0.6, 0.6], [-0.6, -0.6], [0.8, 0], [-0.8, 0]]) { a = await pos(); await stick(x, y); await page.waitForTimeout(350); b = await pos(); if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.3) bouge = true; }
  ok(bouge, "stick : le héros marche");
  await stick(0, 0.9); await page.waitForTimeout(100); await page.evaluate(() => __m.brancher(false)); await page.waitForTimeout(100);
  a = await pos(); await page.waitForTimeout(300); b = await pos(); ok(a[0] === b[0] && a[1] === b[1], "manette débranchée en marchant : le héros s'arrête");
  await stick(0, 0); await page.evaluate(() => __m.brancher(true)); await page.waitForTimeout(100);
  await stick(0.12, -0.1); a = await pos(); await page.waitForTimeout(300); b = await pos(); ok(a[0] === b[0] && a[1] === b[1], "stick qui dérive un peu : le héros ne bouge pas"); await stick(0, 0);
  await appui("haut"); ok(await page.isVisible(".aide-touches .pour-manette") && await page.isHidden(".aide-touches .pour-clavier"), "aide : boutons de la manette");
  await photo("3-monde");
  await page.keyboard.press("j"); ok(await page.isHidden(".aide-touches .pour-manette"), "aide : retour au clavier dès qu'on s'en sert");
  await appui("options"); ok(await modale(), "OPTIONS : menu pause"); await page.waitForTimeout(100); await photo("4-pause");
  await appui("options"); ok(!(await modale()), "OPTIONS : referme le menu pause");
  await appui("triangle"); ok(await actif() === "ecran-carte", "△ : carte du monde"); await page.waitForTimeout(400); await photo("5-carte");
  await appui("rond"); await page.waitForTimeout(400); ok(await actif() === "ecran-monde", "○ : retour au monde");
  // la même manette, telle que Linux la donne à un navigateur qui ne la reconnaît pas : △ est le bouton 2
  await page.evaluate(() => { __m.p.mapping = ""; __m.p.axes = [0, 0, -1, 0, 0, -1, 0, 0]; }); await page.waitForTimeout(60);
  await appui("carre"); ok(await actif() === "ecran-carte", "DualShock 4 non reconnue par le navigateur : △ ouvre la carte"); await page.waitForTimeout(60);
  await page.evaluate(() => { __m.p.axes[6] = 1; }); await page.waitForTimeout(60); await page.evaluate(() => { __m.p.axes[6] = 0; }); ok(/Les classes/.test(await cadre()), "… et la croix directionnelle déplace le cadre");
  await appui("rond"); await page.waitForTimeout(400); await page.evaluate(() => { __m.p.mapping = "standard"; __m.p.axes = [0, 0, 0, 0]; }); await page.waitForTimeout(60);
  await appui("carre"); ok(await page.isVisible("#menu-paroles"), "□ : parler"); await page.waitForTimeout(50); ok(await page.isHidden(".aide-touches"), "une seule ligne d'aide à la fois"); await page.waitForTimeout(100); await photo("6-paroles");
  await appui("rond"); ok(await page.isHidden("#menu-paroles"), "○ : referme les paroles");
  await appui("l1"); await page.waitForTimeout(50); ok(await aller("[data-vers=boutique]"), "L1 : barre du haut"); await croix();
  await page.waitForTimeout(400); ok(await actif() === "ecran-boutique", "boutique ouverte depuis la barre");
  await appui("r1"); ok(await page.evaluate(() => ongletBoutique) === "objets", "R1 : onglet suivant"); await page.waitForTimeout(50); ok(/Objets/.test(await cadre()), "boutique : le cadre suit l'onglet"); await page.waitForTimeout(100); await photo("7-boutique");
  await appui("l1"); await appui("rond"); await page.waitForTimeout(400);

  /* ---- village : une question coûte de l'or, ✕ martelé ne doit pas y répondre */
  let envois = 0; page.on("request", r => { if (r.url().endsWith("/api/village/interagir")) envois++; });
  const id = await page.evaluate(() => { const it = ETAT.village.interactions.find(i => i.question); if (it) ouvrirInteraction(it); return it && it.id; });
  ok(!!id, "un habitant pose une question");
  for (let i = 0; i < 12; i++) await croix();
  ok(await page.isVisible(".vil-choix") && envois === 0, "✕ martelé : tourne les pages mais ne répond pas");
  await appui("bas"); await page.waitForTimeout(50); ok(await page.evaluate(() => !!document.querySelector(".vil-choix .manette-ici")), "la croix fait apparaître le cadre sur une réponse"); await photo("8-village");
  await croix(); await page.waitForTimeout(400); ok(envois === 1, "✕ répond quand un choix est encadré");
  await appui("rond"); ok(!(await modale()), "○ : quitte la conversation");

  /* ---- leçon */
  await page.evaluate(() => ouvrirLecon(ETAT.cartes.find(c => c.id === "p01"))); await page.waitForSelector(".num-page"); await page.waitForTimeout(100);
  await appui("r1"); ok((await page.textContent(".num-page")).startsWith("Page 2"), "leçon : R1 tourne la page");
  await appui("l1"); ok((await page.textContent(".num-page")).startsWith("Page 1 "), "leçon : L1 revient"); await photo("9-lecon");
  await appui("rond"); ok(!(await modale()), "○ : ferme la leçon");

  /* ---- combat */
  const envoyees = []; page.on("request", r => { if (r.url().endsWith("/api/combat/repondre")) envoyees.push(JSON.parse(r.postData())); });
  await page.evaluate(() => { entrerCombat(ETAT.zones.find(z => z.id === "foret")); });
  await page.waitForSelector("#ecran-combat.actif"); await page.waitForTimeout(900);
  const poser = q => page.evaluate(q => { C.question = q; rendreQuestion(); }, q);
  await poser({ type: "qcm", enonce: "Quel est le sujet de « Le roi dort » ?", choix: ["Le roi", "dort", "roi dort", "Le"] }); await page.waitForTimeout(100);
  ok(await cadre() === null, "combat : aucune réponse encadrée d'office"); await photo("10-combat-debut");
  await croix(); await appui("triangle"); await appui("carre"); ok(envoyees.length === 0, "sans réponse choisie, ni ✕ ni △ ni □ n'envoient");
  await appui("bas"); ok(await cadre() === "Le roi", "la croix encadre la première réponse");
  await appui("droite"); ok(await cadre() === "dort", "puis passe à sa voisine");
  await page.mouse.move(300, 300); await page.mouse.move(320, 310); await page.waitForTimeout(60); ok(await cadre() === null, "souris ou pavé tactile : le cadre s'efface");
  await appui("croix"); ok(await cadre() === "dort" && await page.evaluate(() => selection) === null, "l'appui suivant le remontre au même endroit, sans cliquer");
  for (let i = 0; i < 4; i++) await croix();
  ok(envoyees.length === 0 && await page.evaluate(() => selection) === "dort", "✕ martelé : choisit, ne valide pas"); await photo("11-combat-choix");
  await page.waitForTimeout(100); await appui("triangle"); await page.waitForTimeout(500);
  ok(envoyees.length === 1 && envoyees[0].certitude === "sur" && envoyees[0].reponse === "dort", "△ envoie « Je suis sûr(e) »");
  ok(await cadre() === "btn-continuer", "correction : le cadre est sur « Continuer »"); await photo("12-correction");
  ok(await page.isDisabled("#btn-continuer"), "erreur : temps de lecture imposé"); await croix(); ok(await page.isVisible("#retour"), "✕ ne le saute pas");
  await page.waitForFunction(() => !document.querySelector("#btn-continuer").disabled, null, { timeout: 8000 }); await appui("croix");
  ok(await page.isHidden("#retour"), "✕ : question suivante");
  await poser({ type: "saisie", enonce: "Conjugue « être » au futur, avec « ils »." }); await page.waitForTimeout(150);
  await page.keyboard.type("seront"); await page.waitForTimeout(50);
  ok(await page.inputValue("#q-input") === "seront", "réponse écrite : le champ est prêt pour le clavier");
  ok(await page.evaluate(() => document.body.classList.contains("manette")), "écrire au clavier garde l'aide de la manette"); await photo("13-ecrire");
  await appui("carre"); await page.waitForTimeout(500);
  ok(envoyees.length === 2 && envoyees[1].certitude === "hesitant" && envoyees[1].reponse === "seront", "□ envoie « J'hésite » avec la réponse écrite");
  await page.waitForFunction(() => !document.querySelector("#btn-continuer").disabled, null, { timeout: 8000 }); await croix();
  await poser({ type: "trouver", consigne: "Clique sur tous les noms.", nb: 1, jetons: [{ t: "Le", m: 1 }, { t: "dragon", m: 1, e: 1 }, { t: "dort", m: 1, e: 1 }, { t: ".", m: 0 }] }); await page.waitForTimeout(100);
  await appui("droite"); await appui("droite"); await croix(); ok(await page.evaluate(() => [...selection].join()) === "1", "mots à trouver : ✕ coche le mot encadré"); await photo("14-trouver");
  await appui("rond"); ok(!(await page.$(".dlg-fond")), "○ ne fait pas fuir");
  ok(await aller("#btn-fuir"), "« Fuir » reste atteignable"); await croix(); await page.waitForTimeout(100); ok(await cadre() === "Annuler", "fuir : le cadre part sur « Annuler »"); await photo("15-fuir");
  await aller(".dlg-ok"); await croix(); await page.waitForTimeout(700); ok(await modale() && await cadre() === "Retour au monde", "bilan : cadre sur « Retour au monde »"); await photo("16-bilan");
  await croix(); await page.waitForTimeout(500); ok(await actif() === "ecran-monde" && !(await modale()), "retour au monde");
  ok(!erreurs.length, "aucune erreur dans la page" + (erreurs.length ? " : " + erreurs.join(" | ") : ""));

  /* ---- menu de lancement (l'application Electron est remplacée par un faux) */
  const menu = await nav.newPage({ viewport: { width: 1366, height: 820 } }); const errM = []; menu.on("pageerror", e => errM.push(e.message));
  await menu.addInitScript(fausseManette);
  await menu.addInitScript(() => {
    const r = { volumeMusique: 0, volumeEffets: 0.5 };
    window.grimoireApp = new Proxy({ lireReglages: async () => r, reglages: async () => r, ecrireReglages: async x => Object.assign(r, x), decouvrir: async () => { await new Promise(f => setTimeout(f, 400)); return [{ ip: "10.0.0.2", port: 8000, nom: "Classe" }]; },
      installation: async () => ({ etat: "" }), etatMedias: async () => ({}), etatMaj: async () => ({}), aller: u => { window.__allee = u; } },
      { get: (o, k) => o[k] || (async () => null) });
  });
  await menu.goto("file://" + MENU); await menu.waitForTimeout(500);
  await appui("bas", menu); ok(await cadre(menu) === "⚔ Jouer" , "menu : cadre sur « Jouer » (" + await cadre(menu) + ")"); await photo("17-menu", menu);
  await croix(menu); await menu.waitForTimeout(900); ok(/Rejoindre/.test(await cadre(menu) || ""), "menu : le cadre rejoint le serveur trouvé");
  await appui("rond", menu); ok(await menu.isVisible("#p-principal"), "menu : ○ revient au menu principal"); await menu.waitForTimeout(100);
  await aller("[data-aller=parametres]", menu); await croix(menu); await aller("#opt-vol-effets", menu); await appui("droite", menu);
  ok(await menu.inputValue("#opt-vol-effets") === "0.55", "menu : ◀ ▶ règlent le volume"); await photo("18-parametres", menu);
  ok(!errM.length, "menu : aucune erreur" + (errM.length ? " : " + errM.join(" | ") : ""));
  await nav.close(); process.exit(echecs ? 1 : 0);
})().catch(e => { console.log("ÉCHEC " + e.stack); process.exit(1); });
