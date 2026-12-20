"""Raid de classe : siège jusqu'au seuil, assaut (charges communes), victoire collective et bonus, réglages, médias."""
import sys, os, json, threading, urllib.request, urllib.error, shutil, tempfile, base64
src = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
tmp = tempfile.mkdtemp(); shutil.copytree(src, tmp + "/g", ignore=shutil.ignore_patterns("node_modules", "dist", "distribution", ".git", "tests", "*.zip", "eleves.json", "config.json", "journal.jsonl", "application"))
sys.path.insert(0, tmp + "/g"); os.chdir(tmp + "/g")
import serveur as S
S.partage.ETAT = S.Etat()
S.partage.ETAT.config["punition"]["delai_min_reponse_s"] = 0
srv = S.ThreadingHTTPServer(("127.0.0.1", 8796), S.Gestionnaire)
threading.Thread(target=srv.serve_forever, daemon=True).start()
def call(p, d=None, j=None):
    req = urllib.request.Request("http://127.0.0.1:8796" + p, data=None if d is None else json.dumps(d).encode(), headers={"Content-Type": "application/json", "X-Jeton": j or ""})
    try: return json.loads(urllib.request.urlopen(req).read())
    except urllib.error.HTTPError as e: return {"HTTP": e.code, **json.loads(e.read())}
def get(p):
    try: return urllib.request.urlopen("http://127.0.0.1:8796" + p).status
    except urllib.error.HTTPError as e: return e.code
OK = lambda c, m: print(("OK  " if c else "ÉCHEC ") + m)
E = S.partage.ETAT
def bonne(q):
    return q["cibles"] if q["type"] == "trouver" else q["reponse"] if q["type"] in ("classe", "qcm") else q["reponses"][0]
def repondre(c, j, juste=True, certitude="sur"):
    q = E.q_par_id(E.combats[c["cid"]]["file"][E.combats[c["cid"]]["idx"]])
    return call("/api/combat/repondre", {"cid": c["cid"], "reponse": bonne(q) if juste else "zzz", "certitude": certitude}, j)

tp = call("/api/prof/connexion", {"mot_de_passe": "grimoire"})["jeton"]
call("/api/prof/eleves/ajouter", {"pseudos": ["Léa", "Tom", "Inès"]}, tp)
el = {e["pseudo"]: e for e in E.eleves["eleves"].values()}
J = {}
for n, e in el.items():
    J[n] = call("/api/connexion", {"id": e["id"], "pin": e["pin"]})["jeton"]
    call("/api/profil", {"classe": "guerrier", "nom": n, "avatar": dict(S.AVATAR_DEFAUT)}, J[n])

r = call("/api/etat", None, J["Léa"])["raid"]
OK(r["phase"] == "siege" and r["seuil_pct"] == 20 and r["limite_siege"] == 1200, "réglages par défaut : siège jusqu'à 20 %% de PV (%s)" % r)
# réglages
OK(call("/api/prof/config", {"raid": {"pv_max": 100, "seuil_pct": 30, "bonus_or": 40, "bonus_xp": 25, "nb_questions": 5}}, tp).get("ok") is not False, "réglages du raid enregistrés")
OK(call("/api/prof/config", {"raid": {"seuil_pct": 95}}, tp).get("HTTP") == 400, "seuil > 90 %% refusé")
r = call("/api/etat", None, J["Léa"])["raid"]
OK(r["limite_siege"] == 70 and r["pv_max"] == 100, "limite du siège = 70 PV sur 100")
# siège : une bonne réponse dans un donjon retire 1 PV
z = next(z for z in E.contenu["zones"] if z["type"] == "donjon" and E.carte_ouverte(S.carte_de(z), el["Léa"]))
c = call("/api/combat/debut", {"zone": z["id"]}, J["Léa"])
rr = repondre(c, J["Léa"])
OK(rr["correct"] and rr["raid"] == 1 and E.config["raid"]["degats"] == 1, "siège : bonne réponse → 1 PV retiré au boss")
rr = repondre(c, J["Léa"], juste=False)
OK(rr["raid"] == 0 and E.config["raid"]["degats"] == 1, "erreur : rien")
OK(call("/api/combat/debut", {"zone": "raid"}, J["Léa"]).get("HTTP") == 400, "pas d'assaut pendant le siège")
# le siège s'arrête au seuil
E.config["raid"]["degats"] = 69
c = call("/api/combat/debut", {"zone": z["id"]}, J["Léa"])
repondre(c, J["Léa"]); repondre(c, J["Léa"])
OK(E.config["raid"]["degats"] == 70, "le siège plafonne au seuil (70)")
r = call("/api/etat", None, J["Léa"])["raid"]
OK(r["phase"] == "assaut", "phase « assaut » au seuil")
# assaut
c = call("/api/combat/debut", {"zone": "raid"}, J["Léa"])
OK(c.get("pv_m") == 30 and c["pv_m_max"] == 30 and c["raid"]["escouade"] == [], "charge : 30 PV d'assaut, escouade vide (%s)" % {k: c.get(k) for k in ("pv_m", "pv_m_max")})
OK(len(E.combats[c["cid"]]["file"]) == 5, "5 questions par charge")
qids = E.combats[c["cid"]]["file"]
OK(all(E.carte_ouverte(S.carte_de(E.zone(q.split(":")[0])), el["Léa"]) for q in qids), "questions tirées des cartes ouvertes")
ct = call("/api/combat/debut", {"zone": "raid"}, J["Tom"])
st = call("/api/combat/raid", {"cid": c["cid"]}, J["Léa"])
OK([x["pseudo"] for x in st["raid"]["escouade"]] == ["Tom"], "escouade : Léa voit Tom qui charge aussi")
rr = repondre(c, J["Léa"], certitude="sur")
OK(rr["raid"] == 5 and E.config["raid"]["degats"] == 75, "assaut : bonne réponse sûre → 5 PV")
rr = repondre(ct, J["Tom"], certitude="hesitant")
OK(rr["raid"] == 3 and E.config["raid"]["degats"] == 78, "assaut : bonne réponse hésitante → 3 PV")
st = call("/api/combat/raid", {"cid": c["cid"]}, J["Léa"])
OK([(f["pseudo"], f["degats"]) for f in st["raid"]["fil"]] == [("Léa", 5), ("Tom", 3)] and st["pv_m"] == 22, "fil des coups et PV communs à jour (%s)" % st["raid"]["fil"])
# coup ordinaire pendant l'assaut : ne compte plus
cz = call("/api/combat/debut", {"zone": z["id"]}, J["Inès"])
rr = repondre(cz, J["Inès"])
OK(rr["raid"] == 0 and E.config["raid"]["degats"] == 78, "pendant l'assaut, les donjons n'entament plus le boss")
call("/api/combat/abandon", {"cid": cz["cid"]}, J["Inès"])
# défaite de charge : pas de perte d'or
el["Tom"]["or"] = 100
E.combats[ct["cid"]]["pv_e"] = 1
rr = repondre(ct, J["Tom"], juste=False)
OK(rr.get("fini") and rr["resultat"]["issue"] == "repousse" and el["Tom"]["or"] == 100, "repoussé : aucune perte d'or")
# repli
ci = call("/api/combat/debut", {"zone": "raid"}, J["Inès"])
rr = call("/api/combat/abandon", {"cid": ci["cid"]}, J["Inès"])
OK(rr["resultat"]["issue"] == "repli" and rr["resultat"]["raid"], "repli sans pénalité")
# fin de charge (questions épuisées)
E.config["raid"]["degats"] = 78
for _ in range(4):
    rr = repondre(c, J["Léa"], juste=False, certitude="hesitant")
OK(rr.get("fini") and rr["resultat"]["issue"] == "charge" and rr["resultat"]["degats_raid"] == 5, "charge terminée après 5 questions, 5 dégâts portés")
# victoire collective
avant = {n: (e["or"], e["xp"]) for n, e in el.items()}
E.config["raid"]["degats"] = 98
c = call("/api/combat/debut", {"zone": "raid"}, J["Inès"])
rr = repondre(c, J["Inès"])
OK(rr.get("fini") and rr["resultat"]["issue"] == "vaincu" and rr["resultat"]["victoire"], "Inès porte le coup final : victoire")
OK(all(el[n]["or"] == avant[n][0] + 40 for n in el) and all(el[n]["xp"] >= avant[n][1] + 25 for n in el), "bonus de 40 or et 25 XP pour toute la classe")
r = call("/api/etat", None, J["Tom"])["raid"]
OK(r["phase"] == "vaincu" and r["vainqueur"] == "Inès" and r["vaincu_le"] and r["nb_participants"] >= 2, "état « vaincu », vainqueur et participants (%s)" % {k: r[k] for k in ("phase", "vainqueur", "nb_participants")})
OK(call("/api/combat/debut", {"zone": "raid"}, J["Léa"]).get("HTTP") == 400, "plus de charge une fois vaincu")
# remise à zéro et déclenchement manuel
idr = r["id"]
call("/api/prof/config", {"raid": {"remettre_a_zero": True}}, tp)
r = call("/api/etat", None, J["Tom"])["raid"]
OK(r["phase"] == "siege" and r["degats"] == 0 and r["id"] == idr + 1 and not r["vaincu_le"], "remise à zéro : nouveau raid (n° %d)" % r["id"])
call("/api/prof/config", {"raid": {"declencher_assaut": True}}, tp)
OK(call("/api/etat", None, J["Tom"])["raid"]["phase"] == "assaut", "le professeur peut déclencher l'assaut")
# profil professeur : ses coups ne comptent pas
jp = call("/api/prof/jouer", {"mot_de_passe": "grimoire"})["jeton"]
call("/api/profil", {"classe": "mage", "nom": "Prof", "avatar": dict(S.AVATAR_DEFAUT)}, jp)
d0 = E.config["raid"]["degats"]
c = call("/api/combat/debut", {"zone": "raid"}, jp)
rr = repondre(c, jp)
OK(rr["raid"] == 0 and E.config["raid"]["degats"] == d0, "le profil professeur peut charger sans compter")
# médias du boss de raid
png = base64.b64encode(b"\x89PNG\r\n\x1a\n" + b"\0" * 64).decode()
r = call("/api/prof/media", {"zone": "raid", "sorte": "image", "donnees": png}, tp)
OK(r.get("image") and E.config["raid"].get("image"), "image du boss de raid importée")
OK(get("/medias/img-raid?v=1") == 200, "image servie")
mp3 = base64.b64encode(b"ID3" + b"\0" * 64).decode()
call("/api/prof/media", {"zone": "raid", "sorte": "musique", "donnees": mp3}, tp)
OK(call("/api/etat", None, J["Tom"])["raid"]["musique"], "musique du boss de raid importée")
OK(any(m["chemin"] == "/medias/mus-raid" for m in S.liste_medias()), "musique copiée sur les postes élèves (liste des médias)")
call("/api/prof/media", {"zone": "raid", "sorte": "image", "supprimer": True}, tp)
OK(not E.config["raid"].get("image") and get("/medias/img-raid") == 404, "image supprimée")
OK(call("/api/prof/zone", {"zone": {"id": "raid", "type": "donjon", "nom": "x"}}, tp).get("HTTP") == 400, "identifiant « raid » réservé")
srv.shutdown()
