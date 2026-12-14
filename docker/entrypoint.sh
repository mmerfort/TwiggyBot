#!/bin/sh
# Container entrypoint: restore the SQLite DB from the Litestream replica, sync the schema, then run the bot
# under `litestream replicate` so every change is streamed to the replica.
#
# Required environment:
#   LITESTREAM_REPLICA_URL  e.g. s3://bucket/twiggy.db (or file:///path for local testing)
# Optional:
#   DB_PATH                 local database file (default /data/twiggy.db)
#   ALLOW_EMPTY_DB=true     start with a fresh database when no replica exists (first-time setup only)
set -eu

: "${LITESTREAM_REPLICA_URL:?LITESTREAM_REPLICA_URL must be set}"
DB_PATH="${DB_PATH:-/data/twiggy.db}"
export DB_PATH
CONFIG=/app/docker/litestream.yml

echo "Restoring ${DB_PATH} from ${LITESTREAM_REPLICA_URL} (if a replica exists)"
litestream restore -config "$CONFIG" -if-db-not-exists -if-replica-exists -integrity-check quick "$DB_PATH"

# Guard against silently starting with an empty database because of a misconfigured or empty bucket.
if [ ! -s "$DB_PATH" ] && [ "${ALLOW_EMPTY_DB:-false}" != "true" ]; then
  echo "No database at ${DB_PATH} and no replica at ${LITESTREAM_REPLICA_URL}." >&2
  echo "Refusing to start with an empty database. Set ALLOW_EMPTY_DB=true to bootstrap a new one." >&2
  exit 1
fi

# Apply schema changes from prisma/schema.prisma. Without --accept-data-loss this fails instead of dropping data.
/app/node_modules/.bin/prisma db push

# Litestream needs WAL mode
node -e "const D=require('better-sqlite3'); const db=new D(process.env.DB_PATH); console.log('journal_mode:', db.pragma('journal_mode = WAL', { simple: true })); db.close()"

exec litestream replicate -config "$CONFIG" -exec "node build/main.js"
