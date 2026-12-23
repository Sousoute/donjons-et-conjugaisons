"""Répétition espacée : quand une question doit revenir. Aucune dépendance : sert au jeu et aux migrations.

Une question passe par cinq boîtes. Chaque réussite l'éloigne (2, 4, 7 puis 14 jours) ; une erreur la ramène au
lendemain. Une réussite obtenue AVANT l'échéance ne compte pas : c'est l'intervalle qui consolide le souvenir,
pas le nombre de répétitions dans la même heure."""

JOUR = 86400
INTERVALLES = [0, 1, 2, 4, 7, 14]     # jours d'attente selon la boîte
ENTRETIEN = 30                        # une question acquise, revue avec succès, est vérifiée un mois plus tard
ACQUISE = 5
MARGE = 3600                          # une heure : même créneau de cours, un peu plus tôt


def noter(L, ok, t):
    """Nouvel état d'une question après une réponse donnée à l'instant t (secondes)."""
    L = dict(L or {"b": 0, "due": 0})
    if ok and L["b"] and L["due"] > t:
        return L                      # réussie trop tôt : rien ne change
    jours = None
    if ok:
        if L["b"] >= ACQUISE:
            jours = ENTRETIEN
        L["b"] = min(ACQUISE, max(1, L["b"]) + 1)
    else:
        L["b"] = 1
    L["due"] = t + (jours or INTERVALLES[L["b"]]) * JOUR - MARGE
    return L


def rejouer(reponses):
    """État d'une question d'après toutes ses réponses [(instant, juste ?)], dans l'ordre."""
    L = None
    for t, ok in sorted(reponses):
        L = noter(L, ok, t)
    return L
