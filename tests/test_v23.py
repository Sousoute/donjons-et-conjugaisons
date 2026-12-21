import sys, os, json, threading, urllib.request, shutil, tempfile, base64
src = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FIX = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fixtures")
tmp = tempfile.mkdtemp(); shutil.copytree(src, tmp + "/g", ignore=shutil.ignore_patterns("node_modules","dist","distribution",".git","tests","*.zip","eleves.json","config.json","journal.jsonl","application","distribution","*.zip"))
sys.path.insert(0, tmp + "/g"); os.chdir(tmp + "/g")
import serveur as S
S.partage.ETAT = S.Etat(); S.partage.ETAT.config["punition"]["delai_min_reponse_s"] = 0
srv = S.ThreadingHTTPServer(("127.0.0.1", 8798), S.Gestionnaire)
threading.Thread(target=srv.serve_forever, daemon=True).start()
def call(p, d=None, j=None, raw=False):
    req = urllib.request.Request("http://127.0.0.1:8798" + p, data=None if d is None else json.dumps(d).encode(), headers={"Content-Type":"application/json","X-Jeton": j or ""})
    try:
        r = urllib.request.urlopen(req).read(); return r if raw else json.loads(r)
    except urllib.error.HTTPError as e: return {"HTTP": e.code, **json.loads(e.read() or b"{}")} if not raw else e.code
tp = call("/api/prof/connexion", {"mot_de_passe":"grimoire"})["jeton"]
print("version:", call("/api/version"), call("/api/prof/etat", None, tp)["version"])
call("/api/prof/eleves/ajouter", {"pseudos":["A","B"]}, tp)
a = sorted(S.partage.ETAT.eleves["eleves"].values(), key=lambda e:e["pseudo"])[0]
ja = call("/api/connexion", {"id":a["id"],"pin":a["pin"]})["jeton"]
call("/api/profil", {"classe":"guerrier","nom":"X","avatar":dict(S.AVATAR_DEFAUT)}, ja)
png = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==")
print("image:", call("/api/prof/media", {"zone":"p01-x","sorte":"image","donnees":base64.b64encode(png).decode()}, tp))
r = call("/api/prof/media", {"zone":"citadelle","sorte":"image","donnees":base64.b64encode(png).decode()}, tp); print("image ok:", r)
print("faux png:", call("/api/prof/media", {"zone":"citadelle","sorte":"image","donnees":base64.b64encode(b"hello").decode()}, tp))
mp3 = b"ID3" + b"\0"*100
print("musique:", call("/api/prof/media", {"zone":"citadelle","sorte":"musique","donnees":base64.b64encode(mp3).decode()}, tp))
e = call("/api/etat", None, ja); z = [z for z in e["zones"] if z["id"]=="citadelle"][0]
print("zone publique:", z["image"], z["musique"], "version", e["version"])
print("GET image:", len(call("/medias/img-citadelle?v=1", raw=True)), "GET mus:", len(call("/medias/mus-citadelle", raw=True)), "absent:", call("/medias/img-foret", raw=True))
print("zone save garde image:", call("/api/prof/zone", {"zone": {**[x for x in call("/api/prof/etat",None,tp)["zones"] if x["id"]=="citadelle"][0], "nom":"Citadelle renommée"}}, tp)["nb_questions"], S.partage.ETAT.zone("citadelle").get("image") is not None, S.partage.ETAT.zone("citadelle")["nom"])
print("retirer image:", call("/api/prof/media", {"zone":"citadelle","sorte":"image","supprimer":True}, tp))
print("pv masse:", call("/api/prof/zones/pv", {"carte":"p02","pv_donjon":400,"pv_boss":300}, tp), S.partage.ETAT.zone("p02-cod")["pv"], S.partage.ETAT.zone("p02-boss")["pv"], S.partage.ETAT.zone("p03-futur")["pv"])
print("récompenses:", call("/api/prof/config", {"recompenses":{"base_donjon":99,"or_donjon":7}}, tp))
def bonne(c):
    q = S.partage.ETAT.q_par_id(S.partage.ETAT.combats[c["cid"]]["file"][S.partage.ETAT.combats[c["cid"]]["idx"]])
    return q["cibles"] if q["type"]=="trouver" else (q["reponses"][0] if q["type"]=="saisie" else q["reponse"])
c = call("/api/combat/debut", {"zone":"foret"}, ja)
while True:
    r = call("/api/combat/repondre", {"cid":c["cid"],"reponse":bonne(c),"certitude":"sur"}, ja)
    if r.get("fini"): break
print("gain:", r["resultat"]["xp_avant"], "->", r["resultat"]["xp"], "or", r["resultat"]["or"])
a2 = S.partage.ETAT.eleves["eleves"][a["id"]]; a2["achats"].append("chapeau:couronne"); a2["heros"]["avatar"]["chapeau"]="couronne"
print("reset:", call("/api/prof/eleves/remise_a_zero", {"id":a["id"]}, tp))
a2 = S.partage.ETAT.eleves["eleves"][a["id"]]
print("après reset:", a2["xp"], a2["or"], a2["zones"], a2["achats"], a2["heros"]["nom"], a2["heros"]["avatar"]["chapeau"], "pin gardé", a2["pin"]==a["pin"])
print("jeton toujours valide:", "eleve" in call("/api/etat", None, ja))
print("reset classe:", call("/api/prof/eleves/remise_a_zero", {"id":"*"}, tp))
print("supprimer zone avec musique:", call("/api/prof/zone/supprimer", {"id":"citadelle"}, tp), os.listdir(S.MEDIAS))
