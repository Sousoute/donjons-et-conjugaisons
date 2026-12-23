"""2.25 : migration des identifiants de questions, sauvegarde du jour, copie sur clé USB, restauration."""
import sys, os, json, threading, time, urllib.request, urllib.error, tempfile, zipfile, glob
from datetime import datetime, timedelta
src = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = tempfile.mkdtemp(); cle = tempfile.mkdtemp(prefix="CLE_USB_")
os.environ.update(GRIMOIRE_DONNEES=D, GRIMOIRE_CONTENU_DEFAUT=src + "/donnees/contenu.json", GRIMOIRE_CLES="")
sys.path.insert(0, src)
import serveur as S
from grimoire import sauvegardes as V
n_echec = 0
def OK(c, m):
    global n_echec; n_echec += not c; print(("OK  " if c else "ÉCHEC ") + m)

# ---- une installation 2.24 : contenu version 5, un élève, son journal
texte = "qcm | Un ? | oui | non | Court.\nqcm | Deux ? | oui | non | Bref.\nsaisie | Trois : | a | "
contenu = {"version": 5, "zones": [{"id": "lieu-prof", "nom": "Lieu", "type": "donjon", "carte": "p01", "pv": 100, "notion": "test", "prerequis": [], "monstre": {"type": "slime", "nom": "M", "couleur": "#fff"}, "texte": texte}]}
from grimoire.grammaire import ancien_identifiant, identifiant
L = texte.splitlines(); vieux = [ancien_identifiant(l, "lieu-prof") for l in L]; neufs = [identifiant(l, "lieu-prof") for l in L]
jour = lambda n, m=0: (datetime.now() - timedelta(days=n) + timedelta(minutes=m)).isoformat(timespec="seconds")
fiche = dict(json.loads(json.dumps(S.ELEVE_VIDE)), id="ab12", pseudo="Tom", pin="1111")
fiche["leitner"] = {vieux[0]: {"b": 5, "due": time.time() + 9e5}, vieux[1]: {"b": 1, "due": 0}, vieux[2]: {"b": 3, "due": 5}}
json.dump(contenu, open(D + "/contenu.json", "w")); json.dump({"eleves": {"ab12": fiche}}, open(D + "/eleves.json", "w"))
with open(D + "/journal.jsonl", "w") as f:
    for m in range(4): f.write(json.dumps({"t": jour(3, m), "e": "ab12", "z": "lieu-prof", "q": vieux[0], "ok": True, "c": "sur", "r": "oui"}) + "\n")
    f.write(json.dumps({"t": jour(2), "e": "ab12", "z": "lieu-prof", "q": vieux[1], "ok": False, "c": "sur", "r": "non"}) + "\n")
os.makedirs(D + "/medias"); open(D + "/medias/img-lieu-prof.png", "wb").write(b"\x89PNG" + b"x" * 5000); open(D + "/medias/../intrus.txt", "w").write("non")
S.partage.ETAT = S.Etat(); E = lambda: S.partage.ETAT
lt = E().eleves["eleves"]["ab12"]["leitner"]
OK(set(lt) == set(neufs), "les révisions suivent les questions renommées")
OK(lt[neufs[0]]["b"] == 2, "4 réussites le même jour ne valaient pas « acquise » : boîte recalculée à 2")
OK(lt[neufs[1]]["b"] == 1 and lt[neufs[2]] == {"b": 3, "due": 5}, "erreur gardée ; question absente du journal inchangée")
OK({j["q"] for j in S.lire_journal()} == set(neufs[:2]) and len(S.lire_journal()) == 5, "journal renommé, aucune réponse perdue")
OK(E().contenu["version"] == S.VERSION_CONTENU and E().zone("lieu-prof")["texte"] == texte, "lieu de l'enseignant intact")
f = sorted(os.listdir(V.SAUVEGARDES)); OK(len(f) == 2 and any("avant-mise-a-jour" in x for x in f), "sauvegarde du jour et avant mise à jour : %s" % f)
with zipfile.ZipFile(glob.glob(V.SAUVEGARDES + "/*avant-mise*")[0]) as z: OK(vieux[0] in z.read("eleves.json").decode() and json.loads(z.comment)["eleves"] == 1, "elle contient l'état d'avant la migration")
S.partage.ETAT = S.Etat(); OK(E().eleves["eleves"]["ab12"]["leitner"] == lt, "second démarrage : rien ne bouge")

srv = S.ThreadingHTTPServer(("127.0.0.1", 0), S.Gestionnaire); threading.Thread(target=srv.serve_forever, daemon=True).start()
def call(p, d=None, j=None):
    req = urllib.request.Request("http://127.0.0.1:%d%s" % (srv.server_address[1], p), data=None if d is None else json.dumps(d).encode(), headers={"Content-Type": "application/json", "X-Jeton": j or ""})
    try: return json.loads(urllib.request.urlopen(req).read())
    except urllib.error.HTTPError as e: return {"HTTP": e.code, **json.loads(e.read())}
OK(call("/api/prof/sauvegardes", {}).get("HTTP") == 401, "réservé à l'enseignant")
tp = call("/api/prof/connexion", {"mot_de_passe": "grimoire"})["jeton"]
time.sleep(0.02); os.utime(V.SAUVEGARDES + "/" + f[0], (1, 1)); OK(V.quotidienne() and not V.quotidienne(), "la sauvegarde du jour est refaite si les données ont changé, sinon non")

# ---- clé USB
e = call("/api/prof/sauvegardes", {}, tp); OK(e["cles"] == [] and e["alerte"] and e["jours"] is None, "aucune clé branchée, aucune copie : alerte")
OK("erreur" in call("/api/prof/sauvegardes/cle", {"chemin": "/tmp"}, tp), "copie refusée hors d'une clé reconnue")
os.environ["GRIMOIRE_CLES"] = cle
e = call("/api/prof/sauvegardes", {}, tp); OK(len(e["cles"]) == 1 and not e["cles"][0]["connue"], "clé détectée")
call("/api/prof/sauvegardes/cle", {"chemin": cle}, tp)
for _ in range(100):
    e = call("/api/prof/sauvegardes", {}, tp)
    if not e["copie"]["en_cours"]: break
    time.sleep(0.05)
OK(not e["copie"]["erreur"] and e["jours"] == 0 and not e["alerte"] and e["cles"][0]["connue"], "copie faite, alerte levée (%s)" % e["copie"]["erreur"])
zf = glob.glob(cle + "/*/complete_*.zip")
with zipfile.ZipFile(zf[0]) as z: n = z.namelist()
OK("medias/img-lieu-prof.png" in n and "eleves.json" in n and not any("sauvegarde" in x or "intrus" in x or ".prec" in x for x in n), "copie complète, images comprises, rien de superflu")

# ---- restauration
call("/api/prof/config", {"mot_de_passe": "nouveau-mdp"}, tp)
call("/api/prof/eleves/supprimer", {"id": "ab12"}, tp); os.remove(D + "/medias/img-lieu-prof.png")
OK(not E().eleves["eleves"] and any("avant-suppression" in x for x in os.listdir(V.SAUVEGARDES)), "élève supprimé : une sauvegarde a été faite juste avant")
r = call("/api/prof/sauvegardes/restaurer", {"nom": os.path.basename(zf[0]), "source": cle}, tp)
OK(r.get("ok") and r["eleves"] == 1 and E().eleves["eleves"]["ab12"]["leitner"] == lt and os.path.exists(D + "/medias/img-lieu-prof.png"), "restauration depuis la clé : élève et image revenus")
OK(call("/api/prof/etat", None, tp).get("version") and call("/api/prof/connexion", {"mot_de_passe": "nouveau-mdp"}).get("jeton"), "l'enseignant reste connecté et garde son mot de passe actuel")
OK("erreur" in call("/api/prof/sauvegardes/restaurer", {"nom": "../eleves.json"}, tp), "nom inconnu refusé")
open(V.SAUVEGARDES + "/sauvegarde_2020-01-01.zip", "wb").write(b"pas un zip")
r = call("/api/prof/sauvegardes/restaurer", {"nom": "sauvegarde_2020-01-01.zip"}, tp)
OK("abîmée" in r.get("erreur", "") and len(E().eleves["eleves"]) == 1, "fichier abîmé : refusé, rien n'est modifié")
for i in range(40): open(V.SAUVEGARDES + "/sauvegarde_2021-01-%02d.zip" % i, "wb").write(b"")
os.utime(V.F_ELEVES); time.sleep(0.02); os.utime(V.F_ELEVES); V.quotidienne()
OK(len(glob.glob(V.SAUVEGARDES + "/sauvegarde_????-??-??.zip")) == 30, "30 jours gardés")
print("%d ÉCHEC(S)" % n_echec if n_echec else "tout passe"); sys.exit(bool(n_echec))
