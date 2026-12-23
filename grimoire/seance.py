"""« Prochaine séance » : transforme le journal des réponses en décisions de cours.

Pour chaque notion, qui a besoin d'une reprise, sur quelle erreur, et qui peut aider. On ne juge que sur les réponses
récentes, et seulement s'il y en a assez : deux erreurs ne font pas une difficulté."""
from datetime import datetime, timedelta

from . import partage
from .cartes import carte_de, cartes_def
from .eleves import eleves_du_groupe, regle_boss, tentatives_max, zone_vaincue
from .etat import lire_journal
from .grammaire import intitule, solution

JOURS = 30              # fenêtre observée
DERNIERES = 12          # réponses les plus récentes prises en compte, par élève et par notion
MINIMUM = 4             # en dessous, on ne conclut rien
SEUIL_BESOIN = 60       # % de réussite sous lequel une reprise est utile
SEUIL_APPUI = 85        # % à partir duquel un élève peut expliquer aux autres


def _taux(reps):
    return round(100 * sum(bool(r["ok"]) for r in reps) / len(reps))


def preparer(d):
    gid = d.get("groupe")
    eleves = {e["id"]: e for e in eleves_du_groupe(gid)}
    limite = (datetime.now() - timedelta(days=JOURS)).isoformat(timespec="seconds")
    points = {c["id"]: c for c in cartes_def()}
    par = {}                                            # (carte, notion) → élève → réponses
    tout = {}
    for j in lire_journal():
        if j.get("e") not in eleves or str(j.get("t", "")) < limite:
            continue
        q = partage.ETAT.q_par_id(j["q"])
        z = q and partage.ETAT.zone(j["q"].split(":")[0])
        if not z:
            continue
        par.setdefault((carte_de(z), q.get("notion") or z["nom"]), {}).setdefault(j["e"], []).append(j)
        tout.setdefault(j["e"], []).append(j)

    notions = []
    for (carte, notion), par_eleve in par.items():
        besoin, appuis, fautes = [], [], {}
        for eid, reps in par_eleve.items():
            reps = sorted(reps, key=lambda j: j["t"])[-DERNIERES:]
            t = _taux(reps)
            # une série récente réussie efface les erreurs du début : la notion est en train de se fixer
            acquis = len(reps) >= 5 and all(r["ok"] for r in reps[-5:])
            if len(reps) >= MINIMUM and t < SEUIL_BESOIN and not acquis:
                besoin.append({"id": eid, "pseudo": eleves[eid]["pseudo"], "taux": t, "n": len(reps),
                               "sur_faux": sum(1 for r in reps if not r["ok"] and r.get("c") == "sur")})
                for r in reps:
                    if not r["ok"]:
                        f = fautes.setdefault(r["q"], {"n": 0, "eleves": set(), "reponses": {}})
                        f["n"] += 1
                        f["eleves"].add(eid)
                        f["reponses"][str(r.get("r") or "")] = f["reponses"].get(str(r.get("r") or ""), 0) + 1
            elif len(reps) >= 8 and t >= SEUIL_APPUI:
                appuis.append({"id": eid, "pseudo": eleves[eid]["pseudo"], "taux": t})
        if not besoin:
            continue
        exemples = []
        for qid, f in sorted(fautes.items(), key=lambda kv: (-len(kv[1]["eleves"]), -kv[1]["n"]))[:3]:
            q = partage.ETAT.q_par_id(qid)
            exemples.append({"question": intitule(q), "solution": solution(q), "n": f["n"], "eleves": len(f["eleves"]),
                             "erreur": max(f["reponses"].items(), key=lambda kv: kv[1])[0]})
        c = points.get(carte, {})
        notions.append({"carte": carte, "point": c.get("point", 0), "lecon": c.get("lecon") or c.get("nom", ""), "notion": notion,
                        "besoin": sorted(besoin, key=lambda b: (b["taux"], b["pseudo"].lower())),
                        "appuis": sorted(appuis, key=lambda a: (-a["taux"], a["pseudo"].lower()))[:5],
                        "sur_faux": sum(b["sur_faux"] for b in besoin), "exemples": exemples})
    # d'abord ce qui touche le plus d'élèves, puis les erreurs commises avec assurance (conceptions fausses installées)
    notions.sort(key=lambda n: (-len(n["besoin"]), -n["sur_faux"], n["point"]))

    bloques, trop_surs = [], []
    boss = [z for z in partage.ETAT.contenu["zones"] if z["type"] in ("boss", "boss_lecon")]
    for eid, e in eleves.items():
        for z in boss:
            s = e["zones"].get(z["id"], {})
            if s.get("tentatives") and not zone_vaincue(e, z["id"]) and s["tentatives"] >= tentatives_max(e, z):
                but, total = regle_boss(z)
                bloques.append({"id": eid, "pseudo": e["pseudo"], "zone": z["id"], "boss": z["nom"],
                                "point": points.get(carte_de(z), {}).get("point", 0), "meilleur": s.get("meilleur"), "but": but, "sur": total})
        surs = [j for j in tout.get(eid, []) if j.get("c") == "sur"]
        faux = sum(not j["ok"] for j in surs)
        if len(surs) >= 10 and faux * 100 >= 30 * len(surs):
            trop_surs.append({"id": eid, "pseudo": e["pseudo"], "pct": round(100 * faux / len(surs)), "n": len(surs)})
    actifs = {eid for eid in tout}
    return {"notions": notions, "bloques": sorted(bloques, key=lambda b: (b["point"], b["pseudo"].lower())),
            "trop_surs": sorted(trop_surs, key=lambda t: -t["pct"]),
            "inactifs": sorted((e["pseudo"] for eid, e in eleves.items() if eid not in actifs), key=str.lower),
            "nb_eleves": len(eleves), "nb_reponses": sum(map(len, tout.values())),
            "jours": JOURS, "minimum": MINIMUM, "seuil": SEUIL_BESOIN}
