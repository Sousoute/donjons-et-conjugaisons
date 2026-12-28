/* Dessine tous les habitants, les objets du monde, les coffres et la potion. Lancé par test_heros.py :
   node habitants_dessin.js <web> < {"personnages": […], "objets": […]} (les apparences permises par le serveur) */
const fs = require("fs"), path = require("path"), vm = require("vm");
const web = process.argv[2], permis = JSON.parse(fs.readFileSync(0, "utf8"));
const G = vm.runInNewContext(["pixels.js", "heros.js", "habitants.js", "objets.js", "village.js"].map(f => fs.readFileSync(path.join(web, f), "utf8").replace('"use strict";', "")).join("\n") + "\n;({ Habitants, Objets, Village })", { console });
let echecs = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "ÉCHEC ") + m); if (!c) echecs++; };
const { Habitants, Objets, Village } = G, noms = l => Array.from(l).sort().join();
ok(noms(Object.keys(Village.PERSONNAGES)) === noms(permis.personnages) && noms(Object.keys(Village.OBJETS)) === noms(permis.objets), "le jeu et le serveur connaissent les mêmes habitants et objets");
const dessines = new Set([...Object.keys(Habitants.GENS), ...Object.keys(Habitants.BETES)]);
ok(permis.personnages.every(p => dessines.has(p)) && permis.objets.every(o => Objets.OBJETS[o]), "chacun a son dessin");
const pieds = d => { let y = d.h - 1; while (y > 0 && !d.c.slice(y * d.w, (y + 1) * d.w).some(Boolean)) y--; return y; };
const bord = d => { let n = 0; for (let y = 0; y < d.h; y++) n += !!d.c[y * d.w] + !!d.c[y * d.w + d.w - 1]; for (let x = 0; x < d.w; x++) n += !!d.c[x] + !!d.c[(d.h - 1) * d.w + x]; return n; };
const tous = [];
for (const p of dessines) for (const pas of [0, 4]) tous.push([p + "/" + pas, Habitants.dessiner(p, pas), true]);
for (const pas of [0, 1]) tous.push(["berbra/" + pas, Habitants.berbra(pas), true]);
for (const o of Object.keys(Objets.OBJETS)) for (let k = 0; k < (Objets.ANIMES[o] || 1); k++) tous.push([o + "/" + k, Objets.dessiner(o, k), true]);
for (const g of [0, 1]) for (const o of [0, 1]) tous.push(["coffre" + g + o, Objets.coffre(g, o)]);
tous.push(["potion", Objets.potion()]);
const fautes = f => tous.filter(f).map(t => t[0]).slice(0, 12), sans = l => (l.length ? " : " + l : "");
let l = fautes(([, d, t]) => (t && (d.w !== 64 || d.h !== 80)) || d.c.length !== d.w * d.h || d.c.some(k => k !== null && !/^#[0-9a-f]{6}$/.test(k)));
ok(!l.length, tous.length + " dessins à la bonne taille, couleurs valides" + sans(l));
l = fautes(([, d]) => bord(d) > 4); ok(!l.length, "aucun dessin coupé au bord" + sans(l));
l = fautes(([, d, t]) => t && Math.abs(pieds(d) - 76.5) > 2.6); ok(!l.length, "tous posés au sol" + sans(l));
ok(new Set(tous.map(t => t[1].c.join())).size === tous.length, "tous différents, y compris les images d'une même animation");
ok(["inconnu", undefined].every(x => Habitants.dessiner(x).c.some(Boolean) && Objets.dessiner(x).c.some(Boolean)), "une apparence inconnue n'empêche pas de dessiner");
process.exit(echecs ? 1 : 0);
