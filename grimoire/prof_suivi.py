"""Espace enseignant : tableau de suivi, erreurs fréquentes, export tableur."""
import csv
import io

from . import partage
from . import maj_postes
from .config import VERSION_JEU
from .catalogue import CLASSES_HEROS
from .progression import niveau_zone
from .eleves import verrou_progression, cartes_publiques, eleves_du_groupe, niveau, notion_maitrisee
from .cartes import cartes_def
from .etat import lire_journal
from .grammaire import CLASSES, solution

def etat_prof():
    eleves = []
    for e in sorted(partage.ETAT.eleves["eleves"].values(), key=lambda x: x["pseudo"].lower()):
        st = e["stats"]
        eleves.append({
            "id": e["id"], "pseudo": e["pseudo"], "pin": e["pin"],
            "groupe": e.get("groupe") if partage.ETAT.groupe(e.get("groupe")) else "",
            "heros": e["heros"], "niveau": niveau(e), "xp": e["xp"], "or": e["or"],
            "serie_defaites": e["serie_defaites"],
            "maitrise": {n: notion_maitrisee(e["notions"].get(n, [])) for n in CLASSES},
            "taux_notions": {n: (round(100 * sum(r for _, r in e["notions"][n][-10:]) /
                                       len(e["notions"][n][-10:])) if e["notions"].get(n) else None)
                             for n in CLASSES},
            "zones": {zid: {k: v for k, v in s.items() if k != "derniere_defaite"}
                      for zid, s in e["zones"].items()},
            "bonus_tentatives": e["bonus_tentatives"],
            "cartes_debloquees": e.get("cartes_debloquees", []),
            # première carte ouverte par l'enseignant mais fermée à cet élève par la progression linéaire
            "carte_bloquee": next(({"id": c["id"], "point": c["point"], "verrou": v} for c in cartes_def()
                                   if partage.ETAT.carte_ouverte(c["id"], e) and (v := verrou_progression(e, c["id"]))), None),
            "stats": st,
            "taux": round(100 * st["ok"] / st["rep"]) if st["rep"] else None,
            "fausses_certitudes": round(100 * st["sur_faux"] / st["sur"]) if st["sur"] else None,
        })
    zones = []
    for z in partage.ETAT.contenu["zones"]:
        zz = dict(z)
        zz["nb_questions"] = len(partage.ETAT.questions.get(z["id"], []))
        zz["erreurs"] = partage.ETAT.erreurs_contenu.get(z["id"], [])
        zz["niveau_auto"] = niveau_zone(dict(z, niveau=None))
        zones.append(zz)
    return {"eleves": eleves, "zones": zones, "config": {k: v for k, v in partage.ETAT.config.items()
                                                         if k != "mot_de_passe_prof"},
            "classes": CLASSES, "classes_heros": {k: v["nom"] for k, v in CLASSES_HEROS.items()},
            "cartes": cartes_publiques(prof=True), "version": VERSION_JEU,
            "postes": maj_postes.postes(), "app": maj_postes.info(),
            "village": partage.ETAT.village,
            "profil_prof": (lambda e: {"heros": (e.get("heros") or {}).get("nom"), "niveau": niveau(e), "or": e["or"]}
                            if e else None)(partage.ETAT.eleves.get("prof")),
            "groupes": [dict(g, n=len(eleves_du_groupe(g["id"]))) for g in partage.ETAT.config.get("groupes", [])],
            "sans_groupe": len(eleves_du_groupe(""))}

def erreurs_frequentes(groupe=None):
    par_q, par_notion = {}, {}
    ids = None if groupe in (None, "*") else {e["id"] for e in eleves_du_groupe(groupe)}
    for j in lire_journal():
        if ids is not None and j.get("e") not in ids:
            continue
        qj = partage.ETAT.q_par_id(j["q"])
        if qj:
            pn = par_notion.setdefault(qj.get("notion") or "—", {"n": 0, "faux": 0})
            pn["n"] += 1
            pn["faux"] += not j["ok"]
        s = par_q.setdefault(j["q"], {"n": 0, "faux": 0, "sur_faux": 0, "reponses": {}})
        s["n"] += 1
        if not j["ok"]:
            s["faux"] += 1
            s["sur_faux"] += j.get("c") == "sur"
            r = str(j.get("r"))
            s["reponses"][r] = s["reponses"].get(r, 0) + 1
    res = []
    for qid, s in par_q.items():
        q = partage.ETAT.q_par_id(qid)
        if not q or s["n"] < 2:
            continue
        z = partage.ETAT.zone(qid.split(":")[0])
        intitule = q.get("enonce") or ((q.get("consigne", "") + " ") if q["type"] == "trouver" else "")
        if q["type"] in ("classe", "trouver"):
            intitule += " ".join(("[" + j["t"] + "]") if (q["type"] == "classe" and i in q["cibles"])
                                 else j["t"] for i, j in enumerate(q["jetons"]))
        frequente = max(s["reponses"].items(), key=lambda kv: kv[1])[0] if s["reponses"] else ""
        res.append({"qid": qid, "zone": z["nom"] if z else "", "question": intitule,
                    "solution": solution(q), "notion": q.get("notion", ""), "n": s["n"],
                    "faux": s["faux"], "taux_erreur": round(100 * s["faux"] / s["n"]),
                    "sur_faux": s["sur_faux"], "erreur_frequente": frequente})
    res.sort(key=lambda r: (-r["taux_erreur"], -r["n"]))
    return {"questions": res[:80], "notions": par_notion}

def export_csv(groupe=None):
    sortie = io.StringIO()
    w = csv.writer(sortie, delimiter=";")
    zones = partage.ETAT.contenu["zones"]
    noms = {g["id"]: g["nom"] for g in partage.ETAT.config.get("groupes", [])}
    garder = {e["id"] for e in eleves_du_groupe(groupe)}
    entete = ["Pseudo", "Classe", "Héros", "Classe du héros", "Niveau", "Réponses", "% réussite", "% fausses certitudes",
              "Défaites d'affilée"] + ["Maîtrise " + n for n in CLASSES]
    for z in zones:
        if z["type"] in ("boss", "boss_lecon"):
            entete += [z["nom"] + " : meilleur score %", z["nom"] + " : vaincu", z["nom"] + " : tentatives"]
        else:
            entete += [z["nom"] + " : victoires", z["nom"] + " : défaites"]
    w.writerow(entete)
    for e in etat_prof()["eleves"]:
        if e["id"] not in garder:
            continue
        ligne = [e["pseudo"], noms.get(e["groupe"], ""), (e["heros"] or {}).get("nom", ""), (e["heros"] or {}).get("classe", ""),
                 e["niveau"], e["stats"]["rep"], e["taux"] if e["taux"] is not None else "",
                 e["fausses_certitudes"] if e["fausses_certitudes"] is not None else "",
                 e["serie_defaites"]] + ["oui" if e["maitrise"][n] else "non" for n in CLASSES]
        for z in zones:
            s = e["zones"].get(z["id"], {})
            if z["type"] in ("boss", "boss_lecon"):
                ligne += [s.get("meilleur", ""), "oui" if s.get("victoires") else "non", s.get("tentatives", 0)]
            else:
                ligne += [s.get("victoires", 0), s.get("defaites", 0)]
        w.writerow(ligne)
    return "﻿" + sortie.getvalue()
