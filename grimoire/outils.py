"""Petits outils communs : temps, normalisation du texte, fichiers JSON, erreurs de l'API."""
import hashlib
import json
import os
import re
import time
import unicodedata
from datetime import date

# --------------------------------------------------------------------------
#  Outils
# --------------------------------------------------------------------------
def maintenant():
    return time.time()


def aujourdhui():
    return date.today().isoformat()


def norm(s):
    s = unicodedata.normalize("NFC", str(s)).strip().lower().replace("’", "'")
    s = re.sub(r"\s+", " ", s)
    return s.strip(" .!?;:,«»\"")


def ecrire_json(chemin, obj):
    tmp = chemin + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)
    os.replace(tmp, chemin)


def lire_json(chemin, defaut):
    if not os.path.exists(chemin):
        return defaut
    with open(chemin, encoding="utf-8") as f:
        return json.load(f)


def empreinte_texte(t):
    """Empreinte des questions d'une zone : sert à savoir si l'enseignant les a modifiées."""
    return hashlib.sha1("\n".join(l.rstrip() for l in (t or "").strip().split("\n")).encode("utf-8")).hexdigest()

class ErreurAPI(Exception):
    def __init__(self, msg, code=400):
        super().__init__(msg)
        self.code = code

def _texte(v, n, champ, requis=False):
    v = re.sub(r"[ \t]+", " ", str(v or "")).replace("\r", "").strip()
    if requis and not v:
        raise ErreurAPI("champ « %s » vide" % champ)
    if len(v) > n:
        raise ErreurAPI("champ « %s » trop long (%d caractères maximum)" % (champ, n))
    return v
