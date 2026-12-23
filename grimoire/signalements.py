"""Questions signalées par les élèves : une question fausse ou ambiguë enseigne une erreur, il faut la repérer vite."""
from . import partage
from .etat import lire_journal
from .grammaire import intitule, parser_ligne, solution
from .outils import ErreurAPI, aujourdhui

MOTIFS = {"reponse": "Je pense que ma réponse était juste",
          "explication": "Je ne comprends pas l'explication",
          "question": "Je ne comprends pas la question"}


def signaler(e, c, d):
    """Signale la dernière question corrigée du combat. Un seul signalement par élève et par question."""
    der, motif = c.get("derniere"), d.get("motif")
    if not der:
        raise ErreurAPI("aucune question à signaler")
    if motif not in MOTIFS:
        raise ErreurAPI("motif inconnu")
    liste = partage.ETAT.signalements.setdefault(der["q"], [])
    liste[:] = [s for s in liste if s["e"] != e["id"]]
    liste.append({"e": e["id"], "pseudo": e["pseudo"], "motif": motif, "r": der["r"], "ok": der["ok"], "jour": aujourdhui()})
    partage.ETAT.sauver_signalements()
    return {"ok": True}


def ligne_de(z, qid):
    """Numéro (à partir de 0) de la ligne d'une question dans le texte de son lieu, pour ouvrir l'éditeur dessus."""
    for i, ligne in enumerate((z.get("texte") or "").splitlines()):
        if ligne.strip() and not ligne.strip().startswith("#"):
            try:
                if parser_ligne(ligne, z)["id"] == qid:
                    return i
            except ValueError:
                pass
    return None


def compte():
    return sum(1 for qid in partage.ETAT.signalements if partage.ETAT.q_par_id(qid))


def liste(d=None):
    """Pour l'enseignant : questions signalées, avec le taux d'erreur réel pour aider à trancher."""
    stats = {}
    for j in lire_journal():
        if j["q"] in partage.ETAT.signalements:
            s = stats.setdefault(j["q"], [0, 0])
            s[0] += 1
            s[1] += not j["ok"]
    res = []
    for qid, l in partage.ETAT.signalements.items():
        q = partage.ETAT.q_par_id(qid)
        z = partage.ETAT.zone(qid.split(":")[0])
        if not q or not z:              # question modifiée ou supprimée depuis : le signalement n'a plus d'objet
            continue
        n, faux = stats.get(qid, (0, 0))
        res.append({"qid": qid, "zone": z["id"], "lieu": z["nom"], "carte": z.get("carte"), "ligne": ligne_de(z, qid),
                    "question": intitule(q), "solution": solution(q), "expl": q.get("expl", ""), "n": n,
                    "taux_erreur": round(100 * faux / n) if n else None,
                    "signalements": [{"pseudo": s["pseudo"], "motif": MOTIFS.get(s["motif"], ""), "r": s["r"], "jour": s["jour"]} for s in l]})
    res.sort(key=lambda r: (-len(r["signalements"]), -(r["taux_erreur"] or 0)))
    return {"questions": res}


def traiter(d):
    if partage.ETAT.signalements.pop(str(d.get("qid")), None) is None:
        raise ErreurAPI("ce signalement est déjà traité")
    partage.ETAT.sauver_signalements()
    return {"ok": True}
