"""2.26 : jouer à la manette (DualShock 4).

Contrôles statiques, toujours lancés ; puis, si Node et Playwright sont installés, le vrai jeu est piloté
dans un navigateur par une fausse manette (tests/manette_navigateur.js). Sans eux, cette partie est sautée.
"""
import json, os, shutil, subprocess, sys, tempfile, threading
src = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OK = lambda c, m: print(("OK  " if c else "ÉCHEC ") + m)
lire = lambda *p: open(os.path.join(src, *p), encoding="utf-8").read()

if not os.path.exists(os.path.join(src, "web", "manette.js")):
    OK(False, "web/manette.js existe"); sys.exit(1)
OK(lire("web", "manette.js") == lire("application", "menu", "manette.js"), "les deux copies de manette.js sont identiques")
h = lire("web", "index.html")
OK(0 < h.find('src="jeu.js"') < h.find('src="manette.js"') < h.find('src="manette_jeu.js"'), "index.html charge jeu.js, manette.js puis manette_jeu.js")
h = lire("application", "menu", "index.html")
OK(0 < h.find('src="manette.js"') < h.find('src="menu.js"'), "le menu de lancement charge manette.js avant menu.js")
OK("btn-fuir" not in lire("web", "manette_jeu.js"), "aucun raccourci de manette pour fuir un combat")
OK("manette" not in lire("web", "prof.html"), "l'espace enseignant n'est pas concerné")

tmp = tempfile.mkdtemp(); shutil.copytree(src, tmp + "/g", ignore=shutil.ignore_patterns("node_modules", "dist", "distribution", ".git", "tests", "*.zip", "eleves.json", "config.json", "journal.jsonl", "application"))
sys.path.insert(0, tmp + "/g"); os.chdir(tmp + "/g")
pw = shutil.which("node") and subprocess.run(["node", "-e", "require('playwright')"], capture_output=True).returncode == 0
if not pw:
    print("SAUTÉ  parties jouées dans un navigateur (Node ou Playwright absent)"); sys.exit(0)
import serveur as S
S.partage.ETAT = S.Etat()
E = S.partage.ETAT
E.config["punition"]["delai_min_reponse_s"] = 0
E.config["cartes_ouvertes"] = ["p01", "p02", "p03"]
E.config["revision"]["actif"] = False
srv = S.ThreadingHTTPServer(("127.0.0.1", 0), S.Gestionnaire)
threading.Thread(target=srv.serve_forever, daemon=True).start()
import urllib.request
def call(p, d, j=""):
    return json.loads(urllib.request.urlopen(urllib.request.Request("http://127.0.0.1:%d%s" % (srv.server_port, p), data=json.dumps(d).encode(),
                                                                     headers={"Content-Type": "application/json", "X-Jeton": j})).read())
tp = call("/api/prof/connexion", {"mot_de_passe": "grimoire"})["jeton"]
call("/api/prof/eleves/ajouter", {"pseudos": ["Léa"]}, tp)
lea = next(e for e in E.eleves["eleves"].values() if e["pseudo"] == "Léa")
r = subprocess.run(["node", os.path.join(src, "tests", "manette_navigateur.js"), "http://127.0.0.1:%d/" % srv.server_port, lea["pin"],
                    os.path.join(src, "application", "menu", "index.html")])
OK(r.returncode == 0, "parties jouées dans un navigateur")
sys.exit(r.returncode)
