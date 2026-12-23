"""Combats : file de questions (répétition espacée), réponses, dégâts, fin de combat."""
import random
import secrets
from datetime import datetime

from . import memoire, partage, raid, revision, signalements
from .catalogue import recompenses_entre
from .cartes import carte_de, cartes_def
from .eleves import classe_heros, est_prof, niveau, regle_boss, statut_zone, verrou_progression
from .progression import (ajouter_xp, base_zone, gain, gain_reponse, niveau_xp, niveau_zone, xp_total)
from .etat import journaliser
from .grammaire import CLASSES, explication, solution, texte_voix_question, verifier
from .medias import url_voix
from .outils import ErreurAPI, aujourdhui, maintenant, norm

def zone_de(zid):
    return raid.zone_raid() if zid == "raid" else revision.zone() if zid == "revision" else partage.ETAT.zone(zid)


def question_publique(q, mage_retire=None):
    if q["type"] == "classe":
        return {"type": "classe", "jetons": q["jetons"], "cibles": q["cibles"], "choix": q["choix"], "voix": url_voix(texte_voix_question(q))}
    if q["type"] == "trouver":
        return {"type": "trouver", "consigne": q["consigne"], "jetons": q["jetons"], "nb": len(q["cibles"]), "voix": url_voix(texte_voix_question(q))}
    if q["type"] == "qcm":
        choix = list(q["choix"])
        random.shuffle(choix)
        return {"type": "qcm", "enonce": q["enonce"], "choix": choix, "voix": url_voix(q["enonce"])}
    return {"type": "saisie", "enonce": q["enonce"], "voix": url_voix(q["enonce"]),
            "phrase": max(len(r.split()) for r in q["reponses"]) >= 4}


def maj_leitner(e, qid, ok):
    e["leitner"][qid] = memoire.noter(e["leitner"].get(qid), ok, maintenant())


def construire_file(e, z):
    qs = list(partage.ETAT.questions.get(z["id"], []))
    random.shuffle(qs)
    if z["type"] in ("boss", "boss_lecon"):
        return [q["id"] for q in qs]
    auj = maintenant()
    dus = [q for q in qs if q["id"] in e["leitner"] and e["leitner"][q["id"]]["b"] < 5
           and e["leitner"][q["id"]]["due"] <= auj]
    autres = [q for q in qs if q not in dus]
    # d'abord les questions jamais vues (rejouer fait découvrir le reste du donjon), puis les vues, puis les acquises
    rang = {0: 0, memoire.ACQUISE: 2}
    autres.sort(key=lambda q: rang.get(e["leitner"].get(q["id"], {}).get("b", 0), 1))
    return [q["id"] for q in dus + autres]


def aides_boss(e):
    return bool(partage.ETAT.config["boss"].get("aides"))


def reponse_lisible(q, rep):
    """La réponse de l'élève en toutes lettres (pour « trouver », les mots cliqués)."""
    if q["type"] != "trouver":
        return rep if isinstance(rep, str) else str(rep or "")
    return " ".join(q["jetons"][int(i)]["t"] for i in (rep or []) if str(i).isdigit() and int(i) < len(q["jetons"]))


def pv_heros(e):
    return partage.ETAT.config["punition"]["pv_eleve"]


def question_courante(e, c):
    """La question en cours. Si l'enseignant a modifié le lieu pendant le combat (questions réécrites ou supprimées),
    les questions disparues sont sautées et, pour un donjon, la file est reconstruite.
    None : le lieu n'existe plus, n'a plus de question, ou (boss) n'a plus de question à poser."""
    z = zone_de(c["zone"])
    if not z or (z["type"] not in ("raid", "revision") and not partage.ETAT.questions.get(z["id"])):
        return None
    for _ in range(2):
        while c["idx"] < len(c["file"]):
            q = partage.ETAT.q_par_id(c["file"][c["idx"]])
            if q:
                return q
            del c["file"][c["idx"]]                      # question réécrite ou supprimée par l'enseignant
            if c["idx"] < c["nb_rappels"]:
                c["nb_rappels"] -= 1
        if z["type"] in ("boss", "boss_lecon", "raid", "revision"):
            return None
        c["file"], c["idx"], c["nb_rappels"] = construire_file(e, z), 0, 0
    return None


def interrompre(e, c):
    """Fin sans pénalité ni récompense : le lieu a été modifié par l'enseignant au point de ne plus pouvoir continuer.
    Une tentative de boss consommée est rendue."""
    if c.get("revision"):
        return fin_revision(e, c, True)
    z = zone_de(c["zone"])
    s = e["zones"].get(c["zone"])
    if z and z["type"] in ("boss", "boss_lecon") and s and s.get("tentatives") and not est_prof(e):
        s["tentatives"] -= 1
    res = {"victoire": False, "interrompu": True, "n": c["n"], "ok": c["ok"],
           "motif": "Ton professeur a modifié ce lieu pendant le combat : combat interrompu, sans pénalité.",
           "xp_avant": e["xp"], "or_avant": e["or"], "niveau_avant": niveau(e),
           "xp": e["xp"], "or": e["or"], "niveau": niveau(e)}
    c["fini"], c["resultat"] = True, res
    partage.ETAT.sauver_eleves()
    return res


def combat_public(c):
    q = partage.ETAT.q_par_id(c["file"][c["idx"]]) if c["idx"] < len(c["file"]) else None
    pub = question_publique(q) if q else None
    if pub is not None:
        pub["rappel"] = c["idx"] < c["nb_rappels"]
    return {"cid": c["cid"], "zone": c["zone"], "pv_e": c["pv_e"], "pv_e_max": c["pv_e_max"],
            "pv_m": c["pv_m"], "pv_m_max": c["pv_m_max"], "question": pub,
            "competence_utilisee": c["competence_utilisee"], "potion_utilisee": c["potion_utilisee"],
            "esquive": c["esquive"], "cri": c["cri"], "n": c["n"], "ok": c["ok"],
            "retires": c.get("retires", []),
            "raid": c.get("raid_bloc"), "boss": c.get("boss"), "revision": c.get("revision")}


def fin_charge(e, c, issue, motif):
    """Fin d'une charge de raid : l'XP des bonnes réponses est gagnée, rien n'est perdu (l'effort est collectif)."""
    res = {"victoire": issue == "vaincu", "raid": True, "issue": issue, "motif": motif, "n": c["n"], "ok": c["ok"],
           "degats_raid": c.get("degats_raid", 0), "xp_avant": e["xp"], "or_avant": e["or"], "niveau_avant": niveau(e)}
    if not est_prof(e):
        ajouter_xp(e, c["xp_gagne"])
    res.update({"xp": e["xp"], "or": e["or"], "niveau": niveau(e)})
    res["recompenses_classe"] = recompenses_entre(classe_heros(e), res["niveau_avant"], res["niveau"])
    raid.depart(e)
    c["fini"], c["resultat"] = True, res
    partage.ETAT.sauver_eleves()
    return res


def fin_revision(e, c, terminee):
    """Fin d'une révision, menée au bout ou interrompue : ce qui est fait est fait, rien n'est perdu."""
    r = c["revision"]
    res = {"victoire": terminee, "revision": True, "terminee": terminee, "n": r["faites"], "ok": r["ok"], "rates": len(r["rates"]),
           "rattrapees": r["rattrapees"], "motif": "", "xp_avant": e["xp"], "or_avant": e["or"], "niveau_avant": niveau(e)}
    ajouter_xp(e, c["xp_gagne"])
    res["prime"] = revision.prime(e)
    e["or"] += res["prime"]
    res["reste"] = revision.etat(e)["total"]
    res.update({"xp": e["xp"], "or": e["or"], "niveau": niveau(e)})
    res["recompenses_classe"] = recompenses_entre(classe_heros(e), res["niveau_avant"], res["niveau"])
    c["fini"], c["resultat"] = True, res
    partage.ETAT.sauver_eleves()
    return res


def debut_revision(e):
    file_q = revision.file_revision(e)
    if not file_q:
        raise ErreurAPI("aucune question à réviser pour le moment : reviens demain !")
    liberer(e)
    c = nouveau_combat(e, "revision", file_q, 0, len(file_q), len(file_q))
    c["revision"] = {"total": len(file_q), "faites": 0, "ok": 0, "rates": [], "rattrapees": 0}
    return combat_public(c)


def reponse_revision(e, c, q, ok, certitude, gagne):
    """Une réponse pendant la révision. Une question ratée revient une fois, à la fin."""
    r = c["revision"]
    reprise = r["redemandee"] = q["id"] in r["rates"]
    if not reprise:
        r["faites"] += 1
        revision.compter(e)
    if ok:
        r["rattrapees" if reprise else "ok"] += 1
        c["pv_m"] = max(0, c["pv_m"] - 1)
        c["xp_gagne"] += gagne if certitude == "sur" else round(gagne * 0.6)
    elif not reprise:
        r["rates"].append(q["id"])
        c["file"].append(q["id"])


def reponse_boss(c, ok, certitude, gagne):
    """Face à un boss, on compte les bonnes réponses, pas les dégâts : il faut atteindre le seuil (16 sur 20 par défaut).
    La certitude joue sur l'XP. Les PV affichés ne font que traduire ce compte."""
    b = c["boss"]
    if ok:
        b["pts"] += 2 if c["cri"] else 1
        c["cri"] = False
        c["xp_gagne"] += gagne if certitude == "sur" else round(gagne * 0.6)
    elif c["esquive"]:
        pass
    else:
        b["err"] += 1
        if certitude == "sur":
            c["xp_gagne"] = max(0, c["xp_gagne"] - gagne)
    montrer_boss(c)


def montrer_boss(c):
    b = c["boss"]
    c["pv_m"] = max(0, round(c["pv_m_max"] * (b["but"] - b["pts"]) / b["but"]))
    c["pv_e"] = max(0, round(c["pv_e_max"] * (b["max"] + 1 - b["err"]) / (b["max"] + 1)))


def fin_combat(e, c, victoire, motif=""):
    if c["zone"] == "raid":
        return fin_charge(e, c, "vaincu" if victoire else "repli", motif)
    if c.get("revision"):
        return fin_revision(e, c, victoire)
    z = partage.ETAT.zone(c["zone"]) or {"type": "donjon"}     # lieu supprimé entre-temps
    p = partage.ETAT.config["punition"]
    s = e["zones"].setdefault(c["zone"], {"victoires": 0, "defaites": 0, "tentatives": 0})
    res = {"victoire": victoire, "motif": motif, "n": c["n"], "ok": c["ok"],
           "xp_avant": e["xp"], "or_avant": e["or"], "niveau_avant": niveau(e), "niveau_monstre": niveau_zone(z)}
    boss = z["type"] in ("boss", "boss_lecon")
    if boss:
        score = round(100 * c["ok"] / c["n"]) if c["n"] else 0
        s.setdefault("scores", []).append({"date": aujourdhui(), "score": score, "victoire": victoire,
                                           "n": c["n"], "ok": c["ok"]})
        if s.get("meilleur") is None or score > s["meilleur"]:
            s["meilleur"] = score
        res["score"] = score
    if victoire:
        premiere = s["victoires"] == 0
        rc = partage.ETAT.config["recompenses"]
        cle = {"donjon": "donjon", "gardien": "gardien"}.get(z["type"], "boss")
        # XP « à l'échelle » : dépend du niveau du monstre et de l'écart avec le niveau du héros
        gain_xp, gain_or = gain(base_zone(z), niveau_zone(z), niveau(e)), rc["or_" + cle]
        if not premiere:
            gain_xp, gain_or = gain_xp * rc["pct_rejouer"] // 100, gain_or * rc["pct_rejouer"] // 100
        res["xp_victoire"] = gain_xp
        ajouter_xp(e, gain_xp + c["xp_gagne"])
        e["or"] += gain_or
        s["victoires"] += 1
        e["serie_defaites"] = 0
        res["premiere"] = premiere
        if premiere and boss and partage.ETAT.config.get("progression_lineaire", True) and not est_prof(e):
            # le boss vaincu ouvre le point suivant (s'il n'était plus bloqué que par lui)
            pt = next((c["point"] for c in cartes_def() if c["id"] == carte_de(z)), 0)
            suiv = next((c for c in cartes_def() if pt and c["point"] == pt + 1), None)
            if suiv and verrou_progression(e, suiv["id"]) is None:
                res["carte_debloquee"] = {"id": suiv["id"], "point": suiv["point"], "nom": suiv["nom"],
                                          "ouverte": partage.ETAT.carte_ouverte(suiv["id"], e)}
    else:
        perte_or = e["or"] * p["perte_or_pct"] // 100
        e["or"] -= perte_or
        # on perd une part de l'XP gagnée dans le niveau en cours, jamais un niveau
        ajouter_xp(e, c["xp_gagne"])
        plancher = xp_total(niveau_xp(e["xp"]))
        e["xp"] -= (e["xp"] - plancher) * min(100, p["perte_xp"]) // 100
        s["defaites"] += 1
        s["derniere_defaite"] = maintenant()
        e["serie_defaites"] += 1
        res["perte_or"] = perte_or
    s["derniere"] = aujourdhui()
    res.update({"xp": e["xp"], "or": e["or"], "niveau": niveau(e)})
    res["recompenses_classe"] = recompenses_entre(classe_heros(e), res["niveau_avant"], res["niveau"])
    c["fini"] = True
    c["resultat"] = res
    partage.ETAT.sauver_eleves()
    return res


def nouveau_combat(e, zid, file_q, nb_rappels, pv_m, pv_m_max):
    cid = secrets.token_hex(8)
    c = {"cid": cid, "eleve": e["id"], "zone": zid, "file": file_q, "idx": 0,
         "nb_rappels": nb_rappels, "pv_e": pv_heros(e), "pv_e_max": pv_heros(e),
         "pv_m": pv_m, "pv_m_max": pv_m_max, "servi": maintenant(),
         "competence_utilisee": False, "potion_utilisee": False, "esquive": False, "cri": False,
         "n": 0, "ok": 0, "xp_gagne": 0, "fini": False, "debut": maintenant()}
    partage.ETAT.combats[cid] = c
    return c


def liberer(e):
    """Un seul combat à la fois : celui en cours est abandonné ; les combats finis depuis longtemps sont oubliés."""
    for cid, c in list(partage.ETAT.combats.items()):
        if c["eleve"] == e["id"] and not c["fini"]:
            fin_combat(e, c, False, "Combat abandonné")
        if c["fini"] and maintenant() - c["debut"] > 3600:
            del partage.ETAT.combats[cid]


def debut_charge(e):
    r = raid.cfg()
    if not r.get("actif"):
        raise ErreurAPI("le raid n'est pas actif")
    ph = raid.phase()
    if ph == "siege":
        raise ErreurAPI("le boss n'est pas encore sorti de son antre : continuez le siège en répondant juste !")
    if ph == "vaincu":
        raise ErreurAPI("le boss est déjà vaincu : bravo à toute la classe !")
    file_q = raid.file_raid(e)
    if not file_q:
        raise ErreurAPI("aucune question disponible : ton professeur doit d'abord ouvrir une carte")
    liberer(e)
    pv, pv_max = raid.pv_assaut()
    c = nouveau_combat(e, "raid", file_q, 0, pv, pv_max)
    c["degats_raid"] = 0
    raid.signe_de_vie(e)
    c["raid_bloc"] = raid.bloc_combat(e)
    return combat_public(c)


def etat_charge(e, d):
    """Interrogé régulièrement pendant une charge : PV communs, escouade et derniers coups."""
    c = partage.ETAT.combats.get(d.get("cid"))
    if not c or c["eleve"] != e["id"] or c["zone"] != "raid":
        raise ErreurAPI("charge introuvable", 404)
    if not c["fini"]:
        raid.signe_de_vie(e)
    bloc = raid.bloc_combat(e)
    c["pv_m"] = bloc["pv"]
    return {"pv_m": c["pv_m"], "pv_m_max": c["pv_m_max"], "raid": bloc, "fini": c["fini"]}


def action_combat(e, action, d):
    p = partage.ETAT.config["punition"]
    if action == "debut":
        if not e["heros"]:
            raise ErreurAPI("crée d'abord ton héros")
        if d.get("zone") == "raid":
            return debut_charge(e)
        if d.get("zone") == "revision":
            return debut_revision(e)
        z = partage.ETAT.zone(d.get("zone"))
        if not z:
            raise ErreurAPI("zone inconnue")
        st = statut_zone(e, z)
        if st["scellee"]:
            raise ErreurAPI("cette carte est encore scellée : ton professeur ne l'a pas encore ouverte")
        if st.get("verrou"):
            raise ErreurAPI(st["verrou"])
        if st["verrouillee"]:
            raise ErreurAPI("zone verrouillée : bats d'abord " + ", ".join(st["manque"]))
        if st["attente_s"] > 0:
            raise ErreurAPI("tu dois récupérer après ta défaite : encore %d s" % st["attente_s"])
        if not partage.ETAT.questions.get(z["id"]):
            raise ErreurAPI("cette zone ne contient pas encore de questions")
        if revision.etat(e)["obligatoire"]:
            raise ErreurAPI("ta révision du jour t'attend : fais-la d'abord, les donjons s'ouvriront ensuite")
        liberer(e)
        if z["type"] in ("boss", "boss_lecon") and not est_prof(e):
            if st["tentatives_restantes"] <= 0:
                raise ErreurAPI("plus de tentative : demande à ton professeur")
            s = e["zones"].setdefault(z["id"], {"victoires": 0, "defaites": 0, "tentatives": 0})
            s["tentatives"] = s.get("tentatives", 0) + 1
            partage.ETAT.sauver_eleves()
        file_q = construire_file(e, z)
        nb_rappels = 0 if z["type"] in ("boss", "boss_lecon") else st.get("rappels", 0)
        c = nouveau_combat(e, z["id"], file_q, nb_rappels, z.get("pv", 100), z.get("pv", 100))
        if z["type"] in ("boss", "boss_lecon"):
            but, total = regle_boss(z)
            c["boss"] = {"but": but, "total": total, "max": total - but, "pts": 0, "err": 0, "aides": aides_boss(e)}
        return combat_public(c)

    c = partage.ETAT.combats.get(d.get("cid"))
    if not c or c["eleve"] != e["id"]:
        raise ErreurAPI("combat introuvable (le serveur a peut-être redémarré)", 404)
    if action == "raid":
        return etat_charge(e, d)
    if action == "signaler":
        return signalements.signaler(e, c, d)
    if c["fini"]:
        return {"fini": True, "resultat": c["resultat"]}
    z = zone_de(c["zone"])
    if z and z["type"] == "raid":
        raid.signe_de_vie(e)
    q = question_courante(e, c)
    if q is None:
        res = interrompre(e, c)
        return {"fini": True, "resultat": res, "etat": combat_public(c)}

    if action == "abandon":
        if z["type"] == "raid":
            return {"fini": True, "resultat": fin_charge(e, c, "repli", "Tu t'es replié(e). Reviens à la charge quand tu veux !")}
        if z["type"] == "revision":
            return {"fini": True, "resultat": fin_revision(e, c, False)}
        res = fin_combat(e, c, False, "Tu as fui le combat : c'est une défaite.")
        return {"fini": True, "resultat": res}

    if action in ("potion", "competence") and (c.get("revision") or (c.get("boss") and not c["boss"]["aides"])):
        raise ErreurAPI("pas de potion ni de compétence ici : seul ton savoir compte")
    if action == "potion":
        if c["potion_utilisee"] or e["potions"] <= 0:
            raise ErreurAPI("pas de potion disponible")
        e["potions"] -= 1
        c["potion_utilisee"] = True
        c["pv_e"] = min(c["pv_e_max"], c["pv_e"] + 30)
        if c.get("boss"):
            c["boss"]["err"] = max(0, c["boss"]["err"] - 1)
            montrer_boss(c)
        partage.ETAT.sauver_eleves()
        return combat_public(c)

    if action == "competence":
        if c["competence_utilisee"]:
            raise ErreurAPI("compétence déjà utilisée dans ce combat")
        cl = e["heros"]["classe"]
        if cl == "mage":
            if q["type"] not in ("classe", "qcm"):
                raise ErreurAPI("la Clairvoyance ne marche que sur une question à choix")
            fausses = [x for x in q["choix"] if norm(x) != norm(q["reponse"])]
            random.shuffle(fausses)
            c["retires"] = fausses[:max(1, len(fausses) // 2)]
        elif cl == "voleur":
            c["esquive"] = True
        elif cl == "guerrier":
            c["cri"] = True
        elif cl == "druide":
            c["pv_e"] = min(c["pv_e_max"], c["pv_e"] + 25)
            if c.get("boss"):
                c["boss"]["err"] = max(0, c["boss"]["err"] - 1)
                montrer_boss(c)
        c["competence_utilisee"] = True
        return combat_public(c)

    if action == "repondre":
        if not est_prof(e) and maintenant() - c["servi"] < p["delai_min_reponse_s"] - 0.3:
            raise ErreurAPI("Prends le temps de lire la question !", 429)
        certitude = "sur" if d.get("certitude") == "sur" else "hesitant"
        ok = verifier(q, d.get("reponse"))
        deja_acquise = e["leitner"].get(q["id"], {}).get("b", 0) >= 5
        maj_leitner(e, q["id"], ok)
        if q.get("notion") in CLASSES:
            h = e["notions"].setdefault(q["notion"], [])
            h.append([aujourdhui(), 1 if ok else 0])
            del h[:-20]
        st = e["stats"]
        st["rep"] += 1
        st["ok"] += ok
        if certitude == "sur":
            st["sur"] += 1
            st["sur_faux"] += (not ok)
        else:
            st["hes"] += 1
            st["hes_ok"] += ok
        c["n"] += 1
        c["derniere"] = {"q": q["id"], "r": reponse_lisible(q, d.get("reponse")), "ok": ok}
        degats_m = degats_e = raid_fait = 0
        esquive = False
        if c.get("revision") or c.get("boss"):
            zq = partage.ETAT.zone(q["id"].split(":")[0]) or z
            gagne = gain_reponse(base_zone(zq), niveau_zone(zq), niveau(e), deja_acquise)
            avant = c["pv_m"], c["pv_e"]
            if ok:
                c["ok"] += 1
                raid_fait = raid.coup_siege(e)
            if c.get("boss"):
                esquive = c["esquive"] and not ok
                reponse_boss(c, ok, certitude, gagne)
                c["esquive"] = c["esquive"] and ok
            else:
                reponse_revision(e, c, q, ok, certitude, gagne)
            degats_m, degats_e = avant[0] - c["pv_m"], avant[1] - c["pv_e"]
        elif ok:
            c["ok"] += 1
            degats_m = p["degats_bonne_sur"] if certitude == "sur" else p["degats_bonne_hesitant"]
            cri = c["cri"]
            if c["cri"]:
                degats_m *= 2
                c["cri"] = False
            c["xp_gagne"] += gain_reponse(base_zone(z), niveau_zone(z), niveau(e), deja_acquise)
            if z["type"] == "raid":
                degats_m = raid.DEGATS_ASSAUT[certitude] * (2 if cri else 1)
                raid_fait = raid.coup_assaut(e, degats_m)
                c["degats_raid"] += raid_fait
                c["pv_m"] = raid.pv_assaut()[0] if not est_prof(e) else max(0, c["pv_m"] - degats_m)
            else:
                c["pv_m"] = max(0, c["pv_m"] - degats_m)
                raid_fait = raid.coup_siege(e)
        else:
            degats_e = p["degats_erreur_sur"] if certitude == "sur" else p["degats_erreur"]
            if c["esquive"]:
                esquive, degats_e, c["esquive"] = True, 0, False
            c["pv_e"] = max(0, c["pv_e"] - degats_e)
        if not est_prof(e):
            journaliser({"t": datetime.now().isoformat(timespec="seconds"), "e": e["id"], "z": c["zone"],
                         "q": q["id"], "ok": ok, "c": certitude,
                         "r": c["derniere"]["r"]})
        retour = {"correct": ok, "solution": solution(q), "explication": explication(q),
                  "degats_m": degats_m, "degats_e": degats_e, "esquive": esquive, "raid": raid_fait if ok else 0,
                  "cibles": q.get("cibles") if q["type"] == "trouver" else None}
        c["idx"] += 1
        c["retires"] = []
        res = None
        if z["type"] == "raid":
            c["raid_bloc"] = raid.bloc_combat(e)
            if raid.phase() == "vaincu" or c["pv_m"] <= 0:
                res = fin_charge(e, c, "vaincu", "Le boss s'effondre : toute la classe a triomphé ensemble !")
            elif c["pv_e"] <= 0:
                res = fin_charge(e, c, "repousse", "Le boss t'a repoussé(e)… Reprends ton souffle et repars à la charge !")
            elif c["idx"] >= len(c["file"]):
                res = fin_charge(e, c, "charge", "Charge terminée : tu as porté tes coups. Tes camarades prennent le relais !")
        elif c.get("revision"):
            if c["idx"] >= len(c["file"]):
                res = fin_revision(e, c, True)
        elif c.get("boss"):
            b = c["boss"]
            if b["pts"] >= b["but"]:
                res = fin_combat(e, c, True)
            elif b["err"] > b["max"]:
                res = fin_combat(e, c, False, "Il fallait %d bonnes réponses sur %d : avec %d erreur%s, ce n'est plus possible." % (b["but"], b["total"], b["err"], "s" if b["err"] > 1 else ""))
            elif c["idx"] >= len(c["file"]):
                res = fin_combat(e, c, False, "Le boss s'est enfui : plus aucune question disponible.")
        elif c["pv_m"] <= 0:
            res = fin_combat(e, c, True)
        elif c["pv_e"] <= 0:
            res = fin_combat(e, c, False, "Tes points de vie sont tombés à zéro.")
        elif c["idx"] >= len(c["file"]):
            c["file"] = construire_file(e, z)
            c["idx"], c["nb_rappels"] = 0, 0
        if res is None and question_courante(e, c) is None:
            res = interrompre(e, c)
        if res is None:
            partage.ETAT.sauver_eleves()
            c["servi"] = maintenant()
            retour["etat"] = combat_public(c)
        else:
            retour["fini"] = True
            retour["resultat"] = res
            retour["etat"] = combat_public(c)
        return retour
    raise ErreurAPI("action inconnue", 404)
