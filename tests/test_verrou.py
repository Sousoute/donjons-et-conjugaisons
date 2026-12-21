"""2.19 : progression linéaire entre les cartes (boss du point N → point N+1), déblocage par élève, interrupteur."""
import sys, os, json, threading, urllib.request, urllib.error, shutil, tempfile
src = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
tmp = tempfile.mkdtemp(); shutil.copytree(src, tmp + "/g", ignore=shutil.ignore_patterns("node_modules", "dist", "distribution", ".git", "tests", "*.zip", "eleves.json", "config.json", "journal.jsonl", "application"))
sys.path.insert(0, tmp + "/g"); os.chdir(tmp + "/g")
import serveur as S
S.partage.ETAT = S.Etat()
E = S.partage.ETAT
E.config["punition"]["delai_min_reponse_s"] = 0
E.config["punition"]["delai_apres_defaite_min"] = 0
E.config["cartes_ouvertes"] = ["p01", "p02", "p03"]
srv = S.ThreadingHTTPServer(("127.0.0.1", 8797), S.Gestionnaire)
threading.Thread(target=srv.serve_forever, daemon=True).start()
def call(p, d=None, j=None):
    req = urllib.request.Request("http://127.0.0.1:8797" + p, data=None if d is None else json.dumps(d).encode(), headers={"Content-Type": "application/json", "X-Jeton": j or ""})
    try: return json.loads(urllib.request.urlopen(req).read())
    except urllib.error.HTTPError as e: return {"HTTP": e.code, **json.loads(e.read())}
OK = lambda c, m: print(("OK  " if c else "ÉCHEC ") + m)
def bonne(c):
    cb = E.combats[c["cid"]]; q = E.q_par_id(cb["file"][cb["idx"]])
    return q["cibles"] if q["type"] == "trouver" else (q["reponses"][0] if q["type"] == "saisie" else q["reponse"])
def gagner(zone, j):
    c = call("/api/combat/debut", {"zone": zone}, j)
    if "erreur" in c: return c
    while True:
        r = call("/api/combat/repondre", {"cid": c["cid"], "reponse": bonne(c), "certitude": "sur"}, j)
        if r.get("fini"): return r["resultat"]

tp = call("/api/prof/connexion", {"mot_de_passe": "grimoire"})["jeton"]
call("/api/prof/eleves/ajouter", {"pseudos": ["Léa", "Tom"]}, tp)
el = {e["pseudo"]: e for e in E.eleves["eleves"].values()}
J = {n: call("/api/connexion", {"id": e["id"], "pin": e["pin"]})["jeton"] for n, e in el.items()}
for n in J: call("/api/profil", {"classe": "mage", "nom": n, "avatar": dict(S.AVATAR_DEFAUT)}, J[n])

OK(E.config["progression_lineaire"] is True, "progression linéaire activée par défaut")
et = call("/api/etat", None, J["Léa"]); ca = {c["id"]: c for c in et["cartes"]}
OK(ca["p01"]["ouverte"] and not ca["p02"]["ouverte"] and "point 1" in (ca["p02"]["verrou"] or ""), "point 2 verrouillé : « %s »" % ca["p02"]["verrou"])
OK(not ca["p03"]["ouverte"] and ca["p03"]["verrou"], "point 3 verrouillé aussi")
OK(not ca["p04"]["ouverte"] and not ca["p04"]["verrou"], "point 4 : scellé par l'enseignant (pas de message de progression)")
z2 = next(z for z in et["zones"] if z["id"] == "p02-sujet")
OK(z2["statut"]["verrouillee"] and z2["statut"]["verrou"] and not z2["statut"]["scellee"], "donjon du point 2 : verrouillé par la progression")
r = call("/api/combat/debut", {"zone": "p02-sujet"}, J["Léa"])
OK(r.get("HTTP") == 400 and "boss du point 1" in r["erreur"], "combat refusé : « %s »" % r.get("erreur"))
# Léa bat les donjons puis le boss du point 1
for z in ["foret", "grotte", "marais", "tour", "labyrinthe"]: gagner(z, J["Léa"])
r = gagner("citadelle", J["Léa"])
OK(r["victoire"] and r.get("carte_debloquee", {}).get("id") == "p02" and r["carte_debloquee"]["ouverte"], "boss du point 1 vaincu : point 2 annoncé comme déverrouillé")
ca = {c["id"]: c for c in call("/api/etat", None, J["Léa"])["cartes"]}
OK(ca["p02"]["ouverte"] and not ca["p03"]["ouverte"], "point 2 accessible, point 3 toujours verrouillé")
OK("victoire" in gagner("p02-sujet", J["Léa"]), "combat du point 2 possible")
# rejouer le boss ne réannonce rien
E.eleves["eleves"][el["Léa"]["id"]]["bonus_tentatives"]["citadelle"] = 5
r = gagner("citadelle", J["Léa"])
OK("carte_debloquee" not in r, "boss rebattu : pas de nouvelle annonce")
# Tom : déblocage par l'enseignant
st = {x["pseudo"]: x for x in call("/api/prof/etat", None, tp)["eleves"]}
OK(st["Tom"]["carte_bloquee"]["id"] == "p02" and st["Léa"]["carte_bloquee"]["id"] == "p03", "suivi : première carte bloquée de chaque élève")
OK(call("/api/prof/eleves/debloquer_carte", {"id": el["Tom"]["id"], "carte": "p02"}, tp).get("ok"), "l'enseignant débloque le point 2 pour Tom")
ca = {c["id"]: c for c in call("/api/etat", None, J["Tom"])["cartes"]}
OK(ca["p02"]["ouverte"] and not ca["p03"]["ouverte"], "Tom : point 2 ouvert, point 3 toujours verrouillé (boss 2 non vaincu)")
OK(call("/api/prof/eleves/debloquer_carte", {"id": el["Tom"]["id"], "carte": "xx"}, tp).get("HTTP") == 400, "carte inconnue refusée")
OK(call("/api/prof/eleves/debloquer_carte", {"id": el["Tom"]["id"], "carte": "p02"}, J["Tom"]).get("HTTP") in (401, 403), "réservé à l'enseignant")
call("/api/prof/eleves/debloquer_carte", {"id": el["Tom"]["id"], "carte": "p02", "annuler": True}, tp)
OK(not {c["id"]: c for c in call("/api/etat", None, J["Tom"])["cartes"]}["p02"]["ouverte"], "déblocage annulable")
# interrupteur
OK("HTTP" not in call("/api/prof/config", {"progression_lineaire": False}, tp) and E.config["progression_lineaire"] is False, "Réglages : progression linéaire désactivée")
ca = {c["id"]: c for c in call("/api/etat", None, J["Tom"])["cartes"]}
OK(ca["p02"]["ouverte"] and ca["p03"]["ouverte"] and not ca["p04"]["ouverte"], "désactivée : seules les ouvertures de l'enseignant comptent")
call("/api/prof/config", {"progression_lineaire": True}, tp)
# profil professeur
jp = call("/api/prof/jouer", {"mot_de_passe": "grimoire"})["jeton"]
OK(all(c["ouverte"] for c in call("/api/etat", None, jp)["cartes"]), "profil professeur : tout est accessible")
srv.shutdown()

# ---------------------------------------------------------------- migration depuis la 2.18
from grimoire import etat as ET
from grimoire.outils import ecrire_json
from grimoire.config import F_ELEVES
ecrire_json(F_ELEVES, {"eleves": {"a1": {"id": "a1", "pseudo": "Ancien", "pin": "1", "xp": 0, "or": 0, "achats": [],
    "migrations": ["familiers_218"], "heros": None, "leitner": {}, "notions": {},
    "zones": {"p03-present": {"victoires": 2, "defaites": 0}, "foret": {"victoires": 1}, "p02-cod": {"victoires": 0, "defaites": 3}}}}})
a = ET.Etat().eleves["eleves"]["a1"]
OK(sorted(a["cartes_debloquees"]) == ["p01", "p03"], "migration : les cartes où l'élève a déjà gagné restent ouvertes pour lui (%s)" % a["cartes_debloquees"])
