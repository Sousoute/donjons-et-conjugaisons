import sys, os, json, threading, urllib.request, urllib.error, shutil, tempfile
src = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FIX = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fixtures")
tmp = tempfile.mkdtemp(); shutil.copytree(src, tmp + "/g", ignore=shutil.ignore_patterns("node_modules","dist","distribution",".git","tests","*.zip","eleves.json","config.json","journal.jsonl","application","distribution","*.zip","medias","sons"))
sys.path.insert(0, tmp + "/g"); os.chdir(tmp + "/g")
import serveur as S
S.partage.ETAT = S.Etat(); S.partage.ETAT.config["punition"]["delai_min_reponse_s"] = 0
srv = S.ThreadingHTTPServer(("127.0.0.1", 8799), S.Gestionnaire)
threading.Thread(target=srv.serve_forever, daemon=True).start()
def call(p, d=None, j=None, brut=False):
    req = urllib.request.Request("http://127.0.0.1:8799" + p, data=None if d is None else json.dumps(d).encode(), headers={"Content-Type":"application/json","X-Jeton": j or ""})
    try:
        r = urllib.request.urlopen(req); b = r.read(); return (b, r.headers) if brut else json.loads(b)
    except urllib.error.HTTPError as e: return {"HTTP": e.code, **json.loads(e.read() or b"{}")}
tp = call("/api/prof/connexion", {"mot_de_passe":"grimoire"})["jeton"]
# élèves d'avant (sans classe) : la mise à jour ne doit rien casser
call("/api/prof/eleves/ajouter", {"pseudos":["Ancien"]}, tp)
A = call("/api/prof/groupes/creer", {"nom":"6e A"}, tp)["groupe"]["id"]
B = call("/api/prof/groupes/creer", {"nom":"  6e   B "}, tp)["groupe"]["id"]
print("doublon :", call("/api/prof/groupes/creer", {"nom":"6E a"}, tp), "| vide :", call("/api/prof/groupes/creer", {"nom":"  "}, tp))
print("ajout A :", call("/api/prof/eleves/ajouter", {"pseudos":["Léa","Noah","léa"], "groupe": A}, tp))
print("ajout B :", call("/api/prof/eleves/ajouter", {"pseudos":["Léa","Inès"], "groupe": B}, tp))
print("classe inconnue :", call("/api/prof/eleves/ajouter", {"pseudos":["X"], "groupe": "gzzz"}, tp))
print("liste connexion :", [(e["pseudo"], e["classe"], e["rang"]) for e in call("/api/eleves")])
E = call("/api/prof/etat", None, tp)
par = {(e["pseudo"], e["groupe"]): e for e in E["eleves"]}
print("groupes :", [(g["nom"], g["n"], g["cartes_ouvertes"]) for g in E["groupes"]], "sans classe :", E["sans_groupe"])
noah, leaA, leaB, ines, ancien = par[("Noah", A)], par[("Léa", A)], par[("Léa", B)], par[("Inès", B)], par[("Ancien", "")]
print("déplacer Noah → B :", call("/api/prof/eleves/groupe", {"ids":[noah["id"]], "groupe": B}, tp))
print("déplacer Léa A → B (doublon) :", call("/api/prof/eleves/groupe", {"ids":[leaA["id"]], "groupe": B}, tp))
# cartes : p02 pour A seulement, puis p03 pour tout le monde
print("ouvrir p02 pour A :", call("/api/prof/cartes", {"ouvertes":["p01","p02"], "groupe": A}, tp)["ok"])
print("ouvrir p03 partout :", call("/api/prof/cartes", {"ouvertes":["p01","p03"], "groupe": "*"}, tp)["ok"])
print("ouvrir p04 pour A :", call("/api/prof/cartes", {"ouvertes":["p01","p03","p04"], "groupe": A}, tp)["ok"])
def ouvertes(e):
    j = call("/api/connexion", {"id": e["id"], "pin": e["pin"]})["jeton"]
    st = call("/api/etat", None, j)
    z = [z for z in st["zones"] if z["carte"] == "p04"][0]
    return [c["id"] for c in st["cartes"] if c["ouverte"]], z["statut"]["scellee"]
print("Léa (A) voit :", ouvertes(leaA)); print("Inès (B) voit :", ouvertes(ines)); print("Ancien (sans classe) voit :", ouvertes(ancien))
# erreurs et export filtrés
print("erreurs A :", list(call("/api/prof/erreurs?groupe=" + A, None, tp).keys()), "| sans classe :", "notions" in call("/api/prof/erreurs?groupe=", None, tp))
b, h = call("/api/prof/export.csv?jeton=" + tp + "&groupe=" + B, brut=True)
lignes = b.decode("utf-8-sig").splitlines()
print("CSV B :", lignes[0].split(";")[:5], [l.split(";")[:2] for l in lignes[1:]], "|", h["Content-Disposition"])
b, h = call("/api/prof/export.csv?jeton=" + tp, brut=True); print("CSV tous :", len(b.decode("utf-8-sig").splitlines()) - 1, "élèves")
# remise à zéro de la classe B seulement
S.partage.ETAT.eleves["eleves"][ines["id"]]["xp"] = 50; S.partage.ETAT.eleves["eleves"][leaA["id"]]["xp"] = 70
print("RAZ B :", call("/api/prof/eleves/remise_a_zero", {"id": "*", "groupe": B}, tp), "| xp Inès", S.partage.ETAT.eleves["eleves"][ines["id"]]["xp"], "groupe gardé", S.partage.ETAT.eleves["eleves"][ines["id"]].get("groupe") == B, "| xp Léa A", S.partage.ETAT.eleves["eleves"][leaA["id"]]["xp"])
print("renommer :", call("/api/prof/groupes/renommer", {"id": A, "nom": "6e B"}, tp), call("/api/prof/groupes/renommer", {"id": A, "nom": "6e Azur"}, tp))
print("supprimer A :", call("/api/prof/groupes/supprimer", {"id": A}, tp))
E = call("/api/prof/etat", None, tp)
print("après :", [(g["nom"], g["n"]) for g in E["groupes"]], "sans classe :", E["sans_groupe"], "| Léa ex-A voit :", ouvertes(leaA))
