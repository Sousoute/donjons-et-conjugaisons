/* Dessine tous les objets du catalogue. Lancé par test_heros.py : node heros_dessin.js <web> < catalogue.json */
const fs = require("fs"), path = require("path"), vm = require("vm");
const web = process.argv[2], { catalogue, palettes, defaut } = JSON.parse(fs.readFileSync(0, "utf8"));
const Heros = vm.runInNewContext(["pixels.js", "heros.js"].map(f => fs.readFileSync(path.join(web, f), "utf8").replace('"use strict";', "")).join("\n") + "\n;Heros", { console });
let echecs = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "ÉCHEC ") + m); if (!c) echecs++; };
const VUES = ["face", "dos", "profil"], base = Object.assign({}, defaut, { chapeau: "aucun", cape: "aucune", accessoire: "aucun", familier: "aucun", aura: "aucune" });
const dessin = (av, vue, pas) => { const d = Heros.dessiner(Object.assign({}, base, av), palettes, { vue, pas }); return d; };
const ecart = (a, b) => a.c.reduce((n, k, i) => n + (k !== b.c[i]), 0);
// de dos, ce qui se porte sur le visage ne se voit pas
const VISAGE = new Set(["taches", "joues", "lunettes", "moustache", "monocle", "cache_oeil", "masque", "peinture", "yeux_etoiles", "cicatrice", "masque_nuit"]);
const pareils = [], coupes = [], mauvais = [], temoin = {};
for (const v of VUES) temoin[v] = dessin({}, v, 0);
let n = 0;
for (const [cat, items] of Object.entries(catalogue)) {
  for (const v of VUES) {
    const vus = new Map();
    for (const id of items) for (const pas of [0, 1, 2, 3, 4]) {
      const d = dessin({ [cat]: id }, v, pas); n++;
      if (d.w !== 64 || d.h !== 80 || d.c.length !== 5120 || d.c.some(k => k !== null && !/^#[0-9a-f]{6}$/.test(k))) mauvais.push(id + "/" + v);
      if (cat !== "aura") { let bord = 0; for (let y = 0; y < 80; y++) bord += !!d.c[y * 64] + !!d.c[y * 64 + 63]; for (let x = 0; x < 64; x++) bord += !!d.c[x] + !!d.c[79 * 64 + x]; if (bord > 6) coupes.push(id + "/" + v + "/" + pas + " (" + bord + ")"); }
      if (pas === 0) { const cle = d.c.join(); if (vus.has(cle) && !(v === "dos" && VISAGE.has(id))) pareils.push(cat + " " + id + " = " + vus.get(cle) + " (" + v + ")"); vus.set(cle, id); }
    }
  }
}
ok(!mauvais.length, n + " dessins de 64 × 80, couleurs valides " + mauvais.slice(0, 5));
ok(!pareils.length, "chaque objet du catalogue a son propre dessin, dans chaque vue " + pareils.slice(0, 8));
ok(!coupes.length, "aucun objet coupé au bord de l'image " + coupes.slice(0, 12));
for (const [champ, p] of Object.entries({ teint: "teint", yeux: "yeux", cheveux: "cheveux", couleur_tenue: "tenue", bas: "bas" }))
  ok(new Set(palettes[p].map((_, i) => dessin({ [champ]: i, tenue: "tunique" }, "face", 0).c.join())).size === palettes[p].length, "chaque couleur se voit : " + champ);
for (const v of VUES) ok([1, 3, 4].every(p => ecart(dessin({}, v, p), temoin[v]) > 40) && ecart(dessin({}, v, 1), dessin({}, v, 3)) > 40, "la marche et la respiration s'animent : " + v);
ok(["inconnu", undefined, null].every(x => { try { return dessin({ coiffure: x, tenue: x, chapeau: x, arme: x, cape: x, accessoire: x, familier: x, aura: x, teint: 99, yeux: 99 }, "face", 0).c.some(Boolean); } catch (e) { console.log(e.message); return false; } }), "un objet inconnu n'empêche pas de dessiner le héros");
process.exit(echecs ? 1 : 0);
