import sys, os, json, threading, urllib.request, urllib.error, shutil, tempfile
src = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FIX = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fixtures")
tmp = tempfile.mkdtemp(); shutil.copytree(src, tmp + "/g", ignore=shutil.ignore_patterns("node_modules","dist","distribution",".git","tests","*.zip","eleves.json","config.json","journal.jsonl","dist","node_modules","distribution","*.zip"))
sys.path.insert(0, tmp + "/g"); os.chdir(tmp + "/g")
import serveur as S
S.partage.ETAT = S.Etat()   # délai de lecture laissé à 3 s : l'élève doit le subir, pas le professeur
srv = S.ThreadingHTTPServer(("127.0.0.1", 8797), S.Gestionnaire)
threading.Thread(target=srv.serve_forever, daemon=True).start()
def call(p, d=None, j=None):
    req = urllib.request.Request("http://127.0.0.1:8797" + p, data=None if d is None else json.dumps(d).encode(), headers={"Content-Type":"application/json","X-Jeton": j or ""})
    try:
        b = urllib.request.urlopen(req).read()
        try: return json.loads(b)
        except Exception: return b.decode()
    except urllib.error.HTTPError as e: return {"HTTP": e.code, **json.loads(e.read())}
OK = lambda c, m: print(("OK  " if c else "ÉCHEC ") + m)
tp = call("/api/prof/connexion", {"mot_de_passe":"grimoire"})["jeton"]
call("/api/prof/eleves/ajouter", {"pseudos":["Léa"]}, tp)
lea = list(S.partage.ETAT.eleves["eleves"].values())[0]
ja = call("/api/connexion", {"id":lea["id"],"pin":lea["pin"]})["jeton"]
OK(call("/api/prof/jouer", {"mot_de_passe":"faux"}).get("HTTP")==403, "mot de passe faux refusé")
OK(call("/api/prof/jouer", {}).get("HTTP")==401, "sans mot de passe ni session enseignant : refusé")
OK(call("/api/prof/jouer", {}, ja).get("HTTP")==401, "un élève connecté ne peut pas s'en servir")
r = call("/api/prof/jouer", {"mot_de_passe":"grimoire"}); jp = r["jeton"]
OK(r["etat"]["eleve"]["prof"] is True, "entrée par mot de passe (écran de connexion)")
OK("jeton" in call("/api/prof/jouer", {}, tp), "entrée depuis l'espace enseignant (session ouverte)")
OK(all(c["ouverte"] for c in r["etat"]["cartes"]), "professeur : les 16 cartes ouvertes")
el_et = call("/api/etat", None, ja); OK(not all(c["ouverte"] for c in el_et["cartes"]), "élève : cartes toujours scellées")
av = dict(S.AVATAR_DEFAUT)
call("/api/profil", {"classe":"guerrier","nom":"ProfZZ","avatar":av}, jp); call("/api/profil", {"classe":"guerrier","nom":"Aube","avatar":av}, ja)
boss = next(z for z in S.partage.ETAT.contenu["zones"] if z.get("carte")=="p05" and z["type"] in ("boss","boss_lecon"))
st = next(z for z in call("/api/etat", None, jp)["zones"] if z["id"]==boss["id"])["statut"]
OK(not st["verrouillee"], "boss d'une carte scellée, sans avoir fait les donjons : accessible au professeur")
OK(call("/api/combat/debut", {"zone":boss["id"]}, ja).get("HTTP")==400, "le même boss reste fermé à l'élève")
journal = lambda: sum(1 for _ in open(S.F_JOURNAL)) if os.path.exists(S.F_JOURNAL) else 0
raid0, j0 = S.partage.ETAT.config["raid"]["degats"], journal()
def bonne(c):
    q = S.partage.ETAT.q_par_id(S.partage.ETAT.combats[c["cid"]]["file"][S.partage.ETAT.combats[c["cid"]]["idx"]])
    return q["cibles"] if q["type"]=="trouver" else (q["reponses"][0] if q["type"]=="saisie" else q["reponse"])
for essai in range(4):   # 4 tentatives > 2 autorisées, défaite à chaque fois
    c = call("/api/combat/debut", {"zone":boss["id"]}, jp)
    if "erreur" in c: OK(False, "tentative %d refusée : %s" % (essai+1, c["erreur"])); break
    n = 0
    while True:
        rep = bonne(c) if n == 0 else "zzz"; n += 1
        r = call("/api/combat/repondre", {"cid":c["cid"],"reponse":rep,"certitude":"sur"}, jp)
        if r.get("HTTP"): OK(False, "réponse refusée : %s" % r); break
        if r.get("fini"): break
else:
    OK(True, "boss : 4 tentatives d'affilée (limite élève : 2), relance immédiate après défaite, réponses sans délai de lecture")
OK(S.partage.ETAT.config["raid"]["degats"] == raid0, "raid inchangé")
OK(journal() == j0, "rien dans le journal (erreurs fréquentes)")
c = call("/api/combat/debut", {"zone":"foret"}, ja)
OK(call("/api/combat/repondre", {"cid":c["cid"],"reponse":"nom","certitude":"sur"}, ja).get("HTTP")==429, "élève : délai de lecture toujours imposé")
E = call("/api/prof/etat", None, tp)
OK(len(E["eleves"])==1 and all(x["pseudo"]=="Léa" for x in call("/api/eleves")), "professeur absent de la liste de connexion et du suivi")
OK(E["profil_prof"]["heros"]=="ProfZZ", "Réglages : résumé du profil (%s)" % E["profil_prof"])
csv = call("/api/prof/export.csv?jeton="+tp); print(repr(csv[:20]), [l[:25] for l in csv.splitlines()]); OK("ProfZZ" not in csv and len(csv.splitlines())==2, "professeur absent du CSV")
call("/api/prof/eleves/remise_a_zero", {"id":"*","groupe":"*"}, tp)
OK(S.partage.ETAT.eleves["prof"]["zones"], "« remettre tous les élèves à zéro » ne touche pas au profil professeur")
call("/api/prof/profil_prof/remise_a_zero", {}, tp)
pp = S.partage.ETAT.eleves["prof"]; OK(not pp["zones"] and pp["heros"]["nom"]=="ProfZZ", "remise à zéro du profil professeur : progression effacée, héros gardé")
# ---- 2.7.1 : déconnexion côté serveur
t_ens = call("/api/prof/connexion", {"mot_de_passe":"grimoire"})["jeton"]
t_jeu = call("/api/prof/jouer", {}, t_ens)["jeton"]
r = call("/api/deconnexion", {"jeton_prof": t_ens}, t_jeu)
OK(r.get("ok") and r.get("prof"), "déconnexion du profil prof acceptée")
OK(call("/api/etat", None, t_jeu).get("HTTP")==401, "après retour au menu : jeton de jeu prof révoqué")
OK(call("/api/prof/eleves", None, t_ens).get("HTTP")==401 or call("/api/prof/etat", None, t_ens).get("HTTP")==401, "après retour au menu : session enseignant révoquée")
OK("jeton" in call("/api/prof/jouer", {"mot_de_passe":"grimoire"}), "on peut se reconnecter avec le mot de passe")
ja2 = call("/api/connexion", {"id":lea["id"],"pin":lea["pin"]})["jeton"]
call("/api/deconnexion", {}, ja2)
OK(call("/api/etat", None, ja2).get("HTTP")==401, "élève : jeton révoqué à la déconnexion")
OK(call("/api/etat", None, ja).get("HTTP")!=401, "l'autre session de l'élève n'est pas touchée")
OK(call("/api/prof/etat", None, tp).get("HTTP")!=401, "les autres sessions enseignant ne sont pas touchées")
# persistance après redémarrage
S.partage.ETAT = S.Etat(); OK(S.partage.ETAT.eleves.get("prof",{}).get("heros",{}).get("nom")=="ProfZZ", "profil conservé après redémarrage du serveur")
srv.shutdown()
