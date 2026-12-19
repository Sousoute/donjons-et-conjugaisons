#!/bin/bash
# Lance toutes les suites de tests du serveur (Python 3, sans dépendance).
# Usage : bash tests/lancer.sh        (depuis n'importe quel dossier)
cd "$(dirname "$0")" || exit 1
echec=0
for t in test_*.py; do
  if python3 "$t" > "/tmp/resultat-$t.txt" 2>&1 && ! grep -q "ÉCHEC" "/tmp/resultat-$t.txt"; then
    echo "OK     $t"
  else
    echo "ÉCHEC  $t  (détails : /tmp/resultat-$t.txt)"; echec=1
  fi
done
exit $echec
