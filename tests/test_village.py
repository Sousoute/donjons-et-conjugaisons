import sys, os, json, threading, urllib.request, urllib.error, shutil, tempfile, copy
src = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FIX = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fixtures")
tmp = tempfile.mkdtemp(); shutil.copytree(src, tmp + "/g", ignore=shutil.ignore_patterns("node_modules","dist","distribution",".git","tests","*.zip","eleves.json","config.json","journal.jsonl","dist","node_modules","distribution","*.zip","application"))
D = tmp + "/d"; os.makedirs(D + "/medias")
os.environ["GRIMOIRE_DONNEES"] = D
# --- une installation 2.8 : contenu version 4 avec la fable (et une zone du prof qui l'exige), un héros avec l'agneau
c28 = json.load(open(os.path.join(FIX, "contenu-2.8.0.json"), encoding="utf-8"))
assert any(z["id"] == "fable-boss" for z in c28["zones"])
c28["zones"].append({"id": "maison-prof", "nom": "Zone du prof", "type": "donjon", "carte": "village", "texte": "", "prerequis": ["fable-boss", "foret"]})
json.dump(c28, open(D + "/contenu.json", "w", encoding="utf-8"))
open(D + "/medias/img-fable-boss.png", "wb").write(b"\x89PNG....")
next(z for z in c28["zones"] if z["id"] == "fable-boss")["image"] = {"ext": "png", "v": 1}
json.dump(c28, open(D + "/contenu.json", "w", encoding="utf-8"))
av = {"teint": 1, "yeux": 0, "cheveux": 1, "coiffure": "court", "tenue": "tunique", "couleur_tenue": 5, "bas": 0, "chapeau": "aucun",
      "arme": "epee", "cape": "aucune", "accessoire": "aucun", "familier": "agneau"}
el = {"eleves": {"ab12": {"id": "ab12", "pseudo": "Tom", "pin": "1111", "cree": "2026-09-01", "heros": {"nom": "T", "classe": "mage", "avatar": av},
      "xp": 0, "or": 10, "potions": 0, "achats": [], "zones": {"fable-boss": {"victoires": 1}}, "leitner": {}, "notions": {}, "serie_defaites": 0,
      "bonus_tentatives": {}, "stats": {"rep": 0, "ok": 0, "sur": 0, "sur_faux": 0, "hes": 0, "hes_ok": 0}}}}
json.dump(el, open(D + "/eleves.json", "w", encoding="utf-8"))
import importlib.util
v290 = json.load(open(os.path.join(FIX, "village-2.9.0.json"), encoding="utf-8"))
next(x for x in v290 if x["id"] == "forge")["or"] = 7
json.dump(v290, open(D + "/village.json", "w", encoding="utf-8"))
sys.path.insert(0, tmp + "/g"); os.chdir(tmp + "/g")
import serveur as S
S.partage.ETAT = S.Etat()
srv = S.ThreadingHTTPServer(("127.0.0.1", 8799), S.Gestionnaire)
threading.Thread(target=srv.serve_forever, daemon=True).start()
def call(p, d=None, j=None):
    req = urllib.request.Request("http://127.0.0.1:8799" + p, data=None if d is None else json.dumps(d).encode(), headers={"Content-Type":"application/json","X-Jeton": j or ""})
    try: return json.loads(urllib.request.urlopen(req).read())
    except urllib.error.HTTPError as e: return {"HTTP": e.code, **json.loads(e.read())}
nok = 0
def OK(c, m):
    global nok
    print(("OK  " if c else "ÉCHEC ") + m); nok += (not c)

# ---- migration
ids = [z["id"] for z in S.partage.ETAT.contenu["zones"]]
OK(not any(i.startswith("fable") for i in ids), "migration : zones de la fable retirées")
OK(S.partage.ETAT.contenu["version"] == S.VERSION_CONTENU and json.load(open(D + "/contenu.json"))["version"] == S.VERSION_CONTENU, "contenu passé à la version courante et enregistré")
mp = S.partage.ETAT.zone("maison-prof")
OK(mp and mp["prerequis"] == ["foret"], "zone de l'enseignant conservée, prérequis fable retiré")
OK(not os.path.exists(D + "/medias/img-fable-boss.png"), "image du boss de la fable supprimée")
OK(S.partage.ETAT.eleves["eleves"]["ab12"]["heros"]["avatar"]["familier"] == "aucun", "héros portant l'Agneau : familier retiré")
OK(S.item_disponible(S.partage.ETAT.eleves["eleves"]["ab12"], "familier", "lapin") is False, "Lapin lunaire : exige le Jardinier des Mots (p09-boss)")
OK(next(i for i in S.CATALOGUE["arme"] if i["id"] == "epee_feu")["cond"] == {"boss": "p12-boss"}, "Épée de feu : rattachée au Seigneur du Volcan")
OK("Bibliothèque" not in S.CARTES[0]["memo"], "mémo du village sans Bibliothèque des Récits")
S2 = S.Etat(); OK(len(S2.contenu["zones"]) == len(S.partage.ETAT.contenu["zones"]), "migration non rejouée au redémarrage")

# ---- village : état public
tp = call("/api/prof/connexion", {"mot_de_passe": "grimoire"})["jeton"]
ja = call("/api/connexion", {"id": "ab12", "pin": "1111"})["jeton"]
et = call("/api/etat", None, ja)
v = et["village"]["interactions"]
OK(len(v) == 18 and not any(i["fait"] for i in v), "18 interactions, aucune faite")
g = next(i for i in v if i["id"] == "garde")
OK("bonne" not in json.dumps(g["question"]) and sorted(g["question"]["choix"]) == sorted(["E", "M", "Échap"]), "la bonne réponse n'est pas envoyée à l'élève")
OK(call("/api/etat", None, ja)["village"]["interactions"][1]["question"]["choix"] == g["question"]["choix"], "ordre des choix stable")
# ---- interagir
vi = {x["id"]: x for x in S.partage.ETAT.village}
OK(vi["puits"]["or"] == 0 and vi["garde"]["or"] == 10 and vi["garde"]["perte"] == 5, "mise à jour 2.9.0 : puits 0 or, garde +10 / −5")
OK(vi["forge"]["or"] == 7 and vi["forge"]["perte"] == 0, "mise à jour 2.9.0 : or modifié par l'enseignant conservé")
OK(all("perte" in x for x in json.load(open(D + "/village.json"))), "village.json mis à jour sur le disque")
r = call("/api/village/interagir", {"id": "puits"}, ja)
OK(r["gain"] == 0 and r["etat"]["eleve"]["or"] == 10 and not r["deja"], "puits : découverte notée, aucun or")
r = call("/api/village/interagir", {"id": "puits"}, ja)
OK(r["gain"] == 0 and r["deja"], "refaire : rien")
S.partage.ETAT.eleves["eleves"]["ab12"]["or"] = 13
OK(call("/api/village/interagir", {"id": "garde"}, ja).get("HTTP") == 400, "question sans réponse : refusé")
r = call("/api/village/interagir", {"id": "garde", "reponse": "M"}, ja)
OK(r["ok"] is False and r["perte"] == 5 and r["etat"]["eleve"]["or"] == 8 and "garde" not in S.partage.ETAT.eleves["eleves"]["ab12"]["village"], "mauvaise réponse : −5 or")
r = call("/api/village/interagir", {"id": "garde", "reponse": "Échap"}, ja)
OK(r["perte"] == 5 and r["etat"]["eleve"]["or"] == 3, "deuxième erreur : encore −5 or")
r = call("/api/village/interagir", {"id": "garde", "reponse": "M"}, ja)
OK(r["perte"] == 3 and r["etat"]["eleve"]["or"] == 0, "jamais en dessous de 0 or")
S.partage.ETAT.eleves["eleves"]["ab12"]["or"] = 13
r = call("/api/village/interagir", {"id": "garde", "reponse": " e "}, ja)
OK(r["ok"] and r["gain"] == 10 and "Échap" in r["explication"], "bonne réponse (casse/espaces ignorés) : +10 or et explication")
r = call("/api/village/interagir", {"id": "garde", "reponse": "M"}, ja)
OK(r["perte"] == 5 and r["etat"]["eleve"]["or"] == 18, "erreur après réussite : coûte quand même")
OK(next(x for x in r["etat"]["village"]["interactions"] if x["id"] == "garde")["perte"] == 5 and
   next(x for x in r["etat"]["village"]["interactions"] if x["id"] == "puits")["perte"] == 0, "perte envoyée à l'élève (affichée avant de répondre)")
OK(call("/api/village/interagir", {"id": "nimporte"}, ja).get("HTTP") == 404, "interaction inconnue : 404")
OK(S.partage.ETAT.eleves["eleves"]["ab12"]["stats"]["rep"] == 0, "les questions du village ne comptent pas dans les statistiques")
# prof joueur
jp = call("/api/prof/jouer", {}, tp)["jeton"]
OK(call("/api/village/interagir", {"id": "enfant", "reponse": "dort"}, jp)["gain"] == 10, "profil professeur : peut tester le village")

# ---- édition par l'enseignant
base = {"type": "pnj", "nom": "Marchande", "place": "E8", "apparence": "villageoise", "texte": "Bonjour", "son": "oiseau", "or": 7}
OK(call("/api/prof/village/enregistrer", {"interaction": base}, ja).get("HTTP") == 401, "élève : édition interdite")
r = call("/api/prof/village/enregistrer", {"interaction": base}, tp)
OK(r.get("id") == "marchande" and len(r["village"]) == 19, "création")
r2 = call("/api/prof/village/enregistrer", {"interaction": dict(base, place="E15")}, tp)
OK(r2.get("id") == "marchande-2", "même nom : identifiant unique (marchande-2)")
def refus(modif, attendu):
    r = call("/api/prof/village/enregistrer", {"interaction": {**base, "place": "E16", **modif}}, tp)
    OK(r.get("HTTP") == 400 and attendu in r["erreur"], "refusé : " + r.get("erreur", str(r)))
refus({"place": "E8"}, "occupé")
refus({"place": "M4"}, "emplacement")
refus({"type": "maison", "place": "M4", "interieur": "grotte"}, "intérieur")
refus({"type": "objet", "apparence": "garde"}, "apparence")
refus({"son": "explosion"}, "son")
refus({"or": 51}, "0 à 50")
refus({"perte": 99, "question": {"enonce": "Q", "bonne": "a", "fausses": ["b"]}}, "de 0 à 50")
r = call("/api/prof/village/enregistrer", {"interaction": {**base, "nom": "Sans question", "place": "E13", "perte": 9}}, tp)
OK(S.partage.ETAT.interaction(r["id"])["perte"] == 0, "sans question : perte forcée à 0")
call("/api/prof/village/supprimer", {"id": r["id"]}, tp)
refus({"texte": "  "}, "vide")
refus({"texte": "x" * 2001}, "trop long")
refus({"question": {"enonce": "Q", "bonne": "a", "fausses": []}}, "1 à 3")
refus({"question": {"enonce": "Q", "bonne": "a", "fausses": ["b", "c", "d", "e"]}}, "1 à 3")
refus({"question": {"enonce": "Q", "bonne": "Oui", "fausses": ["oui"]}}, "identiques")
r = call("/api/prof/village/enregistrer", {"interaction": {"type": "maison", "nom": "Moulin", "place": "M4", "apparence": "pecheur", "interieur": "chaumiere", "texte": "a\n\n\n\n\nb", "son": "", "or": 0}}, tp)
OK(r.get("id") == "moulin" and S.partage.ETAT.interaction("moulin")["texte"] == "a\n\nb", "maison créée en M4 ; lignes vides multiples réduites")
# modification : garde son identifiant, libère l'emplacement
r = call("/api/prof/village/enregistrer", {"interaction": dict(S.partage.ETAT.interaction("marchande"), place="E16")}, tp)
OK(S.partage.ETAT.interaction("marchande")["place"] == "E16" and r["id"] == "marchande", "déplacement en E16")
OK("HTTP" not in call("/api/prof/village/enregistrer", {"interaction": dict(base, nom="Autre", place="E8")}, tp), "E8 libéré puis réutilisé")
# MP3
import base64
mp3 = base64.b64encode(b"ID3" + b"\x00" * 400).decode()
OK(call("/api/prof/village/son", {"id": "inconnu", "donnees": mp3}, tp).get("HTTP") == 400, "MP3 pour une interaction absente : refusé")
OK(call("/api/prof/village/son", {"id": "marchande", "donnees": base64.b64encode(b"pas un mp3").decode()}, tp).get("HTTP") == 400, "fichier non MP3 : refusé")
r = call("/api/prof/village/son", {"id": "marchande", "donnees": mp3}, tp)
it = S.partage.ETAT.interaction("marchande")
OK(it["son"] == "mp3" and it["son_v"] and os.path.isfile(D + "/medias/vil-marchande.mp3"), "MP3 importé")
OK(any(f["chemin"] == "/medias/vil-marchande" for f in call("/api/medias")["fichiers"]), "MP3 dans la liste de copie locale")
OK(urllib.request.urlopen("http://127.0.0.1:8799/medias/vil-marchande").status == 200, "MP3 servi")
r = call("/api/prof/village/enregistrer", {"interaction": dict(it, texte="Re")}, tp)
OK(S.partage.ETAT.interaction("marchande").get("son_v") == it["son_v"], "réenregistrer garde le MP3")
call("/api/prof/village/enregistrer", {"interaction": dict(S.partage.ETAT.interaction("marchande"), son="cloche")}, tp)
OK(not os.path.isfile(D + "/medias/vil-marchande.mp3"), "passer à un bruitage : MP3 effacé")
# suppression, persistance, restauration
call("/api/prof/village/supprimer", {"id": "moulin"}, tp)
OK(S.partage.ETAT.interaction("moulin") is None, "suppression")
S3 = S.Etat(); OK(any(x["id"] == "marchande" for x in S3.village) and not any(x["id"] == "moulin" for x in S3.village), "village enregistré dans village.json (redémarrage)")
call("/api/prof/village/defaut", {}, tp)
OK(len(S.partage.ETAT.village) == 18 and S.partage.ETAT.interaction("marchande") is None, "village d'origine restauré")
et = call("/api/etat", None, ja)
OK(next(i for i in et["village"]["interactions"] if i["id"] == "puits")["fait"], "progrès des élèves conservé après restauration")
OK("village" in call("/api/prof/etat", None, tp), "état enseignant : village présent")
# remise à zéro d'un élève : découvertes effacées
call("/api/prof/eleves/reinitialiser", {"ids": ["ab12"]}, tp)
print("\n" + ("TOUT OK" if not nok else "%d ÉCHEC(S)" % nok))
srv.shutdown()
