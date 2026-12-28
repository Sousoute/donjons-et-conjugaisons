"""2.27 : le nouveau dessin des héros. Chaque objet du catalogue est dessiné dans ses trois vues et cinq poses (tests/heros_dessin.js).
Sans Node, seule l'inclusion des fichiers est contrôlée."""
import json, os, shutil, subprocess, sys
src = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OK = lambda c, m: print(("OK  " if c else "ÉCHEC ") + m)
for page in ("index.html", "prof.html"):
    h = open(os.path.join(src, "web", page), encoding="utf-8").read()
    OK(0 < h.find('src="pixels.js"') < h.find('src="heros.js"') < h.find('src="sprites.js"'), page + " charge pixels.js, heros.js puis sprites.js")
if not shutil.which("node"):
    print("SAUTÉ  dessins (Node absent)"); sys.exit(0)
casses = [f for f in sorted(os.listdir(os.path.join(src, "web"))) if f.endswith(".js") and subprocess.run(["node", "--check", os.path.join(src, "web", f)], capture_output=True).returncode]
OK(not casses, "tous les fichiers du jeu se lisent sans erreur de syntaxe %s" % casses)
sys.path.insert(0, src)
from grimoire.catalogue import CATALOGUE, PALETTES, AVATAR_DEFAUT
r = subprocess.run(["node", os.path.join(src, "tests", "heros_dessin.js"), os.path.join(src, "web")], encoding="utf-8",
                   input=json.dumps({"catalogue": {k: [o["id"] for o in v] for k, v in CATALOGUE.items()}, "palettes": PALETTES, "defaut": AVATAR_DEFAUT}))
OK(r.returncode == 0, "dessins des héros")
sys.exit(r.returncode)
