/* Donjons et Conjugaisons — application de bureau (Electron) : menu titre, découverte du serveur, hébergement. */
"use strict";
const { app, BrowserWindow, ipcMain, shell, Menu, net, session } = require("electron");
const path = require("path");
const fs = require("fs");
const os = require("os");
const dgram = require("dgram");
const http = require("http");
const { spawn, execFile, execFileSync } = require("child_process");

const PORT_DECOUVERTE = 47800;
const PORT_DEFAUT = 8000;
const DOSSIER_DONNEES = path.join(os.homedir(), ".local", "share", "quete-du-grimoire", "donnees");
const FICHIER_REGLAGES = path.join(app.getPath("userData"), "reglages.json");
// Le jeu s'appelait « La Quête du Grimoire » : on reprend les réglages de ce poste (poste élève, adresse, volumes).
(function migrerReglages() {
  const ancien = path.join(app.getPath("appData"), "La Quête du Grimoire", "reglages.json");
  try {
    if (!fs.existsSync(FICHIER_REGLAGES) && fs.existsSync(ancien)) {
      fs.mkdirSync(path.dirname(FICHIER_REGLAGES), { recursive: true });
      fs.copyFileSync(ancien, FICHIER_REGLAGES);
    }
  } catch (e) {}
})();
// sons du menu : ceux déposés sur ce poste (s'il héberge), sinon la copie rapportée du serveur de la classe
const DOSSIER_SONS = path.join(DOSSIER_DONNEES, "sons");
const DOSSIER_CACHE_SONS = path.join(os.homedir(), ".local", "share", "quete-du-grimoire", "cache-sons");
const SONS_MENU = ["menu", "clic"];
// images et musiques du jeu (boss, cartes, combats) : copie locale sur les postes qui n'hébergent pas
const DOSSIER_CACHE_MEDIAS = path.join(os.homedir(), ".local", "share", "quete-du-grimoire", "cache-medias");
const INDEX_MEDIAS = path.join(DOSSIER_CACHE_MEDIAS, "index.json");
const CHEMIN_MEDIA = /^\/(sons\/[a-z]+\.mp3|medias\/(carte|img|mus|vil|voix)-[a-z0-9\-]+)$/;
const TAILLE_MAX_MEDIA = 21 * 1024 * 1024;

let fen = null;
let serveur = null;          // processus python
let infoServeur = null;      // { port, ips }
let journal = [];

/* ------------------------------------------------------------ réglages */
function lireReglages() {
  const defaut = { adresse: "", pleinEcran: true, posteEleve: false, volumeMusique: 0.5, volumeEffets: 0.8 };
  try { return Object.assign(defaut, JSON.parse(fs.readFileSync(FICHIER_REGLAGES, "utf8"))); }
  catch (e) { return defaut; }
}
function ecrireReglages(r) {
  fs.mkdirSync(path.dirname(FICHIER_REGLAGES), { recursive: true });
  fs.writeFileSync(FICHIER_REGLAGES, JSON.stringify(r, null, 1));
}

/* ------------------------------------------------------------ chemins du serveur embarqué */
function dossierServeur() {
  return app.isPackaged ? path.join(process.resourcesPath, "serveur") : path.join(__dirname, "..");
}
function contenuDefaut() {
  return app.isPackaged ? path.join(dossierServeur(), "contenu_defaut.json") : path.join(__dirname, "..", "donnees", "contenu.json");
}

/* ------------------------------------------------------------ fenêtre */
function creerFenetre() {
  const r = lireReglages();
  fen = new BrowserWindow({
    width: 1366, height: 820, minWidth: 1000, minHeight: 640, backgroundColor: "#08070c",
    fullscreen: !!r.pleinEcran, autoHideMenuBar: true, title: "Donjons et Conjugaisons",
    icon: path.join(__dirname, "icone.png"),
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false, autoplayPolicy: "no-user-gesture-required" },
  });
  Menu.setApplicationMenu(null);
  fen.loadFile(path.join(__dirname, "menu", "index.html"));
  // empêcher l'ouverture de fenêtres externes depuis le jeu
  fen.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("http://")) fen.loadURL(url);
    return { action: "deny" };
  });
  fen.webContents.on("before-input-event", (ev, input) => {
    if (input.type === "keyDown" && input.key === "F11") { fen.setFullScreen(!fen.isFullScreen()); ev.preventDefault(); }
  });
  fen.webContents.on("did-fail-load", (ev, code, desc, url) => {
    if (url && url.startsWith("http")) {
      const pourquoi = /UNEXPECTED|FAILED|CONNECTION|TIMED_OUT|UNREACHABLE/.test(desc) ? "le poste du professeur ne répond pas : son serveur est-il lancé ?" : desc;
      fen.loadFile(path.join(__dirname, "menu", "index.html"), { query: { erreur: "Impossible de joindre " + url + " (" + pourquoi + ")" } });
    }
  });
}

/* ------------------------------------------------------------ sécurité : seules les pages du menu (file://) peuvent piloter le serveur */
function depuisMenu(ev) {
  const url = ev.senderFrame ? ev.senderFrame.url : "";
  if (!url.startsWith("file://")) throw new Error("action réservée au menu de l'application");
}

/* ------------------------------------------------------------ découverte du serveur sur le réseau */
function adressesDiffusion() {
  const res = new Set(["255.255.255.255"]);
  for (const liste of Object.values(os.networkInterfaces())) for (const i of liste || []) {
    if (i.family !== "IPv4" || i.internal) continue;
    const ip = i.address.split(".").map(Number), masque = i.netmask.split(".").map(Number);
    res.add(ip.map((o, k) => (o & masque[k]) | (~masque[k] & 255)).join("."));
  }
  return Array.from(res);
}

function decouvrir(duree = 1500) {
  return new Promise(resolve => {
    const trouves = new Map();
    const s = dgram.createSocket("udp4");
    s.on("message", (msg, rinfo) => {
      try {
        const d = JSON.parse(msg.toString());
        if (d.grimoire) trouves.set(rinfo.address + ":" + d.port, { ip: rinfo.address, port: d.port, nom: d.nom || rinfo.address });
      } catch (e) { /* ignorer */ }
    });
    s.on("error", () => { try { s.close(); } catch (e) {} resolve(Array.from(trouves.values())); });
    s.bind(0, () => {
      s.setBroadcast(true);
      const msg = Buffer.from("GRIMOIRE?");
      const envoyer = () => adressesDiffusion().forEach(a => s.send(msg, PORT_DECOUVERTE, a, () => {}));
      envoyer(); setTimeout(envoyer, 500);
    });
    setTimeout(() => {
      try { s.close(); } catch (e) {}
      const liste = Array.from(trouves.values());
      if (infoServeur && !liste.some(x => x.port === infoServeur.port && (infoServeur.ips.includes(x.ip) || x.ip.startsWith("127.")))) {
        liste.unshift({ ip: "127.0.0.1", port: infoServeur.port, nom: "Ce poste (" + os.hostname() + ")" });
      }
      resolve(liste);
    }, duree);
  });
}

function tester(adresse) {
  return new Promise(resolve => {
    let url;
    try { url = new URL(adresse.startsWith("http") ? adresse : "http://" + adresse); } catch (e) { return resolve({ ok: false, erreur: "adresse invalide" }); }
    if (!url.port) url.port = String(PORT_DEFAUT);
    const req = http.get({ hostname: url.hostname, port: url.port, path: "/api/eleves", timeout: 2500 }, rep => {
      rep.resume();
      resolve(rep.statusCode === 200 ? { ok: true, url: "http://" + url.hostname + ":" + url.port } : { ok: false, erreur: "réponse " + rep.statusCode });
    });
    req.on("timeout", () => { req.destroy(); resolve({ ok: false, erreur: "pas de réponse" }); });
    req.on("error", e => resolve({ ok: false, erreur: e.code === "ECONNREFUSED" ? "connexion refusée" : e.message }));
  });
}

/* ------------------------------------------------------------ hébergement (poste enseignant) */
// L'AppImage que ce poste peut distribuer aux postes élèves : celle qui tourne, sinon la copie installée de même version
// (application extraite par installer.sh sur un PC sans libfuse2).
function appImageADistribuer() {
  if (!app.isPackaged) return process.env.GRIMOIRE_APPIMAGE || "";
  if (process.env.APPIMAGE && fs.existsSync(process.env.APPIMAGE)) return process.env.APPIMAGE;
  try {
    if (fs.readFileSync(FICHIER_VERSION, "utf8").trim() === app.getVersion() && fs.existsSync(APPIMAGE_INSTALLEE)) return APPIMAGE_INSTALLEE;
  } catch (e) {}
  return "";
}
function heberger(port) {
  if (serveur && infoServeur) return Promise.resolve(infoServeur);
  return new Promise((resolve, reject) => {
    fs.mkdirSync(DOSSIER_DONNEES, { recursive: true });
    journal = [];
    const env = Object.assign({}, process.env, {
      GRIMOIRE_APPIMAGE: appImageADistribuer(),
      GRIMOIRE_DONNEES: DOSSIER_DONNEES, GRIMOIRE_CONTENU_DEFAUT: contenuDefaut(), PYTHONUNBUFFERED: "1", GRIMOIRE_VERSION: app.getVersion(), PYTHONIOENCODING: "utf-8", GRIMOIRE_PARENT: String(process.pid),
    });
    let fini = false;
    const p = spawn("python3", [path.join(dossierServeur(), "serveur.py"), String(port || PORT_DEFAUT)], { env, cwd: DOSSIER_DONNEES });
    serveur = p;
    const lire = data => {
      const txt = data.toString();
      journal.push(txt); if (journal.length > 200) journal.shift();
      const m = txt.match(/GRIMOIRE_PRET (\d+) ?(.*)/);
      if (m && !fini) {
        fini = true;
        infoServeur = { port: +m[1], ips: m[2].trim().split(/\s+/).filter(Boolean), dossier: DOSSIER_DONNEES };
        resolve(infoServeur);
      }
    };
    p.stdout.on("data", lire); p.stderr.on("data", lire);
    p.on("error", e => {
      serveur = null; infoServeur = null;
      if (!fini) { fini = true; reject(new Error(e.code === "ENOENT" ? "Python 3 est introuvable sur ce poste (sudo apt install python3)." : e.message)); }
    });
    p.on("exit", code => {
      serveur = null; infoServeur = null;
      if (!fini) { fini = true; reject(new Error(journal.join("").trim().split("\n").pop() || "Le serveur s'est arrêté (code " + code + ").")); }
    });
    setTimeout(() => { if (!fini) { fini = true; reject(new Error("Le serveur ne répond pas.")); } }, 10000);
  });
}

/* ------------------------------------------------------------ sons du menu */
function lireSonMenu(nom) {
  if (!SONS_MENU.includes(nom)) return null;
  for (const d of [DOSSIER_SONS, DOSSIER_CACHE_SONS]) {
    try { return fs.readFileSync(path.join(d, nom + ".mp3")); } catch (e) {}
  }
  return null;
}
function telecharger(url, max) {
  return new Promise((ok, ko) => {
    const req = http.get(url, { timeout: 15000 }, rep => {
      if (rep.statusCode !== 200) { rep.resume(); return ko(new Error("HTTP " + rep.statusCode)); }
      const morceaux = []; let n = 0;
      rep.on("data", c => { n += c.length; if (n > max) { req.destroy(); ko(new Error("trop gros")); } else morceaux.push(c); });
      rep.on("end", () => { const b = Buffer.concat(morceaux); b.type = rep.headers["content-type"] || ""; ok(b); });
    });
    req.on("error", ko); req.on("timeout", () => req.destroy(new Error("délai dépassé")));
  });
}
// Rapporte du serveur de la classe la musique et le clic du menu, pour les postes qui n'hébergent pas.
async function synchroniserSons(base) {
  try {
    const liste = JSON.parse((await telecharger(base + "/api/sons", 100000)).toString("utf8"));
    fs.mkdirSync(DOSSIER_CACHE_SONS, { recursive: true });
    const versions = path.join(DOSSIER_CACHE_SONS, "versions.json");
    let connues = {}; try { connues = JSON.parse(fs.readFileSync(versions, "utf8")); } catch (e) {}
    for (const nom of SONS_MENU) {
      const f = path.join(DOSSIER_CACHE_SONS, nom + ".mp3");
      if (!liste[nom]) { fs.rmSync(f, { force: true }); delete connues[nom]; continue; }
      if (connues[nom] === liste[nom].v && fs.existsSync(f)) continue;
      const b = await telecharger(base + "/sons/" + nom + ".mp3?v=" + liste[nom].v, 21 * 1024 * 1024);
      fs.writeFileSync(f + ".tmp", b); fs.renameSync(f + ".tmp", f);
      connues[nom] = liste[nom].v;
    }
    fs.writeFileSync(versions, JSON.stringify(connues));
    return true;
  } catch (e) { return false; }
}

/* ------------------------------------------------------------ copie locale des images et musiques
   Le jeu est servi par le poste du professeur. Sur un Wi-Fi faible, les fichiers lourds (MP3, images des boss) sont
   copiés une fois sur chaque poste élève ; ensuite, le jeu les lit sur le disque tant que leur version ne change pas.
   Toute requête http passe ici : un média connu et à jour est servi depuis le disque, le reste part sur le réseau. */
function lireIndexMedias() {
  try { const d = JSON.parse(fs.readFileSync(INDEX_MEDIAS, "utf8")); if (d && d.fichiers) return d; } catch (e) {}
  return { fichiers: {}, derniere: null };
}
let medias = lireIndexMedias();
let synchro = null, progression = { enCours: false, fait: 0, total: 0, octets: 0, octetsTotal: 0, erreur: null };
function sauverIndexMedias() {
  fs.mkdirSync(DOSSIER_CACHE_MEDIAS, { recursive: true });
  fs.writeFileSync(INDEX_MEDIAS + ".tmp", JSON.stringify(medias)); fs.renameSync(INDEX_MEDIAS + ".tmp", INDEX_MEDIAS);
}
const nomFichierMedia = chemin => chemin.slice(1).replace(/[^a-z0-9.\-]/gi, "-");
function estCeServeur(hote) {      // le poste qui héberge a déjà les fichiers : pas de copie
  return !!infoServeur && (hote === "127.0.0.1" || hote === "localhost" || infoServeur.ips.includes(hote));
}
function mediaAJour(chemin, v) {
  const e = medias.fichiers[chemin];
  return !!e && String(e.v) === String(v) && fs.existsSync(path.join(DOSSIER_CACHE_MEDIAS, e.fichier));
}
function rangerMedia(chemin, v, buf, type) {
  fs.mkdirSync(DOSSIER_CACHE_MEDIAS, { recursive: true });
  const fichier = nomFichierMedia(chemin), f = path.join(DOSSIER_CACHE_MEDIAS, fichier);
  const tmp = f + "." + process.pid + "." + Date.now() + ".tmp";
  fs.writeFileSync(tmp, buf); fs.renameSync(tmp, f);
  medias.fichiers[chemin] = { v, fichier, type: type || "application/octet-stream", taille: buf.length };
  sauverIndexMedias();
}
function resumeMedias() {
  const l = Object.values(medias.fichiers);
  return Object.assign({}, progression, { nb: l.length, taille: l.reduce((s, e) => s + (e.taille || 0), 0), derniere: medias.derniere, heberge: !!infoServeur });
}
function signalerMedias() {
  if (fen && !fen.isDestroyed()) fen.webContents.send("medias-progression", resumeMedias());
}
function synchroniserMedias(base) {
  if (synchro) return synchro;
  if (estCeServeur(new URL(base).hostname)) return Promise.resolve(resumeMedias());
  synchro = (async () => {
    progression = { enCours: true, fait: 0, total: 0, octets: 0, octetsTotal: 0, erreur: null };
    signalerMedias();
    try {
      const liste = JSON.parse((await telecharger(base + "/api/medias", 2000000)).toString("utf8")).fichiers
        .filter(f => CHEMIN_MEDIA.test(f.chemin) && f.v);
      const manquants = liste.filter(f => !mediaAJour(f.chemin, f.v));
      progression.total = manquants.length;
      progression.octetsTotal = manquants.reduce((s, f) => s + (f.taille || 0), 0);
      signalerMedias();
      for (const f of manquants) {           // un fichier à la fois : on ne sature pas le Wi-Fi
        const b = await telecharger(base + f.chemin + "?v=" + f.v, TAILLE_MAX_MEDIA);
        rangerMedia(f.chemin, f.v, b, b.type);
        progression.fait++; progression.octets += b.length; signalerMedias();
      }
      // fichiers retirés par l'enseignant : on efface la copie
      const presents = new Set(liste.map(f => f.chemin));
      for (const [chemin, e] of Object.entries(medias.fichiers)) {
        if (presents.has(chemin)) continue;
        fs.rmSync(path.join(DOSSIER_CACHE_MEDIAS, e.fichier), { force: true }); delete medias.fichiers[chemin];
      }
      medias.derniere = new Date().toISOString(); sauverIndexMedias();
    } catch (e) {
      progression.erreur = e.message || String(e);
    }
    progression.enCours = false; synchro = null; signalerMedias();
    return resumeMedias();
  })();
  return synchro;
}
// Leçons (diapositives du cours) : elles voyagent dans l'AppImage, on les lit sur le disque du poste
// tant que leur empreinte est la même que celle du serveur — sinon, réseau.
const CHEMIN_LECON = /^\/lecons\/(p\d\d)\/(\d\d\.webp)$/;
let indexLeconsLocal;
function empreinteLeconLocale(carte, fichier) {
  if (indexLeconsLocal === undefined) {
    try { indexLeconsLocal = JSON.parse(fs.readFileSync(path.join(dossierServeur(), "web", "lecons", "index.json"), "utf8")); }
    catch (e) { indexLeconsLocal = null; }
  }
  const L = indexLeconsLocal && indexLeconsLocal[carte], pg = L && (L.pages || []).find(x => x.f === fichier);
  return pg ? String(pg.v) : null;
}
function installerCacheMedias() {
  const reseau = req => net.fetch(req, { bypassCustomProtocolHandlers: true });
  session.defaultSession.protocol.handle("http", async req => {
    let u = null; try { u = new URL(req.url); } catch (e) {}
    const v = u && u.searchParams.get("v");
    const ml = u && req.method === "GET" && v && !estCeServeur(u.hostname) && CHEMIN_LECON.exec(u.pathname);
    if (ml && empreinteLeconLocale(ml[1], ml[2]) === v) {
      try {
        const b = await fs.promises.readFile(path.join(dossierServeur(), "web", "lecons", ml[1], ml[2]));
        return new Response(b, { status: 200, headers: { "Content-Type": "image/webp", "Cache-Control": "no-store" } });
      } catch (err) { /* fichier absent : réseau */ }
    }
    if (!u || req.method !== "GET" || !v || !CHEMIN_MEDIA.test(u.pathname) || estCeServeur(u.hostname)) return reseau(req);
    const e = medias.fichiers[u.pathname];
    if (e && String(e.v) === v) {
      try {
        const b = await fs.promises.readFile(path.join(DOSSIER_CACHE_MEDIAS, e.fichier));
        return new Response(b, { status: 200, headers: { "Content-Type": e.type, "Cache-Control": "no-store" } });
      } catch (err) { /* copie effacée : on repasse par le réseau */ }
    }
    // pas encore copié : on le prend sur le réseau et on garde la copie au passage
    const r = await reseau(req);
    if (r.status !== 200) return r;
    const b = Buffer.from(await r.arrayBuffer()), type = r.headers.get("content-type") || "application/octet-stream";
    if (b.length <= TAILLE_MAX_MEDIA) { try { rangerMedia(u.pathname, Number(v), b, type); } catch (err) {} }
    return new Response(b, { status: 200, headers: { "Content-Type": type, "Cache-Control": "no-store" } });
  });
}

function arreterServeur() {
  if (serveur) { try { serveur.kill("SIGINT"); } catch (e) {} }
  serveur = null; infoServeur = null;
}

/* ------------------------------------------------------------ IPC */
ipcMain.handle("reglages", () => lireReglages());
ipcMain.handle("reglages-ecrire", (ev, r) => { depuisMenu(ev); const n = Object.assign(lireReglages(), r); ecrireReglages(n); return n; });
ipcMain.handle("decouvrir", ev => { depuisMenu(ev); return decouvrir(); });
ipcMain.handle("tester", (ev, adr) => { depuisMenu(ev); return tester(String(adr || "")); });
ipcMain.handle("aller", (ev, url) => {
  depuisMenu(ev);
  if (!/^http:\/\/[\w.\-]+:\d+\/?(prof(\?oubli)?)?$/.test(url)) throw new Error("adresse refusée");
  const base = url.match(/^http:\/\/[^/]+/)[0];
  synchroniserSons(base);
  // en arrière-plan : l'élève joue pendant la copie des médias, puis pendant le téléchargement d'une mise à jour
  synchroniserMedias(base).catch(() => {}).then(() => verifierMaj(base));
  fen.loadURL(url);
});
ipcMain.handle("heberger", (ev, port) => { depuisMenu(ev); return heberger(port); });
ipcMain.handle("etat-serveur", ev => { depuisMenu(ev); return infoServeur; });
ipcMain.handle("arreter-serveur", ev => { depuisMenu(ev); arreterServeur(); return true; });
ipcMain.handle("ouvrir-donnees", ev => { depuisMenu(ev); fs.mkdirSync(DOSSIER_DONNEES, { recursive: true }); shell.openPath(DOSSIER_DONNEES); });
ipcMain.handle("version", () => app.getVersion());
ipcMain.handle("installation", ev => { depuisMenu(ev); return installation || { etat: "sans-objet" }; });
ipcMain.handle("son-menu", (ev, nom) => { depuisMenu(ev); return lireSonMenu(String(nom)); });
ipcMain.handle("medias-etat", ev => { depuisMenu(ev); return resumeMedias(); });
ipcMain.handle("medias-synchroniser", (ev, base) => {
  depuisMenu(ev);
  if (!/^http:\/\/[\w.\-]+:\d+$/.test(String(base))) throw new Error("adresse refusée");
  return synchroniserMedias(String(base));
});
ipcMain.handle("synchroniser-sons", (ev, base) => {
  depuisMenu(ev);
  if (!/^http:\/\/[\w.\-]+:\d+$/.test(String(base))) return false;
  return synchroniserSons(String(base));
});
// actions accessibles aussi depuis le jeu
ipcMain.handle("menu", () => { fen.loadFile(path.join(__dirname, "menu", "index.html")); });
ipcMain.handle("plein-ecran", () => { fen.setFullScreen(!fen.isFullScreen()); });
ipcMain.handle("quitter", () => { app.quit(); });

/* ------------------------------------------------------------ installation sur ce poste
   Lancée par double-clic sur le fichier .AppImage, l'application se copie dans
   ~/.local/share/quete-du-grimoire/app et crée son icône (menu des applications + bureau).
   Une version plus ancienne ne remplace jamais une plus récente. */
const DOSSIER_APP = path.join(os.homedir(), ".local", "share", "quete-du-grimoire", "app");
const APPIMAGE_INSTALLEE = path.join(DOSSIER_APP, "Donjons-et-Conjugaisons.AppImage");
const FICHIER_VERSION = path.join(DOSSIER_APP, "version.txt");
function comparerVersions(a, b) {
  const x = String(a).split(".").map(n => parseInt(n, 10) || 0), y = String(b).split(".").map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; }
  return 0;
}
function dossierBureau() {
  try { const d = execFileSync("xdg-user-dir", ["DESKTOP"], { encoding: "utf8", timeout: 2000 }).trim(); if (d && d !== os.homedir() && fs.existsSync(d)) return d; }
  catch (e) {}
  for (const n of ["Bureau", "Desktop"]) { const d = path.join(os.homedir(), n); if (fs.existsSync(d)) return d; }
  return null;
}
function ecrireRaccourcis(exec) {
  const icone = path.join(DOSSIER_APP, "icone.png");
  try { fs.copyFileSync(path.join(__dirname, "icone.png"), icone); fs.chmodSync(icone, 0o644); } catch (e) {}
  const entree = ["[Desktop Entry]", "Type=Application", "Name=Donjons et Conjugaisons", "Comment=RPG de classe : grammaire et lecture",
    "Exec=" + (exec || `"${APPIMAGE_INSTALLEE}"`), `Icon=${icone}`, "Terminal=false", "Categories=Education;Game;", ""].join("\n");
  const apps = path.join(os.homedir(), ".local", "share", "applications");
  fs.mkdirSync(apps, { recursive: true });
  fs.writeFileSync(path.join(apps, "donjons-et-conjugaisons.desktop"), entree);
  try { fs.rmSync(path.join(apps, "quete-du-grimoire.desktop"), { force: true }); } catch (e) {}
  const bureau = dossierBureau();
  if (bureau) {
    const f = path.join(bureau, "donjons-et-conjugaisons.desktop");
    fs.writeFileSync(f, entree, { mode: 0o755 }); fs.chmodSync(f, 0o755);
    try { fs.rmSync(path.join(bureau, "quete-du-grimoire.desktop"), { force: true }); } catch (e) {}
    execFile("gio", ["set", f, "metadata::trusted", "true"], () => {});
  }
}
async function installerSurCePoste() {
  const source = process.env.APPIMAGE, version = app.getVersion();
  if (!app.isPackaged || !source || !fs.existsSync(source)) return { etat: "sans-objet" };
  let installee = null;
  try { installee = fs.readFileSync(FICHIER_VERSION, "utf8").trim() || null; } catch (e) {}
  try {
    if (path.resolve(source) === APPIMAGE_INSTALLEE) {             // lancée par l'icône : rien à copier
      if (!fs.existsSync(path.join(os.homedir(), ".local", "share", "applications", "donjons-et-conjugaisons.desktop"))) ecrireRaccourcis();
      return { etat: "a-jour", version };
    }
    if (installee && comparerVersions(version, installee) < 0) return { etat: "plus-recente", version, installee };
    let etat = "a-jour";
    if (!(installee === version && fs.existsSync(APPIMAGE_INSTALLEE))) {
      fs.mkdirSync(DOSSIER_APP, { recursive: true });
      const tmp = APPIMAGE_INSTALLEE + ".copie-" + process.pid;
      await fs.promises.copyFile(source, tmp);
      fs.chmodSync(tmp, 0o755);
      fs.renameSync(tmp, APPIMAGE_INSTALLEE);
      fs.writeFileSync(FICHIER_VERSION, version + "\n");
      // ancienne installation par installer.sh (application extraite, ancien nom) : remplacée
      for (const v of ["squashfs-root", "Quete-du-Grimoire.AppImage"]) fs.rmSync(path.join(DOSSIER_APP, v), { recursive: true, force: true });
      etat = installee ? "mise-a-jour" : "installee";
    }
    ecrireRaccourcis();
    return { etat, version, avant: installee };
  } catch (e) {
    return { etat: "erreur", message: e.message };
  }
}
let installation = null;

/* ------------------------------------------------------------ mise à jour depuis le poste du professeur
   À chaque connexion, le poste élève demande au serveur de la classe sa version. Si elle est plus récente,
   il télécharge l'AppImage du professeur en arrière-plan (l'élève joue pendant ce temps), reprend où il en
   était si le Wi-Fi coupe, vérifie l'empreinte SHA-256, puis remplace l'application installée : la nouvelle
   version démarre au prochain lancement (ou tout de suite avec « Redémarrer » dans le menu).
   Jamais de retour en arrière : une version plus ancienne n'est pas téléchargée. */
const crypto = require("crypto");
const FICHIER_PART = APPIMAGE_INSTALLEE + ".part";
const FICHIER_PART_INFO = APPIMAGE_INSTALLEE + ".part.json";
let maj = { etat: "inconnue", version: null, fait: 0, total: 0, message: null };
let majEnCours = null;
const majPossible = () => app.isPackaged || process.env.GRIMOIRE_MAJ_TEST === "1";
// Lancée depuis l'application extraite par installer.sh (PC sans libfuse2) plutôt que depuis l'AppImage
const modeExtrait = () => (app.isPackaged && !process.env.APPIMAGE) || process.env.GRIMOIRE_MODE_EXTRAIT === "1";
function lanceurInstalle() {   // ce que l'icône lance désormais
  const v = versionInstallee();
  const dossier = v && path.join(DOSSIER_APP, "version-" + v.replace(/[^0-9.]/g, ""), "AppRun");
  // AppRun d'electron-builder déduit son dossier du premier argument : sans APPDIR, « --no-sandbox » le perd.
  return modeExtrait() && dossier && fs.existsSync(dossier)
    ? { execPath: "/usr/bin/env", args: ["APPDIR=" + path.dirname(dossier), dossier, "--no-sandbox"] }
    : { execPath: APPIMAGE_INSTALLEE, args: process.argv.includes("--no-sandbox") ? ["--no-sandbox"] : [] };   // mêmes conditions qu'au lancement en cours
}
const commandeExtraite = dossier => `env APPDIR="${dossier}" "${path.join(dossier, "AppRun")}" --no-sandbox`;
// Application extraite : on efface les dossiers des versions précédentes (celle qui tourne est gardée).
function nettoyerExtractions() {
  if (!modeExtrait() || !app.isPackaged) return;
  const ici = path.resolve(process.execPath);
  let noms = []; try { noms = fs.readdirSync(DOSSIER_APP); } catch (e) { return; }
  const v = versionInstallee(), garder = v && "version-" + v.replace(/[^0-9.]/g, "");
  for (const nom of noms) {
    if (!/^(squashfs-root|version-[0-9.]+|extraction-\d+)$/.test(nom) || nom === garder) continue;
    const d = path.join(DOSSIER_APP, nom);
    if (ici.startsWith(d + path.sep)) continue;
    fs.rmSync(d, { recursive: true, force: true });
  }
}
function versionInstallee() {
  try { return fs.readFileSync(FICHIER_VERSION, "utf8").trim() || null; } catch (e) { return null; }
}
function signalerMaj(patch) {
  Object.assign(maj, patch);
  if (fen && !fen.isDestroyed()) fen.webContents.send("maj-progression", maj);
}
function lireJson(url) {
  return telecharger(url, 100000).then(b => JSON.parse(b.toString("utf8")));
}
function prevenirServeur(base, etat) {     // le professeur voit l'état de chaque poste (Réglages)
  const q = new URLSearchParams({ poste: os.hostname(), v: app.getVersion(), etat });
  return lireJson(base + "/api/app?" + q).catch(() => null);
}
const pause = ms => new Promise(r => setTimeout(r, ms));
function sha256Fichier(f) {
  return new Promise((ok, ko) => {
    const h = crypto.createHash("sha256");
    fs.createReadStream(f).on("data", d => h.update(d)).on("end", () => ok(h.digest("hex"))).on("error", ko);
  });
}
// Un morceau du fichier : reprend à la taille déjà reçue (en-tête Range).
function telechargerMorceau(url, info) {
  return new Promise((ok, ko) => {
    let deja = 0; try { deja = fs.statSync(FICHIER_PART).size; } catch (e) {}
    if (deja >= info.taille) return ok();
    const req = http.get(url, { timeout: 30000, headers: deja ? { Range: "bytes=" + deja + "-" } : {} }, rep => {
      if (rep.statusCode === 503) { rep.resume(); const e = new Error("occupé"); e.attente = (+rep.headers["retry-after"] || 20) * 1000; return ko(e); }
      if (rep.statusCode === 200 && deja) { deja = 0; }                       // le serveur ne reprend pas : on recommence
      else if (rep.statusCode !== 206 && rep.statusCode !== 200) { rep.resume(); return ko(new Error("HTTP " + rep.statusCode)); }
      if (rep.headers["x-version"] && rep.headers["x-version"] !== info.version) { rep.resume(); const e = new Error("version changée"); e.recommencer = true; return ko(e); }
      const sortie = fs.createWriteStream(FICHIER_PART, { flags: deja ? "a" : "w" });
      let recu = deja, dernier = 0;
      rep.on("data", c => {
        recu += c.length;
        const t = Date.now(); if (t - dernier > 250) { dernier = t; signalerMaj({ fait: recu }); }
      });
      rep.pipe(sortie);
      sortie.on("finish", () => ok());
      sortie.on("error", ko);
      rep.on("aborted", () => ko(new Error("transfert coupé")));
      rep.on("error", ko);
    });
    req.on("timeout", () => req.destroy(new Error("délai dépassé")));
    req.on("error", ko);
  });
}
async function telechargerMaj(base, srv) {
  fs.mkdirSync(DOSSIER_APP, { recursive: true });
  const info = { version: srv.version, taille: srv.taille, sha256: srv.sha256 || null };
  // un .part d'une autre version (ou d'un autre fichier) ne sert à rien
  let ancien = null; try { ancien = JSON.parse(fs.readFileSync(FICHIER_PART_INFO, "utf8")); } catch (e) {}
  if (!ancien || ancien.version !== info.version || ancien.taille !== info.taille || (ancien.sha256 && info.sha256 && ancien.sha256 !== info.sha256)) {
    fs.rmSync(FICHIER_PART, { force: true });
  }
  fs.writeFileSync(FICHIER_PART_INFO, JSON.stringify(info));
  let deja = 0; try { deja = fs.statSync(FICHIER_PART).size; } catch (e) {}
  signalerMaj({ etat: "telechargement", version: info.version, fait: deja, total: info.taille, message: null });
  prevenirServeur(base, "telechargement");
  for (let erreurs = 0; ;) {
    try {
      await telechargerMorceau(base + srv.chemin, info);
      if (fs.statSync(FICHIER_PART).size >= info.taille) break;
      throw new Error("transfert coupé");                  // Wi-Fi coupé en route : on reprendra où on en était
    }
    catch (e) {
      if (e.recommencer || (!e.attente && ++erreurs > 40)) throw e;   // patienter derrière d'autres postes ne compte pas comme une erreur
      signalerMaj({ etat: e.attente ? "attente" : "telechargement", message: e.attente ? null : e.message });
      if (e.attente) prevenirServeur(base, "attente");
      await pause(e.attente || 15000);
      signalerMaj({ etat: "telechargement", message: null });
    }
  }
  const taille = fs.statSync(FICHIER_PART).size;
  if (taille !== info.taille) { fs.rmSync(FICHIER_PART, { force: true }); throw new Error("fichier incomplet (" + taille + " / " + info.taille + " octets)"); }
  // empreinte : demandée de nouveau si le serveur ne l'avait pas encore calculée
  const sha = info.sha256 || (await lireJson(base + "/api/app").catch(() => ({}))).sha256;
  if (sha && (await sha256Fichier(FICHIER_PART)) !== sha) { fs.rmSync(FICHIER_PART, { force: true }); throw new Error("fichier abîmé pendant le transfert : il sera retéléchargé"); }
  fs.chmodSync(FICHIER_PART, 0o755);
  // dernière vérification : une version plus récente a pu être installée entre-temps (clé USB)
  const inst = versionInstallee();
  if (inst && comparerVersions(info.version, inst) <= 0 && fs.existsSync(APPIMAGE_INSTALLEE)) {
    fs.rmSync(FICHIER_PART, { force: true });
  } else if (modeExtrait()) {
    // PC sans libfuse2 : l'AppImage ne peut pas démarrer seule. On l'extrait dans un dossier propre à la version,
    // et l'icône pointe vers ce dossier. L'ancien dossier (en cours d'utilisation) sera effacé au prochain lancement.
    signalerMaj({ etat: "extraction" });
    const dossier = path.join(DOSSIER_APP, "version-" + info.version.replace(/[^0-9.]/g, ""));
    const travail = path.join(DOSSIER_APP, "extraction-" + process.pid);
    fs.rmSync(travail, { recursive: true, force: true }); fs.mkdirSync(travail);
    try {
      await new Promise((ok, ko) => execFile(FICHIER_PART, ["--appimage-extract"], { cwd: travail, timeout: 300000, maxBuffer: 64 * 1024 * 1024 },
        e => e ? ko(new Error("extraction impossible : " + e.message)) : ok()));
      if (!fs.existsSync(path.join(travail, "squashfs-root", "AppRun"))) throw new Error("extraction incomplète");
      fs.rmSync(dossier, { recursive: true, force: true });
      fs.renameSync(path.join(travail, "squashfs-root"), dossier);
    } finally { fs.rmSync(travail, { recursive: true, force: true }); }
    fs.renameSync(FICHIER_PART, APPIMAGE_INSTALLEE);   // gardée : ce poste pourra à son tour héberger la partie
    fs.writeFileSync(FICHIER_VERSION, info.version + "\n");
    try { ecrireRaccourcis(commandeExtraite(dossier)); } catch (e) {}
  } else {
    fs.renameSync(FICHIER_PART, APPIMAGE_INSTALLEE);   // l'application en cours garde l'ancien fichier ouvert : aucun risque
    fs.writeFileSync(FICHIER_VERSION, info.version + "\n");
    for (const v of ["squashfs-root", "Quete-du-Grimoire.AppImage"]) fs.rmSync(path.join(DOSSIER_APP, v), { recursive: true, force: true });
    try { ecrireRaccourcis(); } catch (e) {}
  }
  fs.rmSync(FICHIER_PART_INFO, { force: true });
}
function verifierMaj(base) {
  if (majEnCours) return majEnCours;
  let hote = ""; try { hote = new URL(base).hostname; } catch (e) { return Promise.resolve(maj); }
  if (!majPossible() || estCeServeur(hote)) return Promise.resolve(maj);
  majEnCours = (async () => {
    try {
      const srv = await prevenirServeur(base, maj.etat === "prete" ? "prete" : "verification");
      if (!srv) throw new Error("serveur injoignable");
      const inst = versionInstallee();
      const dejaLa = inst && fs.existsSync(APPIMAGE_INSTALLEE) && comparerVersions(inst, app.getVersion()) > 0;
      if (!srv.disponible || comparerVersions(srv.version, app.getVersion()) <= 0) {
        signalerMaj({ etat: dejaLa ? "prete" : "a-jour", version: dejaLa ? inst : srv.version, message: srv.disponible ? null : srv.raison });
      } else if (inst && comparerVersions(inst, srv.version) >= 0 && fs.existsSync(APPIMAGE_INSTALLEE)) {
        signalerMaj({ etat: "prete", version: inst, message: null });   // déjà téléchargée : il reste à redémarrer
      } else {
        await telechargerMaj(base, srv);
        signalerMaj({ etat: "prete", version: srv.version, fait: srv.taille, message: null });
      }
      prevenirServeur(base, maj.etat);
    } catch (e) {
      signalerMaj({ etat: "erreur", message: e.message || String(e) });
      prevenirServeur(base, "erreur");
    }
    majEnCours = null;
    return maj;
  })();
  return majEnCours;
}
function redemarrerSurMaj() {
  const l = lanceurInstalle();
  if (maj.etat !== "prete" || !fs.existsSync(l.args[1] || l.execPath)) throw new Error("aucune mise à jour prête");
  arreterServeur();
  app.relaunch(l);
  app.exit(0);
}
ipcMain.handle("maj-etat", () => maj);
ipcMain.handle("maj-verifier", (ev, base) => {
  depuisMenu(ev);
  if (!/^http:\/\/[\w.\-]+:\d+$/.test(String(base))) throw new Error("adresse refusée");
  return verifierMaj(String(base));
});
ipcMain.handle("maj-redemarrer", ev => { depuisMenu(ev); redemarrerSurMaj(); });

/* ------------------------------------------------------------ cycle de vie */
app.whenReady().then(() => { installation = installerSurCePoste(); try { nettoyerExtractions(); } catch (e) {} installerCacheMedias(); creerFenetre(); });
app.on("window-all-closed", () => app.quit());
app.on("before-quit", arreterServeur);
process.on("exit", arreterServeur);
