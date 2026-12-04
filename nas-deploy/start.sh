#!/bin/sh
# Rezeptverwaltung auf dem NAS starten:  ./start.sh   (Java 21 oder neuer nötig)
# Danach im Heimnetz erreichbar unter  http://nas:8085/index.html
cd "$(dirname "$0")"
export PORT="${PORT:-8085}" DATA_DIR="${DATA_DIR:-./data}"
# optional für OCR/KI-Import:  export ANTHROPIC_API_KEY=...
# optional: feste Login-Signatur (sonst steht sie in data/jwt.secret - Datei mitsichern!):  export JWT_SECRET=...
# UPDATE: Server stoppen, nur rezeptverwaltung.jar ersetzen, data/ NICHT anfassen. Vor Datenbankänderungen sichert das Programm selbst nach data/backups/pre-update/.
exec java -jar rezeptverwaltung.jar