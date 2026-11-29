#!/bin/bash
# Copia la mappa floorplan su Home Assistant (Samba: /Volumes/config/www/floorplan).
# Uso:
#   ./copia-floorplan-ha.sh                  -> usa ~/Downloads/floorplan
#   ./copia-floorplan-ha.sh <cartella|zip>   -> usa la cartella "floorplan" o lo ZIP indicato
# Ogni sotto-mappa (es. casa/) viene sostituita per intero; quella vecchia va in backup
# in ~/Downloads/floorplan-backup-HA-<data>. Le altre mappe su HA non vengono toccate.
set -euo pipefail

DEST="/Volumes/config/www/floorplan"
SRC="${1:-$HOME/Downloads/floorplan}"

if [ ! -d "/Volumes/config/www" ]; then
  echo "ERRORE: /Volumes/config non è montato. Nel Finder: Vai > Connessione al server > smb://<ip-HA>/config"
  exit 1
fi

TMP=""
if [ -f "$SRC" ] && [[ "$SRC" == *.zip ]]; then
  TMP="$(mktemp -d)"
  unzip -q "$SRC" -d "$TMP"
  SRC="$(find "$TMP" -type d -name floorplan -maxdepth 2 | head -1)"
  [ -n "$SRC" ] || { echo "ERRORE: nello ZIP non c'è una cartella floorplan"; exit 1; }
fi
[ -d "$SRC" ] || { echo "ERRORE: cartella $SRC non trovata"; exit 1; }

# Toglie gli attributi estesi del Mac (causa dell'errore -8062 del Finder)
xattr -cr "$SRC"
find "$SRC" -name .DS_Store -delete

BACKUP="$HOME/Downloads/floorplan-backup-HA-$(date +%Y%m%d-%H%M)"
mkdir -p "$DEST"

for MAP in "$SRC"/*/; do
  NAME="$(basename "$MAP")"
  echo "== $NAME"
  if [ -d "$DEST/$NAME" ]; then
    mkdir -p "$BACKUP"
    cp -R -X "$DEST/$NAME" "$BACKUP/" 2>/dev/null || true
    echo "   backup -> $BACKUP/$NAME"
    rm -rf "$DEST/$NAME" 2>/dev/null || true
  fi
  cp -R -X "$MAP" "$DEST/$NAME"

  # Verifica file per file
  ERR=0; N=0
  while IFS= read -r -d '' F; do
    REL="${F#$MAP}"
    N=$((N+1))
    if ! cmp -s "$F" "$DEST/$NAME/$REL"; then echo "   DIVERSO/MANCANTE: $REL"; ERR=1; fi
  done < <(find "$MAP" -type f -print0)
  [ $ERR -eq 0 ] && echo "   OK: $N file copiati e verificati" || { echo "   ATTENZIONE: copia incompleta, rilancia lo script"; exit 1; }
done

[ -n "$TMP" ] && rm -rf "$TMP"
echo
echo "Fatto. Ora in HA: incolla lo YAML della card (se cambiato) e ricarica con Cmd+Shift+R."
