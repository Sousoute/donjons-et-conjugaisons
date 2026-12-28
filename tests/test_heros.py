"""2.27 : le nouveau dessin. Chaque objet du catalogue est dessiné dans ses trois vues et cinq poses (tests/heros_dessin.js), puis
les habitants, les objets du monde et les coffres (tests/habitants_dessin.js), enfin les monstres (tests/monstres_dessin.js).
Sans Node, seule l'inclusion des fichiers est contrôlée."""
import json, os, shutil, subprocess, sys
src = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OK = lambda c, m: print(("OK  " if c else "ÉCHEC ") + m)
for page in ("index.html", "prof.html"):
    h = open(os.path.join(src, "web", page), encoding="utf-8").read()
    ordre = [h.find('src="%s.js"' % f) for f in ("pixels", "heros", "habitants", "objets", "monstres", "sprites", "village")]
    OK(ordre[0] > 0 and ordre == sorted(ordre), page + " charge les fichiers de dessin dans l'ordre")
if not shutil.which("node"):
    print("SAUTÉ  dessins (Node absent)"); sys.exit(0)
casses = [f for f in sorted(os.listdir(os.path.join(src, "web"))) if f.endswith(".js") and subprocess.run(["node", "--check", os.path.join(src, "web", f)], capture_output=True).returncode]
OK(not casses, "tous les fichiers du jeu se lisent sans erreur de syntaxe %s" % casses)
sys.path.insert(0, src)
from grimoire.catalogue import CATALOGUE, PALETTES, AVATAR_DEFAUT
r = subprocess.run(["node", os.path.join(src, "tests", "heros_dessin.js"), os.path.join(src, "web")], encoding="utf-8",
                   input=json.dumps({"catalogue": {k: [o["id"] for o in v] for k, v in CATALOGUE.items()}, "palettes": PALETTES, "defaut": AVATAR_DEFAUT}))
OK(r.returncode == 0, "dessins des héros")
from grimoire.village import APPARENCES_PERSOS, APPARENCES_OBJETS
r2 = subprocess.run(["node", os.path.join(src, "tests", "habitants_dessin.js"), os.path.join(src, "web")], encoding="utf-8",
                    input=json.dumps({"personnages": APPARENCES_PERSOS, "objets": APPARENCES_OBJETS}))
OK(r2.returncode == 0, "dessins des habitants et des objets")
r3 = subprocess.run(["node", os.path.join(src, "tests", "monstres_dessin.js"), os.path.join(src, "web")])
OK(r3.returncode == 0, "dessins des monstres")
sys.exit(r.returncode or r2.returncode or r3.returncode)
