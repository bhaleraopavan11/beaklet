#!/bin/sh
# Restores a backup made by backup.sh. This REPLACES the current database.
#   sh scripts/restore.sh backups/db-….archive.gz [backups/uploads-….tar.gz]
set -eu
cd "$(dirname "$0")/.."
db="${1:?give the database archive}"
uploads="${2:-}"
for file in "$db" ${uploads:+"$uploads"}; do
  [ -f "$file" ] || { echo "No such file: $file" >&2; exit 1; }
  gzip -t "$file"
done

printf 'This replaces the current database with %s. Type RESTORE to continue: ' "$db"
read -r answer
[ "$answer" = "RESTORE" ] || { echo "Nothing changed."; exit 1; }

docker compose stop app
docker compose exec -T mongo mongorestore --archive --gzip --drop --nsInclude='beaklet.*' < "$db"
if [ -n "$uploads" ]; then
  docker compose run --rm --no-deps -T --entrypoint tar app -xzf - -C /data/uploads < "$uploads"
fi
docker compose start app
echo "Restored. Check orders, customers and a return photo before taking orders again."
