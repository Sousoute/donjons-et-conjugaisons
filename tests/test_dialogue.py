"""Garde-fou : aucune fenêtre native alert()/confirm()/prompt() dans les pages.

Dans l'application (Electron sous Linux), alert()/confirm() font perdre le clavier à la page
(les champs de texte n'écrivent plus) et prompt() lève une erreur. On passe par web/dialogue.js.
"""
import os, re, sys

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FICHIERS = [os.path.join(RACINE, "web", f) for f in sorted(os.listdir(os.path.join(RACINE, "web"))) if f.endswith(".js")]
FICHIERS += [os.path.join(RACINE, "application", "menu", f) for f in ("menu.js",)]
NATIF = re.compile(r"(?<![\w.$])(alert|confirm|prompt)\s*\(")
echecs = 0


def verifier(cond, msg):
    global echecs
    print(("OK     " if cond else "ÉCHEC  ") + msg)
    if not cond:
        echecs += 1


for f in FICHIERS:
    if f.endswith("dialogue.js"):
        continue
    lignes = [i + 1 for i, l in enumerate(open(f, encoding="utf-8")) if NATIF.search(l.split("//")[0])]
    verifier(not lignes, os.path.relpath(f, RACINE) + " : pas d'alert/confirm/prompt natif" + (" (lignes %s)" % lignes if lignes else ""))

a = open(os.path.join(RACINE, "web", "dialogue.js"), encoding="utf-8").read()
b = open(os.path.join(RACINE, "application", "menu", "dialogue.js"), encoding="utf-8").read()
verifier(a == b, "web/dialogue.js et application/menu/dialogue.js sont identiques")
for page, avant in (("web/index.html", "son.js"), ("web/prof.html", "prof.js"), ("application/menu/index.html", "menu.js")):
    h = open(os.path.join(RACINE, page), encoding="utf-8").read()
    verifier(0 <= h.find('src="dialogue.js"') < h.find('src="' + avant + '"'), page + " charge dialogue.js avant " + avant)
sys.exit(1 if echecs else 0)
