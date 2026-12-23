#!/usr/bin/env bash
# Dumps the live Supabase database into ./dump (roles, schema, data, plus the auth
# tables' own layout for the restore check) and writes row counts to compare against.
# Needs: SUPABASE_DB_URL (session pooler URL), the supabase CLI and docker.
set -euo pipefail
: "${SUPABASE_DB_URL:?set SUPABASE_DB_URL}"
# A secret pasted with a trailing newline breaks pg_dump ("database "postgres\n" does not exist")
SUPABASE_DB_URL="$(printf %s "$SUPABASE_DB_URL" | tr -d '\r\n\t ')"
PG_IMAGE="${PG_IMAGE:-supabase/postgres:17.12.0.002}"
out="${1:-dump}"
mkdir -p "$out"
supabase db dump --db-url "$SUPABASE_DB_URL" -f "$out/roles.sql" --role-only
supabase db dump --db-url "$SUPABASE_DB_URL" -f "$out/schema.sql"
supabase db dump --db-url "$SUPABASE_DB_URL" -f "$out/data.sql" --use-copy --data-only
# Only for the restore check: a bare Postgres image has an older auth.users than Supabase
docker run --rm --network host "$PG_IMAGE" \
  pg_dump "$SUPABASE_DB_URL" --schema-only --schema=auth --no-privileges > "$out/auth-schema.sql"
docker run --rm --network host -i "$PG_IMAGE" psql "$SUPABASE_DB_URL" -tA -v ON_ERROR_STOP=1 \
  < "$(dirname "$0")/counts.sql" > "$out/counts.txt"
# A dump without logins or unlocks is not a backup
grep -q '^COPY "auth"."users"' "$out/data.sql"
grep -q '^COPY "public"."entitlements"' "$out/data.sql"
echo "Dump OK" # no numbers: run logs on a public repo are public
