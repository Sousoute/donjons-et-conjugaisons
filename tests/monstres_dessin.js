/* Dessine tous les monstres dans des couleurs très différentes. Lancé par test_heros.py : node monstres_dessin.js <web> */
const fs = require("fs"), path = require("path"), vm = require("vm");
const web = process.argv[2], lire = f => fs.readFileSync(path.join(web, f), "utf8").replace('"use strict";', "");
const { Monstres } = vm.runInNewContext(["pixels.js", "heros.js", "monstres.js"].map(lire).join("\n") + "\n;({ Monstres })", { console });
let echecs = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "ÉCHEC ") + m); if (!c) echecs++; };
// les types proposés dans l'espace enseignant
const choix = [...lire("prof.js").match(/const MONSTRES = \[([\s\S]*?)\];/)[1].matchAll(/\["(\w+)"/g)].map(m => m[1]);
ok(choix.length === 8 && choix.slice().sort().join() === Object.keys(Monstres.MONSTRES).sort().join(), "chaque monstre proposé à l'enseignant a son dessin");
const COULEURS = ["#6ab04c", "#2d3436", "#dfe6e9", "#d63031", "#0652dd", "#000000", "#ffffff"], tous = [];
for (const t of choix) { for (const c of COULEURS) tous.push([t + c, Monstres.dessiner(t, c), t]); tous.push([t + "/ombre", Monstres.dessiner(t, "#2a2633", true), t]); }
const fautes = f => tous.filter(f).map(t => t[0]).slice(0, 12), sans = l => (l.length ? " : " + l : "");
let l = fautes(([, d]) => d.w !== 96 || d.h !== 96 || d.c.length !== 9216 || d.c.some(k => k !== null && !/^#[0-9a-f]{6}$/.test(k)));
ok(!l.length, tous.length + " dessins à la bonne taille, couleurs valides" + sans(l));
const plein = d => d.c.filter(Boolean).length / d.c.length, bas = d => { let y = 95; while (y > 0 && !d.c.slice(y * 96, y * 96 + 96).some(Boolean)) y--; return y; };
l = fautes(([, d]) => plein(d) < 0.3); ok(!l.length, "aucun dessin vide ou presque" + sans(l));
l = fautes(([, d, t]) => bas(d) < (t === "chauvesouris" ? 82 : 91)); ok(!l.length, "tous posés au sol, sauf la chauve-souris" + sans(l));
l = fautes(([, d]) => d.c.slice(0, 96).filter(Boolean).length > 6); ok(!l.length, "aucun dessin coupé en haut" + sans(l));
ok(new Set(tous.map(t => t[1].c.join())).size === tous.length, "chaque couleur change le dessin");
const clarte = k => { const n = parseInt(k.slice(1), 16); return (n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11; };
l = fautes(([n, d]) => n.endsWith("/ombre") && d.c.some(k => k && clarte(k) > 120)); ok(!l.length, "un lieu inconnu ne montre qu'une ombre" + sans(l));
ok([["inconnu", "#6ab04c"], ["slime", undefined], ["slime", "rouge"]].every(a => Monstres.dessiner(...a).c.some(Boolean)), "un type ou une couleur inconnus n'empêchent pas de dessiner");
process.exit(echecs ? 1 : 0);
