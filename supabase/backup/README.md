# Database backups

Every night at 3 am Melbourne, `.github/workflows/db-backup.yml`:

1. dumps the live Supabase database (`dump.sh`: logins, profiles, pools, bogs, unlocks, game stats),
2. encrypts it with `BACKUP_PASSPHRASE` and uploads it to the private R2 bucket
   `gross-income-backups-au` (Cloudflare → R2). `daily/` copies are kept 30 days, the 1st of
   each month is also kept in `monthly/` for a year,
3. downloads that copy again, restores it into a throwaway Supabase Postgres and checks the
   row counts and access rules match (`verify.sh`). A red run means the backup can't be trusted:
   GitHub emails you.

The file holds email addresses, so it never goes in this repo (it's public) and is useless
without the passphrase. Keep the passphrase in your password manager: no passphrase, no restore.

## Secrets (GitHub → Settings → Secrets and variables → Actions)

| Secret | Where from |
| --- | --- |
| `SUPABASE_DB_URL` | Supabase → Connect → **Session pooler** URI, with the database password filled in |
| `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | Cloudflare → R2 → Manage API tokens → Object Read & Write, only `gross-income-backups-au` |
| `BACKUP_PASSPHRASE` | A long random passphrase. Save it in your password manager first. |

GitHub turns off scheduled runs after 60 days with no commits to the repo. If that happens,
Actions → Nightly database backup → Enable.

## Restore

Needs: the passphrase, `gpg`, `psql` and the Supabase CLI (`brew install gnupg libpq supabase/tap/supabase`).

1. Download a backup from Cloudflare → R2 → `gross-income-backups-au` (`daily/2026-12-24.tar.gz.gpg`).
2. Unlock it: `gpg --decrypt daily-file.tar.gz.gpg | tar -xzf -` (asks for the passphrase) → a `dump/` folder.
3. Pick the target:
   - **Same project, data lost or damaged:** restoring over live data clashes, so first restore
     into a new project (below) and copy across what you need, or ask Claude to work out the SQL.
   - **New Supabase project** (old one gone): create it in Sydney, then from this repo's folder run
     ```
     psql --single-transaction -v ON_ERROR_STOP=1 \
       -f dump/roles.sql -f dump/schema.sql \
       -c 'SET session_replication_role = replica' -f dump/data.sql \
       -d "<new project's session pooler URI>"
     psql -v ON_ERROR_STOP=1 -f supabase/schema.sql -d "<same URI>"
     ```
     The second command matters: a restore alone leaves the tables open to the public API's
     default grants, and `schema.sql` locks them back down.
4. New project only: point the app at it (`SUPABASE_URL` / key in `app.js` and `stats.js`, CSP
   hosts in `_headers`), redeploy the two edge functions, set their secrets again, move the
   Stripe webhook URL, re-paste the login email templates, SMTP and Turnstile settings
   (see `../README.md`). Accounts carry over (same user ids, unlocks and bogs), but everyone has to sign in
   again with an email code, because the new project signs logins with a new key.
