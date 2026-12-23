"""Petits outils communs : temps, normalisation du texte, fichiers JSON, erreurs de l'API."""
import hashlib
import hmac
import json
import os
import re
import time
import unicodedata
from datetime import date

def maintenant():
    return time.time()


def aujourdhui():
    return date.today().isoformat()


def norm(s):
    s = unicodedata.normalize("NFC", str(s)).strip().lower().replace("’", "'")
    s = re.sub(r"\s+", " ", s)
    return s.strip(" .!?;:,«»\"")


def norm_phrase(s):
    """Comparaison d'une réponse écrite : ni la ponctuation, ni les majuscules, ni les espaces ne comptent ; les accents, si."""
    s = norm(s).replace("œ", "oe").replace("æ", "ae")
    return re.sub(r"\s+", " ", re.sub(r"[.,;:!?…«»\"“”()]", " ", s)).strip()


def ecrire_json(chemin, obj):
    """Écriture sûre, même si le PC est éteint brutalement : on écrit à côté, on force l'écriture sur le disque,
    puis on remplace. La version précédente est gardée (.prec) : lire_json s'en sert si le fichier est abîmé."""
    tmp = chemin + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)
        f.flush()
        os.fsync(f.fileno())
    if os.path.exists(chemin):
        os.replace(chemin, chemin + ".prec")
    os.replace(tmp, chemin)


def lire_json(chemin, defaut):
    """Lit un fichier JSON. S'il est abîmé (coupure de courant…), il est mis de côté (.corrompu-…)
    et la version précédente (.prec) est utilisée : on ne perd au plus que la dernière modification."""
    for essai in (chemin, chemin + ".prec"):
        if not os.path.exists(essai):
            continue
        try:
            with open(essai, encoding="utf-8") as f:
                return json.load(f)
        except (ValueError, UnicodeDecodeError):
            cote = "%s.corrompu-%s" % (essai, time.strftime("%Y%m%d-%H%M%S"))
            os.replace(essai, cote)
            print("[grimoire] ⚠ Fichier abîmé mis de côté : %s" % cote, flush=True)
    return defaut


def entier(v, champ, mini, maxi):
    """Nombre entier saisi par l'enseignant, dans des limites ; sinon un message clair (et pas une erreur 500)."""
    try:
        n = int(v)
    except (TypeError, ValueError):
        raise ErreurAPI("valeur invalide pour %s : un nombre entier est attendu" % champ)
    if not mini <= n <= maxi:
        raise ErreurAPI("%s : de %d à %d" % (champ, mini, maxi))
    return n


# Mot de passe enseignant : stocké haché (PBKDF2), jamais en clair dans config.json.
ITERATIONS_MDP = 200_000


def hacher_mdp(mdp):
    sel = os.urandom(16).hex()
    h = hashlib.pbkdf2_hmac("sha256", str(mdp).encode("utf-8"), bytes.fromhex(sel), ITERATIONS_MDP).hex()
    return "pbkdf2$%d$%s$%s" % (ITERATIONS_MDP, sel, h)


def verifier_mdp(stocke, essai):
    essai = str(essai or "")
    if not str(stocke).startswith("pbkdf2$"):           # ancien format (en clair) : converti au chargement
        return hmac.compare_digest(str(stocke).encode("utf-8"), essai.encode("utf-8"))
    _, n, sel, h = stocke.split("$")
    calc = hashlib.pbkdf2_hmac("sha256", essai.encode("utf-8"), bytes.fromhex(sel), int(n)).hex()
    return hmac.compare_digest(calc, h)


class Limiteur:
    """Limite les essais de code secret ou de mot de passe : après N échecs, attente imposée.
    Remplace l'ancienne pause (qui bloquait tout le serveur pendant qu'un élève se trompait)."""

    def __init__(self, essais=5, attente_s=60):
        self.max, self.attente, self.etat = essais, attente_s, {}

    def verifier(self, cle):
        n, jusqua = self.etat.get(cle, (0, 0))
        reste = jusqua - maintenant()
        if reste > 0:
            raise ErreurAPI("Trop d'essais. Attends %d secondes avant de réessayer." % (int(reste) + 1), 429)

    def echec(self, cle):
        n, _ = self.etat.get(cle, (0, 0))
        n += 1
        self.etat[cle] = (0, maintenant() + self.attente) if n >= self.max else (n, 0)

    def reussite(self, cle):
        self.etat.pop(cle, None)


def empreinte_texte(t):
    """Empreinte des questions d'une zone : sert à savoir si l'enseignant les a modifiées."""
    return hashlib.sha1("\n".join(l.rstrip() for l in (t or "").strip().split("\n")).encode("utf-8")).hexdigest()


class ErreurAPI(Exception):
    def __init__(self, msg, code=400):
        super().__init__(msg)
        self.code = code


def texte_propre(v, n, champ, requis=False):
    v = re.sub(r"[ \t]+", " ", str(v or "")).replace("\r", "").strip()
    if requis and not v:
        raise ErreurAPI("champ « %s » vide" % champ)
    if len(v) > n:
        raise ErreurAPI("champ « %s » trop long (%d caractères maximum)" % (champ, n))
    return v
