#!/usr/bin/env bash
# Restores a dump folder into a throwaway Supabase Postgres container, re-applies the
# repo's schema.sql (the dump alone leaves anon/authenticated with the image's wide
# default grants) and checks the row counts and access rules match.
set -euo pipefail
dir="${1:?dump folder}"
here="$(cd "$(dirname "$0")" && pwd)"
PG_IMAGE="${PG_IMAGE:-supabase/postgres:17.12.0.002}"
name="gi-restore-check-$$"
docker run -d --rm --name "$name" -e POSTGRES_PASSWORD=check "$PG_IMAGE" >/dev/null
trap 'docker rm -f "$name" >/dev/null 2>&1 || true' EXIT
for i in $(seq 1 60); do docker exec "$name" pg_isready -U postgres -h localhost -q && break; sleep 2; done
sleep 5 # the image runs its own setup scripts once it's up
q() { docker exec -i -e PGPASSWORD=check "$name" psql -h localhost -U supabase_admin -d postgres -q -v ON_ERROR_STOP=1 "$@"; }
# Swap the image's auth tables for the live layout, then the documented restore
q -c 'set client_min_messages = warning; drop schema auth cascade' >/dev/null
q < "$dir/auth-schema.sql" >/dev/null
# A bare image also lacks Supabase's storage/realtime/vault tables (a real Supabase project
# has them), so the check loads only the auth and public data, which is what matters here.
awk '
  inblock { if (keep) print; if ($0 == "\\.") inblock = 0; next }
  /^COPY "/ { split($2, a, "\""); keep = (a[2] == "auth" || a[2] == "public"); inblock = 1; if (keep) print; next }
  /pg_catalog\.setval/ { if ($0 ~ /setval\(.("auth"|"public")\./) print; next }
  /^(SET|SELECT pg_catalog.set_config)/ { print }
' "$dir/data.sql" > "$dir/data.check.sql"
cat "$dir/roles.sql" "$dir/schema.sql" <(echo 'SET session_replication_role = replica;') "$dir/data.check.sql" \
  | q --single-transaction >/dev/null
q < "$here/../schema.sql" >/dev/null
q -tA < "$here/counts.sql" > "$dir/counts.restored.txt"
# Compare quietly: run logs on a public repo are public
cmp -s "$dir/counts.txt" "$dir/counts.restored.txt" || { echo "Restored row counts differ from live"; exit 1; }
locked=$(q -tA -c "select has_table_privilege('anon','public.entitlements','select') or has_table_privilege('authenticated','public.entitlements','insert') or has_table_privilege('anon','public.sessions','select')")
[ "$locked" = "f" ] || { echo "Restored database is not locked down"; exit 1; }
echo "Restore check passed"
