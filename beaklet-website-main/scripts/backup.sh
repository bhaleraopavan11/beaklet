#!/bin/sh
# Backs up the database and uploaded photos of the Docker Compose setup.
#   sh scripts/backup.sh [folder]        (default: ./backups)
# The files hold customers' personal data: keep them private and copy them off the server.
set -eu
cd "$(dirname "$0")/.."
umask 077
dir="${1:-backups}"
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$dir"
db="$dir/db-$stamp.archive.gz"
uploads="$dir/uploads-$stamp.tar.gz"

docker compose exec -T mongo mongodump --db=beaklet --archive --gzip > "$db"
docker compose exec -T app tar -czf - -C /data/uploads . > "$uploads"
gzip -t "$db" "$uploads"
echo "Backed up: $db and $uploads"
