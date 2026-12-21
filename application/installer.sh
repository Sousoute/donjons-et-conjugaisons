#!/bin/bash
# Installe Donjons et Conjugaisons sur ce poste : icône dans le menu des applications (et sur le bureau).
# Usage : bash installer.sh   (dans le dossier qui contient le fichier .AppImage)
set -e
cd "$(dirname "$0")"
IMG="$(ls -1 Donjons-et-Conjugaisons-*.AppImage 2>/dev/null | sort -V | tail -n1)"
[ -z "$IMG" ] && { echo "Fichier Donjons-et-Conjugaisons-*.AppImage introuvable à côté de ce script."; exit 1; }
# Le dossier garde son nom technique d'origine : les données et la progression des élèves y restent.
DEST="$HOME/.local/share/quete-du-grimoire/app"
BUREAU="$(xdg-user-dir DESKTOP 2>/dev/null || echo "$HOME/Bureau")"
# ancienne version (« La Quête du Grimoire ») : on retire ses raccourcis et son AppImage
rm -f "$HOME/.local/share/applications/quete-du-grimoire.desktop" "$BUREAU/quete-du-grimoire.desktop" "$DEST/Quete-du-Grimoire.AppImage"
mkdir -p "$DEST" "$HOME/.local/share/applications"
chmod +x "$IMG"
# copie gardée dans tous les cas : ce poste peut ainsi distribuer l'application aux autres (mise à jour depuis le serveur)
cp -f "$IMG" "$DEST/Donjons-et-Conjugaisons.AppImage"
if ldconfig -p 2>/dev/null | grep -q "libfuse.so.2"; then
  EXEC="\"$DEST/Donjons-et-Conjugaisons.AppImage\""
  echo "AppImage installée."
else
  # Pas de FUSE 2 (cas fréquent sur Zorin 17 / Ubuntu 22.04) : on extrait l'application une fois pour toutes.
  echo "libfuse2 absente : extraction de l'application (une minute)…"
  rm -rf "$DEST/squashfs-root" "$DEST"/version-*
  (cd "$DEST" && "$OLDPWD/$IMG" --appimage-extract > /dev/null)
  # APPDIR explicite : sinon AppRun cherche son dossier à partir de « --no-sandbox » et ne le trouve pas
  EXEC="env APPDIR=\"$DEST/squashfs-root\" \"$DEST/squashfs-root/AppRun\" --no-sandbox"
  echo "Application extraite."
fi
VERSION="$(basename "$IMG" .AppImage)"; echo "${VERSION#Donjons-et-Conjugaisons-}" > "$DEST/version.txt"
ICONE="$DEST/icone.png"
if [ -d "$DEST/squashfs-root" ]; then cp -f "$DEST/squashfs-root/quete-du-grimoire.png" "$ICONE" 2>/dev/null || true; fi
[ -f "$ICONE" ] || cp -f "$(dirname "$0")/icone.png" "$ICONE" 2>/dev/null || true
ENTREE="[Desktop Entry]
Type=Application
Name=Donjons et Conjugaisons
Comment=RPG de classe : grammaire et lecture
Exec=$EXEC
Icon=$ICONE
Terminal=false
Categories=Education;Game;"
echo "$ENTREE" > "$HOME/.local/share/applications/donjons-et-conjugaisons.desktop"
if [ -d "$BUREAU" ]; then
  echo "$ENTREE" > "$BUREAU/donjons-et-conjugaisons.desktop"; chmod +x "$BUREAU/donjons-et-conjugaisons.desktop"
  gio set "$BUREAU/donjons-et-conjugaisons.desktop" metadata::trusted true 2>/dev/null || true
fi
echo "Terminé : cherchez « Donjons et Conjugaisons » dans le menu des applications."
