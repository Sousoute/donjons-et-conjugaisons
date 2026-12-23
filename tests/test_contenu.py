"""Contenu fourni : chaque question se lit, se corrige elle-même, porte une explication utile et n'existe qu'une fois."""
import os, sys, tempfile
os.environ["GRIMOIRE_DONNEES"] = tempfile.mkdtemp()
RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, RACINE)
import json
import serveur as S
from grimoire import grammaire as G

ko = 0
def ok(cond, msg):
    global ko
    print(("ok    " if cond else "ÉCHEC ") + msg)
    ko += not cond

c = json.load(open(os.path.join(RACINE, "donnees", "contenu.json"), encoding="utf-8"))
ok(c["version"] == S.VERSION_CONTENU, "version du contenu à jour")
illisibles, doubles, courtes, saisies, tailles, vus = [], [], [], [], [], set()
for z in c["zones"]:
    qs, errs = S.parser_zone(z)
    illisibles += [(z["id"], e) for e in errs]
    if z["carte"] not in ("village", "p01"):
        if len(qs) != (24 if z["type"] == "boss_lecon" else 20):
            tailles.append(z["id"])
        courtes += [(z["id"], q["expl"]) for q in qs if len(q["expl"]) < 25]
    for q in qs:
        if q["id"] in vus:
            doubles.append((z["id"], q["id"]))
        vus.add(q["id"])
        if q["type"] == "saisie":
            saisies.append(z["id"])
            if not all(G.norm_phrase(r) for r in q["reponses"]):
                illisibles.append((z["id"], q["enonce"]))
ok(not illisibles, "toutes les questions sont lisibles %s" % illisibles[:3])
ok(not doubles, "aucune question en double %s" % doubles[:3])
ok(not courtes, "aucune explication de moins de 25 caractères %s" % courtes[:3])
ok(not tailles, "20 questions par donjon, 24 par boss %s" % tailles[:3])
ecrits = [z["id"] for z in c["zones"] if z["carte"] in ("p06", "p08", "p11", "p12", "p13")]
ok(all(saisies.count(i) >= 6 for i in ecrits), "points 6, 8, 11, 12, 13 : au moins 6 réponses à écrire par lieu")
ok(all(len(z.get("empreintes", [])) for z in c["zones"] if z["carte"] not in ("village", "p01")), "anciennes empreintes présentes (mise à jour des installations)")
print("tout passe" if not ko else "%d ÉCHEC(S)" % ko)
sys.exit(1 if ko else 0)
