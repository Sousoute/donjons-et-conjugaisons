"""2.18 : niveaux 1 → 100 (courbe croissante, XP à l'échelle du niveau des monstres), récompenses de classe
tous les 10 niveaux, classe définitive, familiers réservés aux récompenses (anciens remboursés)."""
import sys, os, json, threading, urllib.request, urllib.error, shutil, tempfile
src = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
tmp = tempfile.mkdtemp(); shutil.copytree(src, tmp + "/g", ignore=shutil.ignore_patterns("node_modules", "dist", "distribution", ".git", "tests", "*.zip", "eleves.json", "config.json", "journal.jsonl", "application"))
sys.path.insert(0, tmp + "/g"); os.chdir(tmp + "/g")
import serveur as S
from grimoire import progression as PR, catalogue as CA, etat as ET
from grimoire.outils import ecrire_json
from grimoire.config import F_ELEVES, F_CONFIG

OK = lambda c, m: print(("OK  " if c else "ÉCHEC ") + m)

# ---------------------------------------------------------------- courbe et formule
OK(PR.xp_total(1) == 0 and PR.niveau_xp(0) == 1, "niveau 1 à 0 XP")
OK(all(PR.xp_total(n + 1) - PR.xp_total(n) > PR.xp_total(n) - PR.xp_total(n - 1) for n in range(2, 100)), "courbe croissante : chaque niveau coûte plus que le précédent")
OK(PR.niveau_xp(10 ** 9) == 100 and PR.niveau_xp(PR.XP_MAX - 1) == 99 and PR.niveau_xp(PR.XP_MAX) == 100, "plafond au niveau 100 (%d XP)" % PR.XP_MAX)
OK(all(PR.niveau_xp(PR.xp_total(n)) == n and PR.niveau_xp(PR.xp_total(n) - 1) == n - 1 for n in range(2, 101)), "seuils exacts")
g_fort, g_egal, g_faible = PR.gain(40, 30, 20), PR.gain(40, 30, 30), PR.gain(40, 30, 50)
OK(g_fort > g_egal > g_faible > 0, "monstre plus fort que soi : plus d'XP ; plus faible : moins (%d > %d > %d)" % (g_fort, g_egal, g_faible))
OK(PR.gain(120, 30, 30) > PR.gain(40, 30, 30), "un boss rapporte plus qu'un donjon de même niveau")
OK(PR.gain_reponse(40, 30, 30, True) < PR.gain_reponse(40, 30, 30, False), "question déjà acquise : moins d'XP")

# ---------------------------------------------------------------- serveur
S.partage.ETAT = S.Etat()
E = S.partage.ETAT
E.config["punition"]["delai_min_reponse_s"] = 0
E.config["punition"]["delai_apres_defaite_min"] = 0
srv = S.ThreadingHTTPServer(("127.0.0.1", 8796), S.Gestionnaire)
threading.Thread(target=srv.serve_forever, daemon=True).start()
def call(p, d=None, j=None):
    req = urllib.request.Request("http://127.0.0.1:8796" + p, data=None if d is None else json.dumps(d).encode(), headers={"Content-Type": "application/json", "X-Jeton": j or ""})
    try: return json.loads(urllib.request.urlopen(req).read())
    except urllib.error.HTTPError as e: return {"HTTP": e.code, **json.loads(e.read())}
def bonne(c):
    cb = E.combats[c["cid"]]; q = E.q_par_id(cb["file"][cb["idx"]])
    return q["cibles"] if q["type"] == "trouver" else (q["reponses"][0] if q["type"] == "saisie" else q["reponse"])
def jouer(zone, j, erreurs=0):
    c = call("/api/combat/debut", {"zone": zone}, j)
    if "erreur" in c: return c
    while True:
        rep = "zzz" if erreurs > 0 else bonne(c)
        erreurs -= 1
        r = call("/api/combat/repondre", {"cid": c["cid"], "reponse": rep, "certitude": "sur"}, j)
        if r.get("fini"): return r["resultat"]

tp = call("/api/prof/connexion", {"mot_de_passe": "grimoire"})["jeton"]
call("/api/prof/eleves/ajouter", {"pseudos": ["Léa", "Tom"]}, tp)
el = {e["pseudo"]: e for e in E.eleves["eleves"].values()}
J = {n: call("/api/connexion", {"id": e["id"], "pin": e["pin"]})["jeton"] for n, e in el.items()}
av = dict(S.AVATAR_DEFAUT)
OK("HTTP" not in call("/api/profil", {"classe": "mage", "nom": "Léa", "avatar": av}, J["Léa"]), "création du héros : classe mage")
OK("HTTP" not in call("/api/profil", {"classe": "mage", "nom": "Léa la sage", "avatar": av}, J["Léa"]), "même classe : le vestiaire reste modifiable")
r = call("/api/profil", {"classe": "guerrier", "nom": "Léa", "avatar": av}, J["Léa"])
OK(r.get("HTTP") == 400 and "définitive" in r["erreur"] and el["Léa"]["heros"]["classe"] == "mage", "changer de classe : refusé (définitif)")
call("/api/profil", {"classe": "voleur", "nom": "Tom", "avatar": av}, J["Tom"])

# état public
et = call("/api/etat", None, J["Léa"])
ni = et["eleve"]["niveau_info"]
OK(ni["niveau"] == 1 and ni["debut"] == 0 and ni["suivant"] == PR.xp_total(2) and ni["max"] == 100, "niveau_info envoyé (niveau, début, suivant, max)")
zn = {z["id"]: z["niveau"] for z in et["zones"]}
OK(zn["foret"] < zn["labyrinthe"] < zn["citadelle"] < zn["p02-boss"] and zn["citadelle"] <= 100, "niveaux des monstres croissants (forêt %d, labyrinthe %d, boss %d, boss carte 2 %d)" % (zn["foret"], zn["labyrinthe"], zn["citadelle"], zn["p02-boss"]))
OK(max(zn.values()) <= 100, "aucun monstre au-delà du niveau 100 (max %d)" % max(zn.values()))
fam = [f["id"] for f in et["catalogue"]["familier"]]
OK(fam == ["aucun", "chouette", "chouette_arcane", "grand_duc", "chouette_celeste"], "Léa (mage) ne voit que la lignée de familiers du mage : %s" % fam)
OK(all(not it.get("cond", {}).get("classe") or it["cond"]["classe"] == "mage" for v in et["catalogue"].values() for it in v), "aucune récompense d'une autre classe visible")
OK(not any(f["dispo"] for f in et["catalogue"]["familier"] if f["id"] != "aucun"), "niveau 1 : aucun familier")
OK(all(len(v) == 10 and [x["niveau"] for x in v] == list(range(10, 101, 10)) for v in et["recompenses_classe"].values()), "10 récompenses par classe, tous les 10 niveaux")
OK(sum(1 for x in et["recompenses_classe"]["voleur"] if x["cat"] == "familier") == 4, "4 stades de familier par classe")
OK(not any(it.get("cond", {}).get("classe") or (cat == "familier" and it["id"] != "aucun") for cat, it in CA.pool_coffres()), "ni familiers ni récompenses de classe dans les coffres")
r = call("/api/acheter", {"item": "familier:chouette"}, J["Léa"])
OK(r.get("HTTP") == 400, "familier : pas en vente")
r = call("/api/profil", {"classe": "mage", "nom": "Léa", "avatar": dict(av, familier="chouette")}, J["Léa"])
OK(r.get("HTTP") == 400, "familier pas encore gagné : refusé")

# combat : XP à l'échelle
r = jouer("foret", J["Léa"])
OK(r["victoire"] and r["niveau_monstre"] == zn["foret"] and r["xp"] > r["xp_avant"] and r["xp_victoire"] == PR.gain(40, zn["foret"], 1), "victoire : XP selon le niveau du monstre (%d XP, niveau %d → %d)" % (r["xp"] - r["xp_avant"], r["niveau_avant"], r["niveau"]))
x1 = r["xp"] - r["xp_avant"]
r = jouer("foret", J["Léa"])
OK(r["xp"] - r["xp_avant"] < x1, "rejouer un donjon déjà vaincu rapporte moins (%d < %d)" % (r["xp"] - r["xp_avant"], x1))
# défaite : jamais de niveau perdu
e = el["Léa"]; e["xp"] = PR.xp_total(12) + 100
r = jouer("grotte", J["Léa"], erreurs=20)
OK(not r["victoire"] and r["niveau"] == 12 and PR.xp_total(12) <= r["xp"] < PR.xp_total(12) + 100, "défaite : on perd une part de l'XP du niveau, pas le niveau (%d → %d)" % (r["xp_avant"], r["xp"]))
# franchir le niveau 10 : récompense annoncée
e["xp"] = PR.xp_total(10) - 1
r = jouer("marais", J["Léa"])
OK(r["niveau_avant"] == 9 and r["niveau"] >= 10 and [x["id"] for x in r["recompenses_classe"]][:1] == ["chouette"], "niveau 10 atteint : la chouette est annoncée")
et = call("/api/etat", None, J["Léa"])
OK(next(f for f in et["catalogue"]["familier"] if f["id"] == "chouette")["dispo"], "chouette disponible au vestiaire")
OK("HTTP" not in call("/api/profil", {"classe": "mage", "nom": "Léa", "avatar": dict(av, familier="chouette")}, J["Léa"]), "Léa équipe sa chouette")
el["Tom"]["xp"] = PR.xp_total(15)
r = call("/api/profil", {"classe": "voleur", "nom": "Tom", "avatar": dict(av, familier="chouette")}, J["Tom"])
OK(r.get("HTTP") == 400, "Tom (voleur, niveau 15) ne peut pas porter la chouette du mage")
OK("HTTP" not in call("/api/profil", {"classe": "voleur", "nom": "Tom", "avatar": dict(av, familier="chaton_ombre")}, J["Tom"]), "Tom équipe son chaton d'ombre")
# plafond
e["xp"] = PR.XP_MAX - 5
r = jouer("tour", J["Léa"])
OK(r["xp"] == PR.XP_MAX and r["niveau"] == 100 and "chouette_celeste" in [x["id"] for x in r["recompenses_classe"]], "niveau 100 : XP plafonnée, forme légendaire annoncée")

# enseignant : changement de classe
r = call("/api/prof/eleves/classe_heros", {"id": el["Léa"]["id"], "classe": "druide"}, tp)
OK(r.get("ok") and el["Léa"]["heros"]["classe"] == "druide" and el["Léa"]["heros"]["avatar"]["familier"] == "aucun", "l'enseignant change la classe : la chouette est retirée de l'avatar")
OK(call("/api/prof/eleves/classe_heros", {"id": el["Léa"]["id"], "classe": "barde"}, tp).get("HTTP") == 400, "classe inconnue refusée")
OK(call("/api/prof/eleves/classe_heros", {"id": el["Léa"]["id"], "classe": "mage"}, J["Léa"]).get("HTTP") in (401, 403), "réservé à l'enseignant")
# raid : bonus d'XP par défaut
OK(E.config["raid"]["bonus_xp"] == 500, "bonus d'XP du raid à l'échelle (500)")
# professeur : peut changer de classe
jp = call("/api/prof/jouer", {"mot_de_passe": "grimoire"})["jeton"]
call("/api/profil", {"classe": "mage", "nom": "Prof", "avatar": av}, jp)
OK("HTTP" not in call("/api/profil", {"classe": "guerrier", "nom": "Prof", "avatar": dict(av, familier="fenrir")}, jp), "profil professeur : change de classe, tout débloqué")
srv.shutdown()

# ---------------------------------------------------------------- migration d'une installation 2.17
ancien = {"eleves": {"a1": {"id": "a1", "pseudo": "Ancien", "pin": "1111", "xp": 2500, "or": 10, "potions": 0,
                            "achats": ["familier:renard", "familier:phenix", "chapeau:beret"],
                            "heros": {"nom": "A", "classe": "guerrier", "avatar": dict(av, familier="phenix")},
                            "zones": {}, "leitner": {}, "notions": {}}}}
ecrire_json(F_ELEVES, ancien)
cfg = json.load(open(F_CONFIG)); cfg["recompenses"] = {"xp_donjon": 30, "or_donjon": 20, "xp_gardien": 50, "or_gardien": 30, "xp_boss": 150, "or_boss": 100, "xp_bonne_reponse": 5, "pct_rejouer": 33}
cfg["raid"]["bonus_xp"] = 50
ecrire_json(F_CONFIG, cfg)
E2 = ET.Etat()
a = E2.eleves["eleves"]["a1"]
OK(a["or"] == 10 + 120 + 150 and a["achats"] == ["chapeau:beret"] and a["heros"]["avatar"]["familier"] == "aucun", "anciens familiers retirés, or remboursé (%d)" % a["or"])
E3 = ET.Etat()
OK(E3.eleves["eleves"]["a1"]["or"] == a["or"], "remboursement une seule fois")
OK("xp_donjon" not in E2.config["recompenses"] and E2.config["recompenses"]["base_donjon"] == 40 and E2.config["raid"]["bonus_xp"] == 500, "réglages migrés (XP de base, bonus de raid)")
OK(a["xp"] == 2500, "XP conservée (niveau recalculé : %d)" % PR.niveau_xp(a["xp"]))
