import sys, os, json, threading, urllib.request, shutil, tempfile
src = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FIX = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fixtures")
tmp = tempfile.mkdtemp(); shutil.copytree(src, tmp + "/g", ignore=shutil.ignore_patterns("node_modules","dist","distribution",".git","tests","*.zip","eleves.json","config.json","journal.jsonl"))
sys.path.insert(0, tmp + "/g"); os.chdir(tmp + "/g")
import serveur as S
S.partage.ETAT = S.Etat()
S.partage.ETAT.config["punition"]["delai_min_reponse_s"] = 0
srv = S.ThreadingHTTPServer(("127.0.0.1", 8799), S.Gestionnaire)
threading.Thread(target=srv.serve_forever, daemon=True).start()
def call(p, d=None, j=None):
    req = urllib.request.Request("http://127.0.0.1:8799" + p, data=None if d is None else json.dumps(d).encode(), headers={"Content-Type":"application/json","X-Jeton": j or ""})
    try: return json.loads(urllib.request.urlopen(req).read())
    except urllib.error.HTTPError as e: return {"HTTP": e.code, **json.loads(e.read())}
tp = call("/api/prof/connexion", {"mot_de_passe":"grimoire"})["jeton"]
call("/api/prof/eleves/ajouter", {"pseudos":["A","B"]}, tp)
el = list(S.partage.ETAT.eleves["eleves"].values()); a = el[0]
print("pin faux:", call("/api/connexion", {"id":a["id"],"pin":"xxxx"}))
ja = call("/api/connexion", {"id":a["id"],"pin":a["pin"]})["jeton"]
print("combat sans héros:", call("/api/combat/debut", {"zone":"foret"}, ja))
av = dict(S.AVATAR_DEFAUT)
print("item verrouillé:", call("/api/profil", {"classe":"guerrier","nom":"X","avatar":dict(av, chapeau="couronne")}, ja).get("erreur"))
call("/api/profil", {"classe":"guerrier","nom":"Xéna","avatar":av}, ja)
print("boss verrouillé:", call("/api/combat/debut", {"zone":"citadelle"}, ja).get("erreur"))
def bonne(c):
    q = S.partage.ETAT.q_par_id(S.partage.ETAT.combats[c["cid"]]["file"][S.partage.ETAT.combats[c["cid"]]["idx"]])
    return q["cibles"] if q["type"]=="trouver" else (q["reponses"][0] if q["type"]=="saisie" else q["reponse"])
def gagner(zone, jeton, erreurs=0, competence=False):
    c = call("/api/combat/debut", {"zone":zone}, jeton)
    if "erreur" in c: return c
    if competence: print("  compétence:", {k:v for k,v in call("/api/combat/competence", {"cid":c["cid"]}, jeton).items() if k in ("cri","esquive","pv_e","retires")})
    while True:
        rep = "zzz" if erreurs > 0 else bonne(c)
        erreurs -= 1
        r = call("/api/combat/repondre", {"cid":c["cid"],"reponse":rep,"certitude":"sur"}, jeton)
        if r.get("fini"): return r["resultat"]
for z in ["foret","grotte","marais","tour","labyrinthe"]:
    r = gagner(z, ja, erreurs=1, competence=(z=="foret"))
    print(z, "victoire" if r["victoire"] else "DEFAITE", r["ok"], "/", r["n"], "xp", r["xp"], "or", r["or"])
r = gagner("foret", ja, erreurs=10); print("défaite forêt:", r["victoire"], r["motif"], "or", r["or_avant"], "->", r["or"], "xp", r["xp_avant"], "->", r["xp"])
print("relance immédiate:", call("/api/combat/debut", {"zone":"foret"}, ja).get("erreur"))
etat = call("/api/etat", None, ja); print("rappels forêt:", [z["statut"].get("rappels") for z in etat["zones"] if z["id"]=="foret"])
S.partage.ETAT.config["punition"]["delai_apres_defaite_min"] = 0
# boss : 2 tentatives
c = call("/api/combat/debut", {"zone":"citadelle"}, ja); call("/api/combat/abandon", {"cid":c["cid"]}, ja)
r = gagner("citadelle", ja, erreurs=10); print("boss défaite score:", r.get("score"))
print("3e tentative:", call("/api/combat/debut", {"zone":"citadelle"}, ja).get("erreur"))
call("/api/prof/eleves/tentative", {"id":a["id"],"zone":"citadelle"}, tp)
r = gagner("citadelle", ja); print("boss après +1:", r["victoire"], r["score"], "%")
etat = call("/api/etat", None, ja)
print("dragonnet dispo:", [i["dispo"] for i in etat["catalogue"]["familier"] if i["id"]=="dragonnet"], "maîtrise:", etat["eleve"]["nb_maitrise"])
# maîtrise sur 2 jours : simuler un jour précédent
e = S.partage.ETAT.eleves["eleves"][a["id"]]
for n in S.CLASSES:
    h = e["notions"].get(n, [])
    for x in h[:len(h)//2]: x[0] = "2026-12-01"
print("maîtrise après 2 jours:", S.nb_maitrise(e))
print("achat potion:", call("/api/acheter", {"item":"potion"}, ja).get("eleve",{}).get("potions"), "cape:", call("/api/acheter", {"item":"cape:rouge"}, ja).get("eleve",{}).get("or"))
# mage clairvoyance & potion & trop rapide
jb = call("/api/connexion", {"id":el[1]["id"],"pin":el[1]["pin"]})["jeton"]
call("/api/profil", {"classe":"mage","nom":"M","avatar":av}, jb)
c = call("/api/combat/debut", {"zone":"citadelle"}, jb); print("B citadelle verrouillée:", c.get("erreur") is not None)
c = call("/api/combat/debut", {"zone":"foret"}, jb)
while c["question"]["type"] != "classe":
    r = call("/api/combat/repondre", {"cid":c["cid"],"reponse":bonne(c),"certitude":"hesitant"}, jb); c = r["etat"]
print("mage retire:", call("/api/combat/competence", {"cid":c["cid"]}, jb)["retires"], "choix:", c["question"]["choix"])
S.partage.ETAT.config["punition"]["delai_min_reponse_s"] = 5
print("trop rapide:", call("/api/combat/repondre", {"cid":c["cid"],"reponse":"nom","certitude":"sur"}, jb))
print("export CSV:", urllib.request.urlopen("http://127.0.0.1:8799/api/prof/export.csv?jeton="+tp).read().decode("utf-8-sig").splitlines()[1][:160])
er = call("/api/prof/erreurs", None, tp); print("erreurs notions:", er["notions"])
print("raid:", S.partage.ETAT.config["raid"]["degats"])
# éditeur contenu : ligne invalide
r = call("/api/prof/zone", {"zone":{"id":"test","nom":"T","type":"donjon","texte":"classe | Le [chat] dort. | nom\nclasse | Le chat dort. | nom\nqcm | ok ?"}}, tp)
print("éditeur:", r)
print("--- cartes ---")
print("p02 scellée:", call("/api/combat/debut", {"zone":"p02-sujet"}, ja).get("erreur"))
print("ouvrir:", call("/api/prof/cartes", {"ouvertes":["p01","p02"]}, tp))
S.partage.ETAT.config["punition"]["delai_min_reponse_s"] = 0
print("boss p02 avant donjons:", call("/api/combat/debut", {"zone":"p02-boss"}, ja).get("erreur"))
import time
for z in ["p02-sujet","p02-cod","p02-coi","p02-attribut","p02-cc"]:
    S.partage.ETAT.config["punition"]["pause_defaite_s"]=0
    r = gagner(z, ja); print(z, "victoire" if r and r.get("victoire") else r)
r = gagner("p02-boss", ja); print("p02-boss", r.get("victoire"), r.get("ok"), "/", r.get("n"))
e = call("/api/etat", None, ja)
print("cartes publiques:", len(e.get("cartes",[])), [ (c["id"], c.get("ouverte")) for c in e["cartes"][:4]])
print("zones avec carte:", sum(1 for z in e["zones"] if z.get("carte")), "/", len(e["zones"]))
ep = call("/api/prof/etat", None, tp); print("prof cartes:", len(ep.get("cartes",[])))
