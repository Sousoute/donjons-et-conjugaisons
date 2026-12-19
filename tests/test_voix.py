import sys, os, json, threading, urllib.request, urllib.error, shutil, tempfile, base64
src = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FIX = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fixtures")
tmp = tempfile.mkdtemp(); shutil.copytree(src, tmp + "/g", ignore=shutil.ignore_patterns("node_modules","dist","distribution",".git","tests","*.zip","dist","node_modules","distribution","*.zip","application"))
D = tmp + "/d"; os.makedirs(D); shutil.copy(src + "/donnees/contenu.json", D)
os.environ["GRIMOIRE_DONNEES"] = D
sys.path.insert(0, tmp + "/g"); os.chdir(tmp + "/g")
import serveur as S
S.partage.ETAT = S.Etat(); S.partage.ETAT.config["punition"]["delai_min_reponse_s"] = 0
srv = S.ThreadingHTTPServer(("127.0.0.1", 8797), S.Gestionnaire); threading.Thread(target=srv.serve_forever, daemon=True).start()
def call(p, d=None, j=None):
    req = urllib.request.Request("http://127.0.0.1:8797" + p, data=None if d is None else json.dumps(d).encode(), headers={"Content-Type":"application/json","X-Jeton": j or ""})
    try: return json.loads(urllib.request.urlopen(req).read())
    except urllib.error.HTTPError as e: return {"HTTP": e.code, **json.loads(e.read())}
nok = 0
def OK(c, m):
    global nok; print(("OK  " if c else "ÉCHEC ") + m); nok += (not c)
tp = call("/api/prof/connexion", {"mot_de_passe": "grimoire"})["jeton"]
L = call("/api/prof/voix/liste", {"carte": "p01"}, tp)
OK(L["rubriques"][0]["titre"].startswith("📜") and len(L["rubriques"]) == 7, "liste p01 : mémo + 6 lieux")
OK(call("/api/prof/voix/liste", {"carte": "p01"}).get("HTTP") == 401, "liste : réservée à l'enseignant")
WEBM = base64.b64encode(b"\x1a\x45\xdf\xa3" + b"\x00" * 300).decode()
memo = L["rubriques"][0]["textes"][0]["texte"]
r = call("/api/prof/voix/enregistrer", {"texte": memo, "donnees": WEBM}, tp)
OK(r.get("ok") and r["voix"]["ext"] == "webm", "mémo enregistré (webm du micro)")
OK(call("/api/prof/voix/enregistrer", {"texte": memo, "donnees": base64.b64encode(b"bonjour").decode()}, tp).get("HTTP") == 400, "format inconnu : refusé")
OK(call("/api/prof/voix/enregistrer", {"texte": "", "donnees": WEBM}, tp).get("HTTP") == 400, "texte vide : refusé")
OK(call("/api/prof/voix/enregistrer", {"texte": "x", "donnees": base64.b64encode(b"\x1a\x45\xdf\xa3" + b"0" * (5 * 1024 * 1024)).decode()}, tp).get("HTTP") == 400, "plus de 5 Mo : refusé")
# question
foret = next(r for r in L["rubriques"] if "Forêt des Noms" in r["titre"])
q0 = foret["textes"][0]["texte"]
OGG = base64.b64encode(b"OggS" + b"\x00" * 200).decode()
call("/api/prof/voix/enregistrer", {"texte": q0, "donnees": OGG}, tp)
OK(any(f["chemin"].startswith("/medias/voix-") for f in call("/api/medias")["fichiers"]), "voix dans la copie locale des postes")
cle = S.cle_voix(memo)
st = urllib.request.urlopen("http://127.0.0.1:8797/medias/voix-" + cle)
OK(st.status == 200 and st.headers["Content-Type"] == "audio/webm", "voix servie avec le bon type")
# réenregistrer remplace (ogg -> remplace le webm)
call("/api/prof/voix/enregistrer", {"texte": memo, "donnees": OGG}, tp)
OK(not os.path.exists(D + "/medias/voix-%s.webm" % cle) and os.path.exists(D + "/medias/voix-%s.ogg" % cle), "réenregistrer remplace l'ancien fichier")
OK(call("/api/prof/voix/liste", {"carte": "p01"}, tp)["rubriques"][0]["textes"][0]["voix"] is not None, "liste : enregistrement signalé")
# élève
call("/api/prof/eleves/ajouter", {"pseudos": ["Léa"]}, tp)
e = list(S.partage.ETAT.eleves["eleves"].values())[0]
ja = call("/api/connexion", {"id": e["id"], "pin": e["pin"]})["jeton"]
call("/api/profil", {"classe": "guerrier", "nom": "A", "avatar": dict(S.AVATAR_DEFAUT)}, ja)
et = call("/api/etat", None, ja)
OK(next(c for c in et["cartes"] if c["id"] == "p01")["memo_voix"].startswith("/medias/voix-" + cle), "mémo : voix envoyée à l'élève")
OK(next(c for c in et["cartes"] if c["id"] == "p02")["memo_voix"] is None, "mémo non enregistré : pas de voix")
# question en combat : on force la question enregistrée en tête de file
q = next(q for q in S.partage.ETAT.questions["foret"] if S.texte_voix_question(q) == q0)
pub = S.question_publique(q)
OK(pub["voix"] and pub["voix"].startswith("/medias/voix-"), "question enregistrée : voix dans la question (%s)" % q["type"])
autre = next(q for q in S.partage.ETAT.questions["foret"] if S.texte_voix_question(q) != q0)
OK(S.question_publique(autre)["voix"] is None, "autre question : pas de voix")
r = call("/api/combat/debut", {"zone": "foret"}, ja)
OK("voix" in (r.get("etat") or r).get("question", {}), "combat : champ voix présent dans la question")
# village : pages et question
V = call("/api/prof/voix/liste", {"carte": "village"}, tp)
gar = next(r for r in V["rubriques"] if "Garde" in r["titre"])
OK(len(gar["textes"]) == 3, "garde : 2 pages + la question")
for t in gar["textes"]: call("/api/prof/voix/enregistrer", {"texte": t["texte"], "donnees": OGG}, tp)
g = next(i for i in call("/api/etat", None, ja)["village"]["interactions"] if i["id"] == "garde")
OK(all(g["voix"]) and len(g["voix"]) == 2 and g["question"]["voix"], "village : voix des 2 pages et de la question")
# texte modifié -> orpheline
it = S.partage.ETAT.interaction("garde")
call("/api/prof/village/enregistrer", {"interaction": dict(it, texte="Nouveau texte.")}, tp)
g = next(i for i in call("/api/etat", None, ja)["village"]["interactions"] if i["id"] == "garde")
OK(g["voix"] == [None], "texte modifié : l'ancienne voix ne s'applique plus")
o = call("/api/prof/voix/liste", {"carte": "village"}, tp)["orphelines"]
OK(o == 2, "2 enregistrements orphelins signalés")
r = call("/api/prof/voix/nettoyer", {}, tp)
OK(r["supprimees"] == 2 and call("/api/prof/voix/liste", {"carte": "village"}, tp)["orphelines"] == 0, "nettoyage des orphelins")
call("/api/prof/voix/supprimer", {"cle": cle}, tp)
OK(cle not in S.partage.ETAT.voix and not os.path.exists(D + "/medias/voix-%s.ogg" % cle), "suppression")
S2 = S.Etat(); OK(len(S2.voix) == len(S.partage.ETAT.voix) >= 2, "voix.json relu au redémarrage")
print("\n" + ("TOUT OK" if not nok else "%d ÉCHEC(S)" % nok)); srv.shutdown()
