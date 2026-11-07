#!/usr/bin/env bash
# Restauration d'une sauvegarde chiffrée (base + images).
#
#   ./restore.sh /var/backups/leadercaisse/db-20261107-030000.dump.gpg [media-20261107-030000.tar.gz.gpg]
#
# ATTENTION : remplace le contenu actuel de la base de production. Faites d'abord une
# sauvegarde de l'état actuel (backup.sh), et testez la procédure sur un serveur de test.
set -euo pipefail

DB_FILE="${1:?Fichier db-*.dump.gpg requis}"
MEDIA_FILE="${2:-}"
APP_DIR="${APP_DIR:-/opt/leadercaisse}"
BACKUP_PASSPHRASE_FILE="${BACKUP_PASSPHRASE_FILE:-/root/.leadercaisse-backup-pass}"

cd "$APP_DIR"
# shellcheck disable=SC1091
set -a; . ./.env.production; set +a
COMPOSE=(docker compose -f docker-compose.prod.yml --env-file .env.production)
decrypt() { gpg --batch --quiet --decrypt --passphrase-file "$BACKUP_PASSPHRASE_FILE" "$1"; }

read -r -p "Restaurer $DB_FILE dans la base « $POSTGRES_DB » (les données actuelles seront remplacées) ? Tapez RESTAURER : " answer
[ "$answer" = "RESTAURER" ] || { echo "Annulé."; exit 1; }

echo "Arrêt du site pendant la restauration…"
"${COMPOSE[@]}" stop frontend backend

decrypt "$DB_FILE" | "${COMPOSE[@]}" exec -T db pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner

if [ -n "$MEDIA_FILE" ]; then
  "${COMPOSE[@]}" start backend
  decrypt "$MEDIA_FILE" | "${COMPOSE[@]}" exec -T backend tar -C /app -xzf -
fi

"${COMPOSE[@]}" up -d
echo "Restauration terminée. Vérifiez : curl -fsS https://$DOMAIN/api/health/"
