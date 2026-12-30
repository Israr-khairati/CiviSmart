#!/usr/bin/env bash
# Back up the database and uploaded photos of the Docker Compose stack into one encrypted file.
#   BACKUP_PASSPHRASE_FILE=/root/backup.key ops/backup.sh /var/backups/civismart
# Copy the result to another place: a backup on the same server is lost together with the server.
set -euo pipefail
cd "$(dirname "$0")/.."

target="${1:?Usage: ops/backup.sh <folder>}"
: "${BACKUP_PASSPHRASE_FILE:?Set BACKUP_PASSPHRASE_FILE to a file that holds the backup password}"
keep_days="${BACKUP_KEEP_DAYS:-30}"
umask 077
mkdir -p "$target"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

docker compose exec -T mongo sh -c \
  'mongodump --quiet --archive --gzip --db civismart -u root -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin' \
  > "$work/database.gz"
docker compose exec -T backend tar -C /app/uploads -cf - . > "$work/uploads.tar"

file="$target/civismart-$(date -u +%Y%m%dT%H%M%SZ).tar.enc"
tar -C "$work" -cf - database.gz uploads.tar |
  openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -salt -pass "file:$BACKUP_PASSPHRASE_FILE" -out "$file.part"
mv "$file.part" "$file"
find "$target" -name 'civismart-*.tar.enc' -mtime "+$keep_days" -delete
echo "Saved $file"
