import sys, os, json, threading, urllib.request, urllib.error, shutil, tempfile, collections
src = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FIX = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fixtures")
tmp = tempfile.mkdtemp(); shutil.copytree(src, tmp + "/g", ignore=shutil.ignore_patterns("node_modules","dist","distribution",".git","tests","*.zip","eleves.json","config.json","journal.jsonl","dist","node_modules","distribution","*.zip","application"))
os.environ["GRIMOIRE_DONNEES"] = tmp + "/d"
sys.path.insert(0, tmp + "/g"); os.chdir(tmp + "/g")
import serveur as S
S.partage.ETAT = S.Etat()
srv = S.ThreadingHTTPServer(("127.0.0.1", 8798), S.Gestionnaire)
threading.Thread(target=srv.serve_forever, daemon=True).start()
def call(p, d=None, j=None):
    req = urllib.request.Request("http://127.0.0.1:8798" + p, data=None if d is None else json.dumps(d).encode(), headers={"Content-Type":"application/json","X-Jeton": j or ""})
    try: return json.loads(urllib.request.urlopen(req).read())
    except urllib.error.HTTPError as e: return {"HTTP": e.code, **json.loads(e.read())}
OK = lambda c, m: print(("OK  " if c else "ÉCHEC ") + m)
tp = call("/api/prof/connexion", {"mot_de_passe":"grimoire"})["jeton"]
call("/api/prof/eleves/ajouter", {"pseudos":["Léa"]}, tp)
lea = list(S.partage.ETAT.eleves["eleves"].values())[0]
ja = call("/api/connexion", {"id":lea["id"],"pin":lea["pin"]})["jeton"]
call("/api/profil", {"classe":"guerrier","nom":"Aube","avatar":dict(S.AVATAR_DEFAUT)}, ja)
n_items = sum(len(v) for v in S.CATALOGUE.values()); n_spe = sum(1 for v in S.CATALOGUE.values() for it in v if it.get("rarete"))
print("catalogue :", n_items, "objets dont", n_spe, "spéciaux ;", collections.Counter(it["rarete"] for v in S.CATALOGUE.values() for it in v if it.get("rarete")))
for cat, items in S.CATALOGUE.items():
    ids = [i["id"] for i in items]; assert len(ids) == len(set(ids)), cat
OK(all(not it["cond"].get("maitrise") and not it["cond"].get("boss") and not it["cond"].get("niveau") for _, it in S.pool_coffres()), "aucune récompense de maîtrise/boss dans les coffres")
et = call("/api/etat", None, ja)
OK(et["coffres"]["prix"] == {"petit": 50, "gros": 100} and et["coffres"]["actifs"], "coffres : 50 et 100 or par défaut")
OK(call("/api/acheter", {"item":"coffre:petit"}, ja).get("HTTP") == 400, "pas assez d'or : refusé")
lea["or"] = 100000
r = call("/api/acheter", {"item":"coffre:gros"}, ja)
OK(r["etat"]["eleve"]["or"] == 100000 - 100 and r["gain"]["rarete"] != "commun", "gros coffre : 100 or, jamais commun (%s)" % r["gain"])
OK((r["gain"]["cat"] + ":" + r["gain"]["id"]) in lea["achats"], "objet gagné ajouté à la collection")
av = dict(S.AVATAR_DEFAUT, **{r["gain"]["cat"]: r["gain"]["id"]})
OK("HTTP" not in call("/api/profil", {"classe":"guerrier","nom":"Aube","avatar":av}, ja), "objet de coffre équipable")
non = next(it for _, it in S.restants_coffres(lea) if it["cond"].get("coffre"))
cat_non = next(c for c, it in S.restants_coffres(lea) if it is non)
OK(call("/api/profil", {"classe":"guerrier","nom":"Aube","avatar":dict(S.AVATAR_DEFAUT, **{cat_non: non["id"]})}, ja).get("HTTP") == 400, "objet de coffre non gagné : refusé")
OK(call("/api/acheter", {"item": cat_non + ":" + non["id"]}, ja).get("HTTP") == 400, "objet « coffres uniquement » : pas achetable")
gains = []
while True:
    r = call("/api/acheter", {"item":"coffre:petit"}, ja)
    if "HTTP" in r: break
    gains.append(r["gain"]["cat"] + ":" + r["gain"]["id"])
OK(len(gains) + 1 == len(S.pool_coffres()) and len(set(gains)) == len(gains), "aucun doublon : %d coffres pour vider les %d objets" % (len(gains) + 1, len(S.pool_coffres())))
OK("collection complète" in r.get("erreur", ""), "collection complète : coffre refusé, or non débité (%s)" % r.get("erreur"))
OK(call("/api/etat", None, ja)["coffres"]["restants"] == 0, "restants = 0")
# statistiques du tirage (sans épuisement)
pool = S.pool_coffres()
for taille in ("petit", "gros"):
    c = collections.Counter(S.tirer_coffre(taille, pool)[0][1]["rarete"] for _ in range(20000))
    pct = {k: round(100 * c[k] / 20000, 1) for k in S.RARETES}
    OK(all(abs(pct[k] - S.TAUX_COFFRES[taille][k]) < 1.5 for k in S.RARETES), "taux %s observés %s" % (taille, pct))
# fermeture des coffres et prix
call("/api/prof/config", {"boutique": {"coffres_actifs": False, "prix_petit": 70, "prix_gros": 150}}, tp)
call("/api/prof/eleves/ajouter", {"pseudos":["Tom"]}, tp)
tom = next(e for e in S.partage.ETAT.eleves["eleves"].values() if e["pseudo"] == "Tom"); tom["or"] = 500
jt = call("/api/connexion", {"id":tom["id"],"pin":tom["pin"]})["jeton"]
OK(call("/api/acheter", {"item":"coffre:petit"}, jt).get("HTTP") == 400, "coffres fermés par le professeur : refusé")
call("/api/prof/config", {"boutique": {"coffres_actifs": True}}, tp)
r = call("/api/acheter", {"item":"coffre:petit"}, jt); OK(r["etat"]["eleve"]["or"] == 430, "prix modifié (70 or) appliqué")
OK(call("/api/prof/config", {"boutique": {"prix_petit": 0}}, tp).get("HTTP") == 400, "prix 0 refusé")
OK(call("/api/acheter", {"item":"coffre:enorme"}, jt).get("HTTP") == 400, "coffre inconnu refusé")
# achat direct (le coffre ouvert plus haut a pu donner le béret au hasard : on le retire)
if "chapeau:beret" in tom["achats"]: tom["achats"].remove("chapeau:beret")
r = call("/api/acheter", {"item":"chapeau:beret"}, jt); OK("chapeau:beret" in tom["achats"] and r["eleve"]["or"] == 400, "achat direct d'un objet commun (30 or)")
# professeur
jp = call("/api/prof/jouer", {"mot_de_passe":"grimoire"})["jeton"]
ep = call("/api/etat", None, jp)
OK(all(it["dispo"] for v in ep["catalogue"].values() for it in v), "profil professeur : tout débloqué (%d objets)" % n_items)
avp = dict(S.AVATAR_DEFAUT, couronne="x"); avp.update({"chapeau":"couronne","arme":"faux_lune","aura":"divine","familier":"dragonnet"})
OK("HTTP" not in call("/api/profil", {"classe":"mage","nom":"Prof","avatar":avp}, jp), "professeur : équipe une couronne de maîtrise et une aura légendaire")
r = call("/api/acheter", {"item":"coffre:gros"}, jp)
OK(r.get("demo") and r["gain"] and S.partage.ETAT.eleves["prof"]["achats"] == [], "professeur : coffre gratuit en démonstration, rien enregistré")
OK(call("/api/acheter", {"item":"chapeau:beret"}, jp).get("HTTP") == 400, "professeur : achat d'objet inutile, refusé")
call("/api/prof/config", {"boutique": {"coffres_actifs": False}}, tp)
OK("gain" in call("/api/acheter", {"item":"coffre:petit"}, jp), "professeur : coffres utilisables même fermés (démonstration)")
# anciens héros sans aura
del lea["heros"]["avatar"]["aura"]
OK("HTTP" not in call("/api/etat", None, ja), "héros d'une ancienne version (sans aura) : OK")
OK("boutique" in S.NOMS_SONS and "coffre" in S.NOMS_SONS, "sons « boutique » et « coffre » déposables")
