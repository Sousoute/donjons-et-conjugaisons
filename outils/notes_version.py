"""Extrait de LISEZMOI.md les nouveautés de la version la plus récente (pour les notes de release).

Usage : python3 outils/notes_version.py 2.10.0
"""
import re
import sys

version = sys.argv[1]
texte = open("LISEZMOI.md", encoding="utf-8").read()
# Les sections « ### Nouveautés de la version X » sont rangées de la plus récente à la plus ancienne.
sections = re.split(r"^### Nouveautés de la version ", texte, flags=re.M)[1:]
notes = ""
for s in sections:
    titre, _, corps = s.partition("\n")
    titre = titre.strip()
    # « 2.10 » correspond à 2.10.0, « 2.9.1 » à 2.9.1
    if version == titre or version == titre + ".0":
        notes = corps.split("\n## ")[0].split("\n### ")[0].strip()
        break
if not notes:
    notes = "Voir LISEZMOI.md."
print(notes)
print()
print("## Installation")
print()
print("Téléchargez les trois fichiers ci-dessous (AppImage, `installer.sh`, `icone.png`) dans un même dossier, "
      "puis sur chaque poste, le poste enseignant d'abord : `bash installer.sh`. "
      "Les données des élèves sont conservées. Guide complet : LISEZMOI.md.")
