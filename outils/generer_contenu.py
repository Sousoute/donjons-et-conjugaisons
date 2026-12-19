#!/usr/bin/env python3
"""Fabrique donnees/contenu.json : zones du point 1 (base existante) + un fichier par point
dans outils/points/pNN.txt.

Format d'un fichier de point :
    @donjon identifiant | Nom | notion | description | monstre | nom du monstre | #couleur
    qcm | … (lignes de questions, format habituel)
    @boss identifiant | Nom | notion | description | monstre | nom du monstre | #couleur
Le boss exige d'avoir vaincu tous les donjons du fichier.
"""
import json, os, re, sys

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(ICI)
sys.path.insert(0, RACINE)
import serveur  # noqa: E402  (pour valider les questions avec le vrai analyseur)

BASE = os.path.join(ICI, "base_point1_fable.json")
NOMS = {c["id"]: c for c in serveur.CARTES}


MONSTRES = ["slime", "chauvesouris", "golem", "spectre", "araignee", "loup", "dragon", "livre"]

def lire_point(chemin, carte):
    zones, cur = [], None
    for n, ligne in enumerate(open(chemin, encoding="utf-8"), 1):
        ligne = ligne.rstrip("\n")
        if ligne.startswith("@"):
            tete, reste = ligne[1:].split(" ", 1)
            ch = [c.strip() for c in reste.split("|")]
            if len(ch) != 7:
                sys.exit("%s:%d : en-tête de zone incomplet" % (chemin, n))
            zid, nom, notion, desc, mtype, mnom, mcoul = ch
            if mtype not in MONSTRES:
                sys.exit("%s:%d : monstre inconnu « %s » (possibles : %s)" % (chemin, n, mtype, ", ".join(MONSTRES)))
            boss = tete == "boss"
            cur = {"id": zid, "nom": nom, "type": "boss_lecon" if boss else "donjon", "carte": carte,
                   "region": NOMS[carte]["nom"], "pv": 200 if boss else 100, "tentatives": 2, "notion": notion,
                   "description": desc, "prerequis": [z["id"] for z in zones] if boss else [], "choix_classes": [],
                   "monstre": {"type": mtype, "nom": mnom, "couleur": mcoul}, "lignes": []}
            zones.append(cur)
        elif ligne.strip():
            cur["lignes"].append(ligne.strip())
    for z in zones:
        z["texte"] = "\n".join(z.pop("lignes"))
    return zones


def main():
    base = json.load(open(BASE, encoding="utf-8"))
    # 2.9 : la fable (Le Loup et l'Agneau) a quitté le jeu ; le village est une zone d'entraînement
    zones = [z for z in base["zones"] if z["id"] not in serveur.ZONES_RETIREES]
    for z in zones:
        z["carte"] = "p01" if z["id"] in ("foret", "grotte", "marais", "tour", "labyrinthe", "citadelle") else "village"
        if z["carte"] == "p01":
            z["region"] = NOMS["p01"]["nom"]
    bilan = []
    for f in sorted(os.listdir(os.path.join(ICI, "points"))):
        m = re.fullmatch(r"(p\d\d)\.txt", f)
        if not m:
            continue
        zs = lire_point(os.path.join(ICI, "points", f), m.group(1))
        zones.extend(zs)
        for z in zs:
            qs, errs = serveur.parser_zone(z)
            for e in errs:
                print("⚠ %s / %s ligne %d : %s\n    %s" % (f, z["id"], e["ligne"], e["erreur"], e["texte"]))
            bilan.append((z["id"], len(qs), len(errs)))
    ids = [z["id"] for z in zones]
    doublons = {i for i in ids if ids.count(i) > 1}
    if doublons:
        sys.exit("identifiants en double : %s" % doublons)
    # empreintes des versions précédentes : une zone non modifiée par l'enseignant sera mise à jour
    f_emp = os.path.join(ICI, "empreintes_anciennes.json")
    anciennes = json.load(open(f_emp, encoding="utf-8")) if os.path.exists(f_emp) else {}
    for z in zones:
        emp = [e for e in anciennes.get(z["id"], []) if e != serveur.empreinte_texte(z.get("texte"))]
        if emp:
            z["empreintes"] = emp
    sortie = os.path.join(RACINE, "donnees", "contenu.json")
    json.dump({"version": serveur.VERSION_CONTENU, "zones": zones}, open(sortie, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    for zid, n, e in bilan:
        print("%-22s %3d questions%s" % (zid, n, ("  ⚠ %d erreur(s)" % e) if e else ""))
    print(len(zones), "zones écrites dans", sortie)


if __name__ == "__main__":
    main()
