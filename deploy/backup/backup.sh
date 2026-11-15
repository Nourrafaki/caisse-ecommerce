#!/usr/bin/env bash
# Sauvegarde chiffrée de Leader Caisse : base PostgreSQL + images produits.
#
# - Dump PostgreSQL au format personnalisé (pg_dump -Fc) et archive des médias.
# - Chiffrement symétrique AES-256 (gpg) avec la phrase secrète de BACKUP_PASSPHRASE_FILE.
# - Copie vers un stockage externe avec rclone (remote configuré par `rclone config`).
# - Rotation locale : BACKUP_KEEP_DAYS jours.
#
# Planification (crontab -e de l'utilisateur de déploiement), tous les jours à 3 h :
#   0 3 * * * /opt/leadercaisse/deploy/backup/backup.sh >> /var/log/leadercaisse-backup.log 2>&1
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/leadercaisse}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/leadercaisse}"
BACKUP_PASSPHRASE_FILE="${BACKUP_PASSPHRASE_FILE:-/root/.leadercaisse-backup-pass}"
RCLONE_REMOTE="${RCLONE_REMOTE:-}"            # ex. b2:leadercaisse-sauvegardes
BACKUP_KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"

cd "$APP_DIR"
# Lecture des seules variables utiles. Le fichier n'est pas « sourcé » : certaines valeurs
# (ex. DEFAULT_FROM_EMAIL=Leader Caisse <…>) ne sont pas du shell valide et arrêteraient le script.
env_value() { grep -E "^$1=" .env.production | tail -n 1 | cut -d= -f2- | sed -e "s/^[\"']//" -e "s/[\"']$//"; }
POSTGRES_USER="$(env_value POSTGRES_USER)"
POSTGRES_DB="$(env_value POSTGRES_DB)"
[ -n "$POSTGRES_USER" ] && [ -n "$POSTGRES_DB" ] || { echo "POSTGRES_USER / POSTGRES_DB absents de .env.production" >&2; exit 1; }

[ -r "$BACKUP_PASSPHRASE_FILE" ] || { echo "Phrase secrète introuvable : $BACKUP_PASSPHRASE_FILE" >&2; exit 1; }
mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"

STAMP="$(date +%Y%m%d-%H%M%S)"
COMPOSE=(docker compose -f docker-compose.prod.yml --env-file .env.production)
encrypt() { gpg --batch --yes --symmetric --cipher-algo AES256 --passphrase-file "$BACKUP_PASSPHRASE_FILE" -o "$1"; }

echo "[$(date -Is)] Sauvegarde $STAMP"
"${COMPOSE[@]}" exec -T db pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc | encrypt "$BACKUP_DIR/db-$STAMP.dump.gpg"
"${COMPOSE[@]}" exec -T backend tar -C /app -czf - media | encrypt "$BACKUP_DIR/media-$STAMP.tar.gz.gpg"

# Contrôle : le fichier se déchiffre et le dump est lisible.
gpg --batch --quiet --decrypt --passphrase-file "$BACKUP_PASSPHRASE_FILE" "$BACKUP_DIR/db-$STAMP.dump.gpg" \
  | "${COMPOSE[@]}" exec -T db pg_restore --list > /dev/null
echo "Dump vérifié : $(du -h "$BACKUP_DIR/db-$STAMP.dump.gpg" | cut -f1)"

if [ -n "$RCLONE_REMOTE" ]; then
  rclone copy "$BACKUP_DIR" "$RCLONE_REMOTE" --include "*-$STAMP.*"
  echo "Copie externe : $RCLONE_REMOTE"
else
  echo "ATTENTION : RCLONE_REMOTE non défini, sauvegarde uniquement locale." >&2
fi

find "$BACKUP_DIR" -name "*.gpg" -mtime +"$BACKUP_KEEP_DAYS" -delete
echo "[$(date -Is)] Terminé"
