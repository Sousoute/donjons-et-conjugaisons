"""Présence des camarades sur la carte et paroles choisies : visibilité par classe, délais, combat, réglages."""
import sys, os, json, threading, time, urllib.request, urllib.error, shutil, tempfile
src = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
tmp = tempfile.mkdtemp(); shutil.copytree(src, tmp + "/g", ignore=shutil.ignore_patterns("node_modules", "dist", "distribution", ".git", "tests", "*.zip", "eleves.json", "config.json", "journal.jsonl", "application"))
sys.path.insert(0, tmp + "/g"); os.chdir(tmp + "/g")
import serveur as S
from grimoire import presence as P
S.partage.ETAT = S.Etat()
srv = S.ThreadingHTTPServer(("127.0.0.1", 8795), S.Gestionnaire)
threading.Thread(target=srv.serve_forever, daemon=True).start()
def call(p, d=None, j=None):
    req = urllib.request.Request("http://127.0.0.1:8795" + p, data=None if d is None else json.dumps(d).encode(), headers={"Content-Type": "application/json", "X-Jeton": j or ""})
    try: return json.loads(urllib.request.urlopen(req).read())
    except urllib.error.HTTPError as e: return {"HTTP": e.code, **json.loads(e.read())}
OK = lambda c, m: print(("OK  " if c else "ÉCHEC ") + m)
E = S.partage.ETAT

tp = call("/api/prof/connexion", {"mot_de_passe": "grimoire"})["jeton"]
call("/api/prof/eleves/ajouter", {"pseudos": ["Léa", "Tom", "Inès"]}, tp)
el = {e["pseudo"]: e for e in E.eleves["eleves"].values()}
J = {}
for n, e in el.items():
    J[n] = call("/api/connexion", {"id": e["id"], "pin": e["pin"]})["jeton"]
    call("/api/profil", {"classe": "guerrier", "nom": n, "avatar": dict(S.AVATAR_DEFAUT)}, J[n])
el["Léa"]["groupe"] = el["Tom"]["groupe"] = "g1"; el["Inès"]["groupe"] = "g2"

pr = call("/api/etat", None, J["Léa"])["presence"]
OK(pr["actif"] and len(pr["paroles"]) == 10, "réglages par défaut : présence active, 10 paroles")
pos = lambda x, y, carte="village", **k: {"carte": carte, "x": x, "y": y, "vue": "face", "dir": 1, "bouge": False, **k}
r = call("/api/presence", pos(5, 5), J["Léa"])
OK(r["autres"] == [], "seule sur la carte : personne")
r = call("/api/presence", pos(7, 5, bouge=True, vue="profil", dir=-1), J["Tom"])
OK([a["pseudo"] for a in r["autres"]] == ["Léa"] and r["autres"][0]["x"] == 5, "Tom voit Léa à sa position")
r = call("/api/presence", pos(5, 6), J["Léa"])
t = r["autres"][0] if r["autres"] else {}
OK(t.get("pseudo") == "Tom" and t["bouge"] and t["vue"] == "profil" and t["dir"] == -1 and "avatar" in t and not t["combat"], "Léa voit Tom (pose, avatar, pas en combat)")
r = call("/api/presence", pos(6, 6), J["Inès"])
OK(r["autres"] == [], "Inès (autre classe) ne voit personne")
OK("Inès" not in [a["pseudo"] for a in call("/api/presence", pos(5, 6), J["Léa"])["autres"]], "Léa ne voit pas Inès")
r = call("/api/presence", pos(5, 6, carte="p01"), J["Tom"])
OK(r["autres"] == [], "autre carte : personne")
OK(call("/api/presence", pos(5, 6), J["Léa"])["autres"] == [], "Tom parti sur p01 : Léa ne le voit plus")
OK(call("/api/presence", {"carte": "village", "x": "abc", "y": 1}, J["Léa"]).get("HTTP") == 400, "position invalide refusée")
OK(call("/api/presence", pos(1, 1), None).get("HTTP") in (401, 403), "sans jeton : refusé")
# délai d'absence
call("/api/presence", pos(7, 5), J["Tom"])
P.POSITIONS[el["Tom"]["id"]]["t"] -= 10
OK(call("/api/presence", pos(5, 6), J["Léa"])["autres"] == [], "sans nouvelles depuis 10 s : disparu")
# en combat : reste visible, marqué
call("/api/presence", pos(7, 5), J["Tom"])
z = next(z for z in E.contenu["zones"] if z["type"] == "donjon" and E.carte_ouverte(S.carte_de(z), el["Tom"]))
c = call("/api/combat/debut", {"zone": z["id"]}, J["Tom"])
P.POSITIONS[el["Tom"]["id"]]["t"] -= 60
r = call("/api/presence", pos(5, 6), J["Léa"])
OK(r["autres"] and r["autres"][0]["combat"] and not r["autres"][0]["bouge"], "en combat depuis 1 min : toujours visible, marqué ⚔")
call("/api/combat/abandon", {"cid": c["cid"]}, J["Tom"])
call("/api/presence", pos(7, 5), J["Tom"])
# paroles
r = call("/api/parole", {"i": 1}, J["Tom"])
OK(r.get("texte") == "Bravo !", "Tom dit « Bravo ! »")
b = call("/api/presence", pos(5, 6), J["Léa"])["autres"][0]["bulle"]
OK(b == "Bravo !", "Léa voit la bulle de Tom")
OK(call("/api/parole", {"i": 2}, J["Tom"]).get("HTTP") == 429, "reparler avant 3 s : refusé (429)")
OK(call("/api/parole", {"i": 99}, J["Léa"]).get("HTTP") == 400, "indice inconnu refusé")
OK(call("/api/parole", {"i": True}, J["Léa"]).get("HTTP") == 400, "indice booléen refusé")
OK(call("/api/parole", {"texte": "insulte"}, J["Léa"]).get("HTTP") == 400, "texte libre impossible")
P.BULLES[el["Tom"]["id"]]["t"] -= 6
OK(call("/api/presence", pos(5, 6), J["Léa"])["autres"][0]["bulle"] is None, "la bulle s'efface après 5 s")
# réglages enseignant
OK(call("/api/prof/config", {"paroles": ["Salut", "x" * 61]}, tp).get("HTTP") == 400, "parole de plus de 60 caractères refusée")
OK(call("/api/prof/config", {"paroles": ["a%d" % i for i in range(21)]}, tp).get("HTTP") == 400, "plus de 20 paroles refusées")
OK(call("/api/prof/config", {"paroles": ["  ", ""]}, tp).get("HTTP") == 400, "liste vide refusée")
OK(call("/api/prof/config", {"paroles": ["Salut  !", "Salut !", "Go"]}, tp).get("HTTP") is None, "nouvelle liste enregistrée")
OK(call("/api/etat", None, J["Léa"])["presence"]["paroles"] == ["Salut !", "Go"], "liste nettoyée (espaces, doublons)")
call("/api/prof/config", {"presence": {"paroles_actives": False}}, tp)
pr = call("/api/etat", None, J["Léa"])["presence"]
OK(pr["actif"] and pr["paroles"] == [] and call("/api/parole", {"i": 0}, J["Léa"]).get("HTTP") == 400, "paroles désactivées : liste vide côté élève, parole refusée")
call("/api/prof/config", {"presence": {"actif": False}}, tp)
OK(call("/api/presence", pos(7, 5), J["Tom"])["autres"] == [] and call("/api/presence", pos(5, 6), J["Léa"])["autres"] == [], "présence désactivée : personne ne se voit")
OK(not call("/api/etat", None, J["Léa"])["presence"]["actif"], "état élève : présence inactive")
call("/api/prof/config", {"presence": {"actif": True, "paroles_actives": True}}, tp)
OK(E.config["presence"] == {"actif": True, "paroles_actives": True}, "réactivation enregistrée")
# rien n'est écrit sur disque
OK(not any("presence" in json.dumps(e) and "POSITIONS" in json.dumps(e) for e in E.eleves["eleves"].values()), "aucune position dans les fiches élèves")
srv.shutdown()
