#!/usr/bin/env bash
# Restore a file made by ops/backup.sh. This REPLACES the current database and adds back the photos.
#   BACKUP_PASSPHRASE_FILE=/root/backup.key ops/restore.sh <file> --replace
set -euo pipefail

file="$(realpath "${1:?Usage: ops/restore.sh <file> --replace}")"
cd "$(dirname "$0")/.."
: "${BACKUP_PASSPHRASE_FILE:?Set BACKUP_PASSPHRASE_FILE to the file that holds the backup password}"
if [ "${2:-}" != "--replace" ]; then
  echo "This replaces the current database. Add --replace to confirm." >&2
  exit 1
fi
umask 077
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -pass "file:$BACKUP_PASSPHRASE_FILE" -in "$file" | tar -C "$work" -xf -
docker compose exec -T mongo sh -c \
  'mongorestore --quiet --archive --gzip --drop -u root -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin' \
  < "$work/database.gz"
docker compose exec -T backend tar -C /app/uploads -xf - < "$work/uploads.tar"
echo "Restored $(basename "$file"). Check that you can sign in and that report photos open."
