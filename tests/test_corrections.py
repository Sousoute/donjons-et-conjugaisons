"""Bugs corrigés en 2.11 : chaque vérification échouait (ou plantait) avant la correction."""
import http.client
import json
import os
import shutil
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.request

src = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
tmp = tempfile.mkdtemp()
shutil.copytree(src, tmp + "/g", ignore=shutil.ignore_patterns("node_modules", "dist", "distribution", ".git", "tests",
                                                                "*.zip", "application", "__pycache__"))
D = tmp + "/d"
os.makedirs(D)
shutil.copy(src + "/donnees/contenu.json", D)
# Données « anciennes » : mot de passe en clair, élève créé avant l'apparition de certains champs
json.dump({"mot_de_passe_prof": "ancien-mdp", "punition": {}, "raid": {"nom": "Dragon", "pv_max": 100, "degats": 80,
                                                                       "actif": True}},
          open(D + "/config.json", "w"))
json.dump({"eleves": {"vieux": {"id": "vieux", "pseudo": "Ancien", "pin": "1111", "heros": None, "xp": 0, "or": 50,
                                "potions": 0, "achats": [], "zones": {}, "leitner": {}, "notions": {},
                                "serie_defaites": 0, "stats": {"rep": 0, "ok": 0, "sur": 0, "sur_faux": 0}}}},
          open(D + "/eleves.json", "w"))
os.environ["GRIMOIRE_DONNEES"] = D
sys.path.insert(0, tmp + "/g")
os.chdir(tmp + "/g")
import serveur as S  # noqa: E402

PORT = 8796
S.partage.ETAT = S.Etat()
S.partage.ETAT.config["punition"]["delai_min_reponse_s"] = 0
srv = S.ThreadingHTTPServer(("127.0.0.1", PORT), S.Gestionnaire)
threading.Thread(target=srv.serve_forever, daemon=True).start()
E = lambda: S.partage.ETAT  # noqa: E731


def call(p, d=None, j=None):
    req = urllib.request.Request("http://127.0.0.1:%d%s" % (PORT, p), data=None if d is None else json.dumps(d).encode(),
                                 headers={"Content-Type": "application/json", "X-Jeton": j or ""})
    try:
        return json.loads(urllib.request.urlopen(req).read())
    except urllib.error.HTTPError as e:
        return {"HTTP": e.code, **json.loads(e.read())}


nok = 0


def OK(c, m):
    global nok
    print(("OK  " if c else "ÉCHEC ") + m)
    nok += (not c)


# ---------------------------------------------------------------- mot de passe haché
cfg = json.load(open(D + "/config.json"))
OK(cfg["mot_de_passe_prof"].startswith("pbkdf2$") and "ancien-mdp" not in json.dumps(cfg),
   "ancien mot de passe en clair converti en empreinte dans config.json")
OK(call("/api/prof/connexion", {"mot_de_passe": "mauvais"}).get("HTTP") == 403, "mauvais mot de passe refusé")
tp = call("/api/prof/connexion", {"mot_de_passe": "ancien-mdp"})["jeton"]
OK(bool(tp), "l'ancien mot de passe fonctionne toujours")
OK(call("/api/prof/config", {"mot_de_passe": "nouveau-mdp"}, tp).get("ok"), "changement de mot de passe")
OK("nouveau-mdp" not in open(D + "/config.json").read(), "le nouveau mot de passe n'est pas stocké en clair")
tp = call("/api/prof/connexion", {"mot_de_passe": "nouveau-mdp"})["jeton"]
OK(bool(tp), "connexion avec le nouveau mot de passe")
OK("mot_de_passe_prof" not in json.dumps(call("/api/prof/etat", None, tp)["config"]), "l'empreinte n'est pas envoyée")

# ---------------------------------------------------------------- fiche d'élève ancienne complétée
vieux = E().eleves["eleves"]["vieux"]
OK(vieux["village"] == [] and vieux["bonus_tentatives"] == {} and vieux["stats"]["hes"] == 0,
   "fiche ancienne : champs manquants ajoutés (village, bonus_tentatives, stats.hes)")

# ---------------------------------------------------------------- limite d'essais du code secret, sans bloquer le serveur
call("/api/prof/eleves/ajouter", {"pseudos": ["Léa", "Noé"]}, tp)
el = {e["pseudo"]: e for e in E().eleves["eleves"].values()}
lea, noe = el["Léa"], el["Noé"]
OK(all(e["pin"].isdigit() and len(e["pin"]) == 4 for e in (lea, noe)), "codes secrets à 4 chiffres")
t0 = time.time()
codes = [call("/api/connexion", {"id": lea["id"], "pin": "%04d" % ((int(lea["pin"]) + k) % 10000)}).get("HTTP")
         for k in range(1, 6)]
OK(codes == [403] * 5, "5 mauvais codes refusés")
OK(time.time() - t0 < 1.5, "plus de pause de 0,6 s par erreur (le serveur restait bloqué pour toute la classe)")
r = call("/api/connexion", {"id": lea["id"], "pin": lea["pin"]})
OK(r.get("HTTP") == 429 and "Attends" in r["erreur"], "6e essai, même avec le bon code : attente imposée (%s)" % r.get("erreur"))
OK("jeton" in call("/api/connexion", {"id": noe["id"], "pin": noe["pin"]}), "un autre élève n'est pas bloqué")
S.LIMITEUR.etat.clear()
ja = call("/api/connexion", {"id": lea["id"], "pin": lea["pin"]})["jeton"]
OK(bool(ja), "après l'attente, le bon code fonctionne")
for k in range(5):
    call("/api/prof/connexion", {"mot_de_passe": "faux%d" % k})
OK(call("/api/prof/connexion", {"mot_de_passe": "nouveau-mdp"}).get("HTTP") == 429, "mot de passe enseignant : même limite")
S.LIMITEUR.etat.clear()

# ---------------------------------------------------------------- combat pendant que l'enseignant modifie le lieu
call("/api/profil", {"classe": "voleur", "nom": "Aube", "avatar": dict(S.AVATAR_DEFAUT)}, ja)
foret = dict(E().zone("foret"))
c = call("/api/combat/debut", {"zone": "foret"}, ja)
OK(c.get("question") is not None, "combat lancé dans la Forêt")
# l'enseignant corrige TOUTES les questions du lieu (nouvelles empreintes) pendant le combat
nouveau_texte = "\n".join(("qcm | Question corrigée %d ? | oui | non ; peut-être" % i) for i in range(5))
r = call("/api/prof/zone", {"zone": dict(foret, texte=nouveau_texte)}, tp)
OK(r.get("ok") and r["nb_questions"] == 5, "l'enseignant réécrit les questions pendant le combat")
r = call("/api/combat/repondre", {"cid": c["cid"], "reponse": "oui", "certitude": "sur"}, ja)
OK("HTTP" not in r and r.get("correct") is True, "la réponse suivante fonctionne (avant : erreur 500 à chaque réponse)")
OK(r["etat"]["question"]["enonce"].startswith("Question corrigée"), "la question suivante est une question corrigée")
r = call("/api/combat/competence", {"cid": c["cid"]}, ja)
OK("HTTP" not in r and r.get("esquive"), "compétence utilisable après la modification")
# l'enseignant supprime le lieu
or_avant = E().eleves["eleves"][lea["id"]]["or"]
call("/api/prof/zone/supprimer", {"id": "foret"}, tp)
r = call("/api/combat/potion", {"cid": c["cid"]}, ja)
OK(r.get("fini") and r["resultat"].get("interrompu"), "lieu supprimé : combat interrompu proprement")
OK(E().eleves["eleves"][lea["id"]]["or"] == or_avant and E().eleves["eleves"][lea["id"]]["serie_defaites"] == 0,
   "interruption sans pénalité (or, série de défaites)")
OK("HTTP" not in call("/api/etat", None, ja), "le monde s'affiche toujours")
# boss : tentative rendue si le boss est vidé pendant le combat
boss = next(z for z in E().contenu["zones"] if z["type"] in ("boss", "boss_lecon") and z.get("carte") == "p01")
lea_e = E().eleves["eleves"][lea["id"]]
for p_ in boss.get("prerequis", []):
    lea_e["zones"][p_] = {"victoires": 1, "defaites": 0, "tentatives": 0}
c = call("/api/combat/debut", {"zone": boss["id"]}, ja)
OK(lea_e["zones"][boss["id"]]["tentatives"] == 1, "boss : une tentative consommée")
call("/api/prof/zone", {"zone": dict(boss, texte="# plus aucune question")}, tp)
r = call("/api/combat/repondre", {"cid": c["cid"], "reponse": "x"}, ja)
OK(r.get("fini") and r["resultat"].get("interrompu"), "boss vidé pendant le combat : interrompu")
OK(lea_e["zones"][boss["id"]]["tentatives"] == 0, "la tentative de boss est rendue")

# ---------------------------------------------------------------- lieu enregistré avec une valeur invalide
n_zones = len(E().contenu["zones"])
r = call("/api/prof/zone", {"zone": {"id": "nouveau-lieu", "type": "donjon", "nom": "Essai", "pv": "beaucoup"}}, tp)
OK(r.get("HTTP") == 400 and "PV" in r["erreur"], "PV invalides : message clair (avant : erreur 500)")
OK(len(E().contenu["zones"]) == n_zones and not E().zone("nouveau-lieu"),
   "aucun lieu à moitié créé (avant : un lieu sans carte ni PV restait en mémoire, puis était enregistré)")
OK("HTTP" not in call("/api/etat", None, ja), "le monde s'affiche toujours")
r = call("/api/prof/zone", {"zone": {"id": "sans-nom", "type": "donjon", "texte": "qcm | a ? | b | c"}}, tp)
OK(r.get("ok") and E().zone("sans-nom")["nom"] == "sans-nom", "lieu créé sans nom : il prend son identifiant")
OK(call("/api/prof/zones/pv", {"pv_donjon": 50, "pv_boss": "x"}, tp).get("HTTP") == 400
   and E().zone("sans-nom")["pv"] != 50, "PV en masse : une valeur invalide ne modifie rien")

# ---------------------------------------------------------------- format des questions
r = call("/api/prof/zone/verifier", {"zone": {"texte": "saisie | Écris le pluriel de « cheval » | ;"}}, tp)
OK(r["nb_questions"] == 0 and r["erreurs"], "saisie sans réponse refusée (avant : plantage du combat à la correction)")
r = call("/api/prof/zone/verifier", {"zone": {"texte": "qcm | 2 + 2 ? | quatre | trois ; Quatre"}}, tp)
OK(r["nb_questions"] == 0 and "bonne réponse" in r["erreurs"][0]["erreur"], "qcm : bonne réponse aussi parmi les mauvaises")
r = call("/api/prof/zone/verifier", {"zone": {"texte": "qcm | 2 + 2 ? | quatre | trois ; trois"}}, tp)
OK(r["nb_questions"] == 0, "qcm : mauvaise réponse en double")

# ---------------------------------------------------------------- réglages : rien à moitié enregistré
avant = json.dumps(E().config, sort_keys=True)
r = call("/api/prof/config", {"punition": {"pv_eleve": 77}, "recompenses": {"base_donjon": "beaucoup"}}, tp)
OK(r.get("HTTP") == 400 and json.dumps(E().config, sort_keys=True) == avant,
   "réglage invalide : aucun autre réglage modifié (avant : PV changés, erreur affichée)")
OK(call("/api/prof/config", {"raid": {"pv_max": "x"}}, tp).get("HTTP") == 400, "PV du raid invalides : message clair")
call("/api/prof/config", {"raid": {"pv_max": 50}}, tp)
OK(E().config["raid"]["degats"] <= 50, "PV du raid baissés : dégâts ramenés au maximum")

# ---------------------------------------------------------------- changement de classe : tout ou rien
g = call("/api/prof/groupes/creer", {"nom": "6e A"}, tp)["groupe"]
call("/api/prof/eleves/ajouter", {"pseudos": ["Léa"], "groupe": g["id"]}, tp)
r = call("/api/prof/eleves/groupe", {"groupe": g["id"], "ids": [noe["id"], lea["id"]]}, tp)
OK(r.get("HTTP") == 400 and not E().eleves["eleves"][noe["id"]].get("groupe"),
   "collision de pseudo : personne n'est déplacé (avant : Noé déplacé, puis erreur)")

# ---------------------------------------------------------------- fichiers abîmés (coupure de courant)
E().sauver_eleves()
E().sauver_eleves()
OK(os.path.exists(D + "/eleves.json.prec"), "la version précédente de eleves.json est gardée")
open(D + "/eleves.json", "w").write('{"eleves": {"abc')       # fichier tronqué
E2 = S.Etat()
OK(lea["id"] in E2.eleves["eleves"], "eleves.json abîmé : les élèves sont relus depuis la version précédente")
OK(any(f.startswith("eleves.json.corrompu-") for f in os.listdir(D)), "le fichier abîmé est mis de côté, pas effacé")

# ---------------------------------------------------------------- requêtes malformées
os.makedirs(tmp + "/g/web2", exist_ok=True)
open(tmp + "/g/web2/secret.txt", "w").write("secret")
cx = http.client.HTTPConnection("127.0.0.1", PORT)
cx.request("GET", "/../web2/secret.txt")
rep = cx.getresponse()
OK(rep.status == 404 and b"secret" not in rep.read(), "un dossier voisin de web/ n'est pas servi")
cx = http.client.HTTPConnection("127.0.0.1", PORT)
cx.putrequest("POST", "/api/connexion")
cx.putheader("Content-Length", "-5")
cx.endheaders()
OK(cx.getresponse().status == 400, "longueur de requête négative : refusée")

print("\n" + ("TOUT OK" if not nok else "%d ÉCHEC(S)" % nok))
srv.shutdown()
sys.exit(1 if nok else 0)
