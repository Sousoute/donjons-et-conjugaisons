"""2.25 : répétition espacée non contournable, révision du jour, seuil des boss, réponses écrites, signalements, prochaine séance."""
import sys, os, json, threading, time, urllib.request, urllib.error, tempfile
src = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.environ["GRIMOIRE_DONNEES"] = tempfile.mkdtemp(); os.environ["GRIMOIRE_CONTENU_DEFAUT"] = src + "/donnees/contenu.json"
sys.path.insert(0, src)
import serveur as S
from grimoire import memoire, revision
from datetime import datetime, timedelta
S.partage.ETAT = S.Etat()
E = S.partage.ETAT
E.config["punition"]["delai_min_reponse_s"] = 0
E.config["punition"]["delai_apres_defaite_min"] = 0
E.config["cartes_ouvertes"] = ["p01", "p02"]
srv = S.ThreadingHTTPServer(("127.0.0.1", 0), S.Gestionnaire)
threading.Thread(target=srv.serve_forever, daemon=True).start()
def call(p, d=None, j=None):
    req = urllib.request.Request("http://127.0.0.1:%d%s" % (srv.server_address[1], p), data=None if d is None else json.dumps(d).encode(), headers={"Content-Type": "application/json", "X-Jeton": j or ""})
    try: return json.loads(urllib.request.urlopen(req).read())
    except urllib.error.HTTPError as e: return {"HTTP": e.code, **json.loads(e.read())}
n_echec = 0
def OK(c, m):
    global n_echec; n_echec += not c; print(("OK  " if c else "ÉCHEC ") + m)

# ---- mémoire espacée (fonction pure)
J, t0 = memoire.JOUR, 1_000_000_000
L = memoire.noter(None, True, t0)
for i in range(5): L = memoire.noter(L, True, t0 + i * 60)
OK(L["b"] == 2, "cinq réussites dans la même heure ne valent qu'une étape (boîte %d)" % L["b"])
L, t, boites = memoire.noter(None, True, t0), t0, [2]
while L["b"] < 5:
    t = L["due"] + 1; L = memoire.noter(L, True, t); boites.append(L["b"])
OK(boites == [2, 3, 4, 5] and 12 <= (t - t0) / J <= 14, "acquise après 4 réussites espacées sur %.1f jours" % ((t - t0) / J))
suite = memoire.noter(L, True, L["due"] + 1)
OK(suite["b"] == 5 and (suite["due"] - L["due"]) / J > 28, "une question acquise est vérifiée un mois plus tard")
OK(memoire.noter(L, False, t0)["b"] == 1, "une erreur ramène au lendemain, même avant l'échéance")

# ---- élèves
tp = call("/api/prof/connexion", {"mot_de_passe": "grimoire"})["jeton"]
call("/api/prof/eleves/ajouter", {"pseudos": ["Léa", "Tom", "Zoé"]}, tp)
el = {e["pseudo"]: e for e in E.eleves["eleves"].values()}
JT = {n: call("/api/connexion", {"id": e["id"], "pin": e["pin"]})["jeton"] for n, e in el.items()}
for n in JT: call("/api/profil", {"classe": {"Léa": "guerrier", "Tom": "druide", "Zoé": "voleur"}[n], "nom": n, "avatar": dict(S.AVATAR_DEFAUT)}, JT[n])
def juste(cid):
    cb = E.combats[cid]; q = E.q_par_id(cb["file"][cb["idx"]])
    return q["cibles"] if q["type"] == "trouver" else q["reponses"][0] if q["type"] == "saisie" else q["reponse"]
def rep(c, j, ok=True, cert="sur"): return call("/api/combat/repondre", {"cid": c["cid"], "reponse": juste(c["cid"]) if ok else "zzz", "certitude": cert}, j)
lea = el["Léa"]

r = call("/api/etat", None, JT["Léa"])["revision"]
OK(r["actif"] and not r["a_faire"] and r["n"] == 0, "rien à réviser au premier jour")
OK("erreur" in call("/api/combat/debut", {"zone": "revision"}, JT["Léa"]), "révision vide : refus clair")
# des questions à échéance dans deux points
def echeance(e, zid, n, b, retard=1):
    for q in E.questions[zid][:n]: e["leitner"][q["id"]] = {"b": b, "due": time.time() - retard * J}
echeance(lea, "foret", 12, 2); echeance(lea, "citadelle", 5, 1); echeance(lea, "p02-sujet", 6, 1)
r = call("/api/etat", None, JT["Léa"])["revision"]
OK(r["total"] == 12, "carte verrouillée et boss non vaincu : leurs questions ne sont pas révisées (%d)" % r["total"])
lea["zones"]["citadelle"] = {"victoires": 1, "defaites": 0, "tentatives": 1}
r = call("/api/etat", None, JT["Léa"])["revision"]
OK(r["total"] == 23 and r["n"] == 8 and r["obligatoire"] and r["prime"] == 15, "23 questions à échéance, 8 pour aujourd'hui")
x = call("/api/combat/debut", {"zone": "grotte"}, JT["Léa"])
OK("révision" in x.get("erreur", ""), "les donjons attendent la révision : « %s »" % x.get("erreur"))
or0 = lea["or"]; c = call("/api/combat/debut", {"zone": "revision"}, JT["Léa"])
file_ = E.combats[c["cid"]]["file"]; pts = [E.zone(q.split(":")[0])["carte"] for q in file_]
OK(len(file_) == 8 and pts.count("p01") == 4 and all(a != b for a, b in zip(pts, pts[1:])), "les deux points alternent : %s" % pts)
OK(all(lea["leitner"][q]["b"] == 1 for q in file_ if q.startswith("p02")), "les plus fragiles d'abord")
OK("erreur" in call("/api/combat/potion", {"cid": c["cid"]}, JT["Léa"]) and "erreur" in call("/api/combat/competence", {"cid": c["cid"]}, JT["Léa"]), "ni potion ni compétence")
rates = file_[1]
rr = rep(c, JT["Léa"]); rr = rep(c, JT["Léa"], ok=False)
OK(rr["degats_e"] == 0 and rr["etat"]["pv_e"] == rr["etat"]["pv_e_max"], "une erreur en révision ne coûte pas de PV")
for _ in range(6): rr = rep(c, JT["Léa"])
OK(not rr.get("fini") and E.combats[c["cid"]]["file"][8] == rates, "la question ratée revient à la fin")
rr = rep(c, JT["Léa"]); res = rr["resultat"]
OK(rr["fini"] and res["ok"] == 7 and res["n"] == 8 and res["rattrapees"] == 1 and res["prime"] == 15 and lea["or"] == or0 + 15, "bilan : 7/8 du premier coup, 1 rattrapée, +15 or")
OK(lea["leitner"][rates]["b"] == 1 and lea["leitner"][rates]["due"] > time.time(), "la question rattrapée revient quand même demain")
r = call("/api/etat", None, JT["Léa"])["revision"]
OK(not r["a_faire"] and r["total"] == 15 and r["n"] == 8, "révision du jour faite ; il reste 15 questions, au choix de l'élève")
c = call("/api/combat/debut", {"zone": "grotte"}, JT["Léa"]); OK("cid" in c, "les donjons sont rouverts")
call("/api/combat/abandon", {"cid": c["cid"]}, JT["Léa"])
c = call("/api/combat/debut", {"zone": "revision"}, JT["Léa"]); xp = lea["xp"]; rep(c, JT["Léa"])
rr = call("/api/combat/abandon", {"cid": c["cid"]}, JT["Léa"])
OK(rr["resultat"]["revision"] and not rr["resultat"]["terminee"] and rr["resultat"]["prime"] == 0 and lea["xp"] > xp, "s'interrompre : rien de perdu, pas de seconde prime")
call("/api/prof/config", {"revision": {"obligatoire": False}}, tp); lea["revision"] = {}
OK("cid" in call("/api/combat/debut", {"zone": "grotte"}, JT["Léa"]), "révision facultative : les donjons restent ouverts")
call("/api/prof/config", {"revision": {"actif": False}}, tp)
OK(call("/api/etat", None, JT["Léa"])["revision"]["n"] == 0, "révision désactivée")

# ---- boss : seuil
def boss(nom, juste_n, faux_n, cert="sur", zone="citadelle"):
    el[nom]["zones"] = {z["id"]: {"victoires": 1} for z in E.contenu["zones"] if z["type"] == "donjon"}
    c = call("/api/combat/debut", {"zone": zone}, JT[nom])
    for i in range(juste_n + faux_n):
        r = rep(c, JT[nom], ok=i >= faux_n, cert=cert)
        if r.get("fini"): return c, r, i + 1
    return c, r, i + 1
st = next(z for z in call("/api/etat", None, JT["Tom"])["zones"] if z["id"] == "citadelle")["statut"]
OK((st["but"], st["sur"]) == (16, 20), "règle affichée : 16 sur 20")
c, r, n = boss("Tom", 16, 4)
OK(r["fini"] and r["resultat"]["victoire"] and n == 20, "16 justes et 4 erreurs : victoire à la 20e question")
c, r, n = boss("Zoé", 0, 9)
OK(r["fini"] and not r["resultat"]["victoire"] and n == 5 and r["etat"]["pv_e"] == 0, "la 5e erreur fait perdre : « %s »" % r["resultat"]["motif"])
el["Tom"]["zones"] = {}; c, r, n = boss("Tom", 16, 0, "hesitant"); OK(r["resultat"]["victoire"] and n == 16, "la certitude ne change pas le seuil")
xh = r["resultat"]["xp"] - r["resultat"]["xp_avant"]
el["Tom"]["zones"] = {}; c = boss("Tom", 3, 0)[0]
OK("erreur" in call("/api/combat/competence", {"cid": c["cid"]}, JT["Tom"]), "compétence refusée face au boss")
x0 = E.combats[c["cid"]]["xp_gagne"]; rep(c, JT["Tom"], ok=False)
OK(E.combats[c["cid"]]["xp_gagne"] < x0, "se tromper en étant sûr coûte de l'XP")
OK("erreur" in call("/api/prof/config", {"boss": {"seuil": 21, "questions": 20}}, tp), "seuil impossible refusé")
call("/api/prof/config", {"boss": {"seuil": 9, "questions": 10, "aides": True}}, tp)
el["Tom"]["zones"] = {}; c, r, n = boss("Tom", 0, 1); r = call("/api/combat/competence", {"cid": c["cid"]}, JT["Tom"])
OK(r["boss"]["err"] == 0 and r["pv_e"] == 100, "aides autorisées : le druide efface une erreur")
E.questions["mini"] = E.questions["foret"][:4]
OK(S.regle_boss({"id": "mini"}) == (4, 4), "boss de 4 questions : seuil en proportion")
call("/api/prof/config", {"boss": {"seuil": 16, "questions": 20, "aides": False}}, tp)

# ---- réponses écrites
q = S.parser_ligne("saisie | Mets au style indirect : Il dit : « Je pars. » | Il dit qu'il part. | Le pronom change.", {"id": "z"})
for r_, ok in (("il dit qu’il part", True), ("Il dit  qu'il part !", True), ("Il dit qu'il pars.", False), ("Il dit, qu'il part.", True)):
    OK(S.verifier(q, r_) is ok, "réponse écrite « %s » : %s" % (r_, "acceptée" if ok else "refusée"))
OK(S.question_publique(q)["phrase"] and S.verifier({"type": "saisie", "reponses": ["à"]}, "a") is False, "phrase entière signalée au jeu ; les accents comptent")
a = S.parser_ligne("qcm | Q ? | oui | non | court", {"id": "z"})["id"]
OK(a == S.parser_ligne("qcm | Q ? | oui | non | une explication bien plus longue", {"id": "z"})["id"] != S.parser_ligne("qcm | Q ? | oui | jamais | court", {"id": "z"})["id"], "réécrire l'explication garde l'identifiant de la question")

# ---- signalements
c = call("/api/combat/debut", {"zone": "foret"}, JT["Léa"])
OK("erreur" in call("/api/combat/signaler", {"cid": c["cid"], "motif": "reponse"}, JT["Léa"]), "rien à signaler avant d'avoir répondu")
qid = E.combats[c["cid"]]["file"][0]; rep(c, JT["Léa"], ok=False)
OK("erreur" in call("/api/combat/signaler", {"cid": c["cid"], "motif": "autre"}, JT["Léa"]), "motif libre refusé (pas de texte écrit par l'élève)")
for m in ("question", "reponse"): call("/api/combat/signaler", {"cid": c["cid"], "motif": m}, JT["Léa"])
l = call("/api/prof/signalements", {}, tp)["questions"]
OK(len(l) == 1 and l[0]["qid"] == qid and len(l[0]["signalements"]) == 1 and l[0]["signalements"][0]["r"] == "zzz" and l[0]["n"] >= 1, "un signalement par élève et par question, avec la réponse donnée")
OK(S.parser_ligne(E.zone("foret")["texte"].splitlines()[l[0]["ligne"]], E.zone("foret"))["id"] == qid, "la ligne à corriger est retrouvée")
OK(call("/api/prof/etat", None, tp)["nb_signalements"] == 1 and call("/api/prof/signalements/traiter", {"qid": qid}, tp).get("ok") and call("/api/prof/etat", None, tp)["nb_signalements"] == 0, "signalement traité")

# ---- prochaine séance
open(S.F_JOURNAL, "w").close()
def jr(nom, zid, res, jours=1, c="sur"):
    for i, ok in enumerate(res):
        S.journaliser({"t": (datetime.now() - timedelta(days=jours) + timedelta(minutes=i)).isoformat(timespec="seconds"), "e": el[nom]["id"], "z": zid,
                       "q": E.questions[zid][i % 20]["id"], "ok": bool(ok), "c": c, "r": "x"})
jr("Léa", "p02-cod", [0, 0, 1, 0, 0, 1]); jr("Zoé", "p02-cod", [0, 0, 0, 1], c="hesitant"); jr("Tom", "p02-cod", [1] * 9)
jr("Tom", "p02-sujet", [0, 0]); jr("Léa", "p02-coi", [0, 0, 0, 0, 0], jours=60); jr("Zoé", "p02-attribut" if "p02-attribut" in E.questions else "p02-sujet", [0, 0, 0, 0, 1, 1, 1, 1, 1])
el["Zoé"]["zones"]["p02-boss"] = {"tentatives": 2, "victoires": 0, "meilleur": 55}
s = call("/api/prof/seance", {"groupe": "*"}, tp)
OK([n["notion"] for n in s["notions"]] == ["COD"], "une seule notion à reprendre : trop peu de réponses, trop ancien ou déjà redressé ne comptent pas (%s)" % [n["notion"] for n in s["notions"]])
n = s["notions"][0]
OK({b["pseudo"] for b in n["besoin"]} == {"Léa", "Zoé"} and [a["pseudo"] for a in n["appuis"]] == ["Tom"] and n["sur_faux"] == 4, "groupe Léa + Zoé, Tom peut aider, 4 erreurs « sûr »")
OK(n["exemples"][0]["eleves"] == 2 and n["exemples"][0]["erreur"] == "x" and n["point"] == 2, "exemple commun aux deux élèves")
OK([b["boss"] for b in s["bloques"] if b["pseudo"] == "Zoé" and b["zone"] == "p02-boss"] and s["bloques"][0]["but"] == 16, "Zoé est bloquée au boss 2")
OK(call("/api/prof/seance", {"groupe": ""}, tp)["nb_eleves"] == 3, "filtre par classe")
print("%d ÉCHEC(S)" % n_echec if n_echec else "tout passe"); sys.exit(bool(n_echec))
