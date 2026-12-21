/* Pont limité entre les pages (menu et jeu) et l'application. */
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("grimoireApp", {
  // menu titre uniquement (refusé côté application pour les pages du jeu)
  reglages: () => ipcRenderer.invoke("reglages"),
  ecrireReglages: r => ipcRenderer.invoke("reglages-ecrire", r),
  decouvrir: () => ipcRenderer.invoke("decouvrir"),
  tester: adr => ipcRenderer.invoke("tester", adr),
  aller: url => ipcRenderer.invoke("aller", url),
  heberger: port => ipcRenderer.invoke("heberger", port),
  etatServeur: () => ipcRenderer.invoke("etat-serveur"),
  arreterServeur: () => ipcRenderer.invoke("arreter-serveur"),
  ouvrirDonnees: () => ipcRenderer.invoke("ouvrir-donnees"),
  version: () => ipcRenderer.invoke("version"),
  installation: () => ipcRenderer.invoke("installation"),
  sonMenu: nom => ipcRenderer.invoke("son-menu", nom),
  synchroniserSons: base => ipcRenderer.invoke("synchroniser-sons", base),
  etatMedias: () => ipcRenderer.invoke("medias-etat"),
  synchroniserMedias: base => ipcRenderer.invoke("medias-synchroniser", base),
  surMedias: cb => { ipcRenderer.removeAllListeners("medias-progression"); ipcRenderer.on("medias-progression", (e, d) => cb(d)); },
  etatMaj: () => ipcRenderer.invoke("maj-etat"),
  verifierMaj: base => ipcRenderer.invoke("maj-verifier", base),
  redemarrerMaj: () => ipcRenderer.invoke("maj-redemarrer"),
  surMaj: cb => { ipcRenderer.removeAllListeners("maj-progression"); ipcRenderer.on("maj-progression", (e, d) => cb(d)); },
  // menu et jeu
  menu: () => ipcRenderer.invoke("menu"),
  pleinEcran: () => ipcRenderer.invoke("plein-ecran"),
  quitter: () => ipcRenderer.invoke("quitter"),
});
