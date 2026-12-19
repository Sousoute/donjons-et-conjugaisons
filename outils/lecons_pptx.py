#!/usr/bin/env python3
"""Transforme les leçons PowerPoint (une par point de grammaire) en pages pour la stèle du savoir.

Usage : python3 outils/lecons_pptx.py DOSSIER
  DOSSIER contient les fichiers « 001 - Leçon.pptx » … « 015 - Leçon.pptx » (le numéro en tête
  du nom désigne la carte : 001 → p01). Les fichiers absents laissent la leçon actuelle en place.

Chaque diapositive devient une image WebP (1280 px de large, sans perte) : couleurs, encadrés et
code couleur de la leçon sont conservés. Les notes du présentateur et les diapositives masquées ne
sont pas reprises. Le texte de chaque diapositive est gardé dans web/lecons/index.json (texte de
remplacement de l'image).

Nécessite LibreOffice (soffice), pdftoppm (poppler-utils) et Pillow.
"""
import hashlib, json, os, re, shutil, subprocess, sys, tempfile, zipfile
import xml.etree.ElementTree as ET

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SORTIE = os.path.join(BASE, "web", "lecons")
LARGEUR = 1280
A = "{http://schemas.openxmlformats.org/drawingml/2006/main}"
P = "{http://schemas.openxmlformats.org/presentationml/2006/main}"
R = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"


def diapositives(chemin):
    """Texte des diapositives visibles, dans l'ordre de la présentation (sans les notes)."""
    z = zipfile.ZipFile(chemin)
    pres = ET.fromstring(z.read("ppt/presentation.xml"))
    rels = ET.fromstring(z.read("ppt/_rels/presentation.xml.rels"))
    cible = {r.get("Id"): r.get("Target") for r in rels}
    textes = []
    for s in pres.iter(P + "sldId"):
        xml = ET.fromstring(z.read("ppt/" + cible[s.get(R + "id")].lstrip("/").replace("ppt/", "")))
        if xml.get("show") == "0":
            continue
        lignes = ["".join(t.text or "" for t in p.iter(A + "t")).replace("\xa0", " ").strip() for p in xml.iter(A + "p")]
        lignes = [l for l in lignes if l and not re.fullmatch(r"\d{3} · .+ +\d+", l)]   # pied de page
        textes.append("\n".join(lignes))
    return textes


def convertir(chemin, cle, tmp):
    from PIL import Image
    subprocess.run(["soffice", "--headless", "--convert-to", "pdf", "--outdir", tmp, chemin],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=300)
    pdf = os.path.join(tmp, os.path.splitext(os.path.basename(chemin))[0] + ".pdf")
    subprocess.run(["pdftoppm", "-scale-to-x", str(LARGEUR), "-scale-to-y", "-1", "-png", pdf, os.path.join(tmp, cle)], check=True, timeout=300)
    pngs = sorted(f for f in os.listdir(tmp) if f.startswith(cle + "-") and f.endswith(".png"))
    textes = diapositives(chemin)
    if len(textes) != len(pngs):
        raise SystemExit(f"{os.path.basename(chemin)} : {len(pngs)} pages rendues mais {len(textes)} diapositives lues")
    dossier = os.path.join(SORTIE, cle)
    shutil.rmtree(dossier, ignore_errors=True); os.makedirs(dossier)
    pages = []
    for i, (png, texte) in enumerate(zip(pngs, textes), 1):
        nom = "%02d.webp" % i
        Image.open(os.path.join(tmp, png)).save(os.path.join(dossier, nom), "WEBP", lossless=True, method=6)
        v = hashlib.sha1(open(os.path.join(dossier, nom), "rb").read()).hexdigest()[:10]
        pages.append({"f": nom, "v": v, "texte": texte})
    titre = textes[0].split("\n")[1] if textes and len(textes[0].split("\n")) > 1 else cle
    return {"titre": titre, "source": os.path.basename(chemin), "pages": pages}


def main():
    if len(sys.argv) != 2 or not os.path.isdir(sys.argv[1]):
        raise SystemExit(__doc__)
    for outil in ("soffice", "pdftoppm"):
        if not shutil.which(outil):
            raise SystemExit(f"Outil manquant : {outil}")
    os.makedirs(SORTIE, exist_ok=True)
    f_index = os.path.join(SORTIE, "index.json")
    index = json.load(open(f_index, encoding="utf-8")) if os.path.exists(f_index) else {}
    for nom in sorted(os.listdir(sys.argv[1])):
        m = re.match(r"(\d{1,3})\D.*\.pptx$", nom, re.I) or re.match(r"(\d{1,3})\.pptx$", nom, re.I)
        if not m or not 1 <= int(m.group(1)) <= 15:
            continue
        cle = "p%02d" % int(m.group(1))
        with tempfile.TemporaryDirectory() as tmp:
            index[cle] = convertir(os.path.join(sys.argv[1], nom), cle, tmp)
        print(f"{nom} → {cle} : {len(index[cle]['pages'])} pages ({index[cle]['titre']})")
    with open(f_index, "w", encoding="utf-8") as f:
        json.dump(dict(sorted(index.items())), f, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
