-- Poop Pool schema for Supabase.
-- Run once in the Supabase dashboard: SQL Editor → New query → paste → Run.
-- Safe to re-run: functions and policies are replaced, tables are created if missing.
--
-- Privacy model:
--   * Raw sessions are only readable by their owner.
--   * Pool mates only ever see aggregates, via pool_leaderboard().
--   * Earnings are only uploaded (and shown) when a person turns on share_money.
--   * Salary never leaves the device.

-- ── TABLES ──

create table if not exists public.profiles (
  id           uuid primary key references auth.users on delete cascade,
  display_name text not null default 'Mystery Pooper' check (char_length(display_name) between 1 and 24),
  emoji        text not null default '💩' check (char_length(emoji) between 1 and 8),
  share_money  boolean not null default false,
  created_at   timestamptz not null default now()
);

create table if not exists public.sessions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  local_id   text not null,
  started_at timestamptz not null,
  secs       integer not null check (secs between 5 and 86400),
  earned     numeric(10,2) check (earned >= 0),
  created_at timestamptz not null default now(),
  unique (user_id, local_id)
);
create index if not exists sessions_user_started on public.sessions (user_id, started_at);

create table if not exists public.pools (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 40),
  owner_id    uuid not null default auth.uid() references auth.users on delete cascade,
  invite_code text not null unique,
  created_at  timestamptz not null default now()
);

create table if not exists public.pool_members (
  pool_id   uuid not null references public.pools on delete cascade,
  user_id   uuid not null references auth.users on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (pool_id, user_id)
);
create index if not exists pool_members_user on public.pool_members (user_id);

-- ── HELPERS ──

-- Security definer so policies can check membership without recursing into
-- pool_members' own policy.
create or replace function public.is_pool_member(p_pool uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from pool_members where pool_id = p_pool and user_id = auth.uid());
$$;

create or replace function public.is_pool_mate(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from pool_members a join pool_members b on a.pool_id = b.pool_id
    where a.user_id = auth.uid() and b.user_id = p_user
  );
$$;

-- 6 characters, no easily-confused letters or digits.
-- Bytes come from gen_random_uuid() (a secure random source), not random(), which is
-- predictable and would let someone guess the next invite codes.
create or replace function public.new_invite_code()
returns text language plpgsql volatile set search_path = public as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  code text;
  b bytea;
begin
  loop
    code := '';
    b := uuid_send(gen_random_uuid());
    for i in 1..6 loop
      -- skip the uuid's version/variant bytes (6 and 8), which aren't random
      code := code || substr(alphabet, 1 + get_byte(b, (array[0,1,2,3,4,10])[i]) % length(alphabet), 1);
    end loop;
    exit when not exists (select 1 from pools where invite_code = code);
  end loop;
  return code;
end;
$$;

-- ── ROW LEVEL SECURITY ──

alter table public.profiles     enable row level security;
alter table public.sessions     enable row level security;
alter table public.pools        enable row level security;
alter table public.pool_members enable row level security;

drop policy if exists "profiles: read self and pool mates" on public.profiles;
create policy "profiles: read self and pool mates" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_pool_mate(id));
drop policy if exists "profiles: insert self" on public.profiles;
create policy "profiles: insert self" on public.profiles
  for insert to authenticated with check (id = auth.uid());
drop policy if exists "profiles: update self" on public.profiles;
create policy "profiles: update self" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "sessions: own rows only" on public.sessions;
create policy "sessions: own rows only" on public.sessions
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Pools are created, joined and left through the functions below.
drop policy if exists "pools: members read" on public.pools;
create policy "pools: members read" on public.pools
  for select to authenticated using (public.is_pool_member(id));
drop policy if exists "pools: owner renames" on public.pools;
create policy "pools: owner renames" on public.pools
  for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "pools: owner deletes" on public.pools;
create policy "pools: owner deletes" on public.pools
  for delete to authenticated using (owner_id = auth.uid());

drop policy if exists "pool_members: members read" on public.pool_members;
create policy "pool_members: members read" on public.pool_members
  for select to authenticated using (public.is_pool_member(pool_id));
drop policy if exists "pool_members: leave or owner removes" on public.pool_members;
create policy "pool_members: leave or owner removes" on public.pool_members
  for delete to authenticated using (
    user_id = auth.uid()
    or exists (select 1 from public.pools p where p.id = pool_id and p.owner_id = auth.uid())
  );

-- ── FUNCTIONS CALLED BY THE APP ──

create or replace function public.create_pool(p_name text)
returns public.pools language plpgsql security definer set search_path = public as $$
declare
  pool pools;
begin
  if auth.uid() is null then raise exception 'Log in first'; end if;
  if (select count(*) from pools where owner_id = auth.uid()) >= 10 then
    raise exception 'You already run 10 pools. Calm down.';
  end if;
  insert into pools (name, owner_id, invite_code)
    values (trim(p_name), auth.uid(), new_invite_code())
    returning * into pool;
  insert into pool_members (pool_id, user_id) values (pool.id, auth.uid());
  return pool;
end;
$$;

-- What an invite link shows before joining. Works logged out.
create or replace function public.pool_preview(p_code text)
returns table (pool_id uuid, name text, owner_name text, member_count integer)
language sql stable security definer set search_path = public as $$
  select p.id, p.name, coalesce(pr.display_name, 'A mate'),
         (select count(*)::int from pool_members m where m.pool_id = p.id)
  from pools p left join profiles pr on pr.id = p.owner_id
  where p.invite_code = upper(trim(p_code));
$$;

create or replace function public.join_pool(p_code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  pid uuid;
begin
  if auth.uid() is null then raise exception 'Log in first'; end if;
  select id into pid from pools where invite_code = upper(trim(p_code));
  if pid is null then raise exception 'That invite code has been flushed'; end if;
  if exists (select 1 from pool_members where pool_id = pid and user_id = auth.uid()) then
    return pid;
  end if;
  if (select count(*) from pool_members where pool_id = pid) >= 25 then
    raise exception 'This pool is full (25 max)';
  end if;
  insert into pool_members (pool_id, user_id) values (pid, auth.uid());
  return pid;
end;
$$;

create or replace function public.regenerate_invite_code(p_pool uuid)
returns text language plpgsql security definer set search_path = public as $$
declare
  code text;
begin
  update pools set invite_code = new_invite_code()
    where id = p_pool and owner_id = auth.uid()
    returning invite_code into code;
  if code is null then raise exception 'Only the pool owner can do that'; end if;
  return code;
end;
$$;

-- Ranked by bog time. A single session counts for at most 60 minutes, and
-- earnings only show for people who opted in.
-- Anti-cheat (sessions are written by the phone, so they can be faked): only a
-- person's first 10 bogs of a Sydney day count, a day counts for at most 3 hours,
-- bogs dated in the future don't count, and a bog earns at most A$1,000 an hour.
create or replace function public.pool_leaderboard(p_pool uuid, p_since timestamptz default null)
returns table (
  user_id uuid, display_name text, emoji text,
  total_secs integer, session_count integer, longest_secs integer,
  earned numeric, flagged_count integer, is_me boolean
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_pool_member(p_pool) then raise exception 'Not in this pool'; end if;
  return query
  with counted as (
    select x.user_id, x.secs, x.earned,
           -- bog time left in the day's 3 hours once the earlier bogs are counted
           greatest(0, least(least(x.secs, 3600), 10800 - coalesce(x.before, 0)))::int as day_secs
    from (
      select ss.user_id, ss.secs,
             least(ss.earned, round(ss.secs * 1000 / 3600.0, 2)) as earned,
             row_number() over w as nth,
             sum(least(ss.secs, 3600)) over (w rows between unbounded preceding and 1 preceding) as before
      from sessions ss
      join pool_members pm on pm.user_id = ss.user_id and pm.pool_id = p_pool
      where (p_since is null or ss.started_at >= p_since)
        and ss.started_at <= now() + interval '1 hour'
      window w as (partition by ss.user_id, (ss.started_at at time zone 'Australia/Sydney')::date
                   order by ss.started_at)
    ) x
    where x.nth <= 10
  )
  select m.user_id,
         coalesce(pr.display_name, 'Mystery Pooper'),
         coalesce(pr.emoji, '💩'),
         coalesce(sum(s.day_secs), 0)::int,
         count(s.secs)::int,
         coalesce(max(least(s.secs, 3600)), 0)::int,
         case when coalesce(pr.share_money, false) then coalesce(sum(s.earned), 0) end,
         count(s.secs) filter (where s.secs > 3600)::int,
         m.user_id = auth.uid()
  from pool_members m
  left join profiles pr on pr.id = m.user_id
  left join counted s on s.user_id = m.user_id
  where m.pool_id = p_pool
  group by m.user_id, pr.display_name, pr.emoji, pr.share_money
  order by 4 desc, 5 desc;
end;
$$;

-- Delete account (Profile & Crap → Delete my account). Removes the person's login
-- and, through the cascades, their profile, uploaded bogs, pool spots and unlocks.
-- Pools they own pass to the mate who joined next, so a pool doesn't vanish for
-- everyone else; a pool with nobody left goes with them.
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'Log in first'; end if;
  -- A Stripe subscription that will charge again would keep billing with no account
  -- left to unlock (the cascade deletes the entitlements row). The app hides the
  -- button in this case; this is the server-side backstop for a stale phone.
  if exists (select 1 from entitlements e where e.user_id = me and e.source = 'stripe'
             and e.status in ('active', 'trialing', 'past_due') and e.expires_at > now()) then
    raise exception 'Cancel your Golden Throne subscription first (Manage subscription), then delete your account.';
  end if;
  update pools p set owner_id = (
      select m.user_id from pool_members m
      where m.pool_id = p.id and m.user_id <> me
      order by m.joined_at limit 1)
    where p.owner_id = me
      and exists (select 1 from pool_members m where m.pool_id = p.id and m.user_id <> me);
  delete from auth.users where id = me;
end;
$$;

revoke execute on function public.new_invite_code() from public, anon, authenticated;
grant execute on function public.pool_preview(text) to anon, authenticated;
grant execute on function public.create_pool(text), public.join_pool(text),
  public.regenerate_invite_code(uuid), public.pool_leaderboard(uuid, timestamptz)
  to authenticated;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ── GOLDEN THRONE (arcade unlock) ──
-- One row per person who has unlocked the Bog Arcade. People can read their own
-- row; only server code (the stripe-webhook function, using the service role)
-- writes. Sources: stripe (web), apple / google (store apps, later),
-- founder (signed up before the paywall launched), gift.

create table if not exists public.entitlements (
  user_id    uuid not null references auth.users on delete cascade,
  product    text not null default 'golden_throne',
  source     text not null check (source in ('stripe', 'apple', 'google', 'founder', 'gift')),
  txn_id     text unique,
  created_at timestamptz not null default now(),
  primary key (user_id, product)
);

-- Subscriptions (Nov 2026). Founder and gift rows leave these empty: free forever.
-- For a Stripe subscription, txn_id is the subscription id (sub_…) and the webhook
-- keeps status and expires_at (end of the paid period) up to date on every renewal,
-- cancel or failed payment. The app unlocks while expires_at is in the future.
alter table public.entitlements add column if not exists plan text check (plan in ('monthly', 'yearly'));
alter table public.entitlements add column if not exists status text;
alter table public.entitlements add column if not exists expires_at timestamptz;
alter table public.entitlements add column if not exists stripe_customer_id text;

alter table public.entitlements enable row level security;

drop policy if exists "entitlements: read own" on public.entitlements;
create policy "entitlements: read own" on public.entitlements
  for select to authenticated using (user_id = auth.uid());

-- ── GAME STATS ──
-- Anonymous arcade usage, so we can see which games are popular. The app writes
-- one 'open' row when a game opens (locked = it hit the paywall) and 'time' rows
-- with seconds played. No user or device id. Anyone can insert; nobody can read
-- through the API. Look at it in SQL Editor: select * from game_popularity;

create table if not exists public.game_events (
  id     bigint generated always as identity primary key,
  at     timestamptz not null default now(),
  game   text not null check (game ~ '^[a-z0-9-]{1,30}$'),
  kind   text not null check (kind in ('open', 'time')),
  locked boolean not null default false,
  secs   integer check (secs between 0 and 10800)
);
create index if not exists game_events_at on public.game_events (at);

alter table public.game_events enable row level security;

drop policy if exists "game_events: anyone can add" on public.game_events;
create policy "game_events: anyone can add" on public.game_events
  for insert to anon, authenticated with check (true);
revoke all on public.game_events from anon, authenticated;
grant insert on public.game_events to anon, authenticated;

-- Last 30 days per game, most played first. Change the interval to look further back.
create or replace view public.game_popularity with (security_invoker = true) as
select game,
       count(*) filter (where kind = 'open')                    as opens,
       count(*) filter (where kind = 'open' and locked)         as paywall_hits,
       round(coalesce(sum(secs), 0) / 60.0)::int                as minutes_played,
       round(coalesce(sum(secs), 0) / 60.0
             / nullif(count(*) filter (where kind = 'open' and not locked), 0), 1) as avg_minutes_per_play
from public.game_events
where at > now() - interval '30 days'
group by game
order by minutes_played desc, opens desc;
revoke all on public.game_popularity from anon, authenticated;

-- Stats page (stats.html): only people listed in stats_admins can read the numbers.
-- Add someone: insert into stats_admins select id from auth.users where email = '…';
create table if not exists public.stats_admins (
  user_id uuid primary key references auth.users on delete cascade
);
alter table public.stats_admins enable row level security;
revoke all on public.stats_admins from anon, authenticated;

-- One row per day per game. Days are Sydney days.
create or replace function public.game_stats(p_days int default 30)
returns table (day date, game text, opens int, paywall_hits int, secs int)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not exists (select 1 from stats_admins where user_id = auth.uid()) then
    raise exception 'not allowed';
  end if;
  return query
  select (e.at at time zone 'Australia/Sydney')::date,
         e.game,
         (count(*) filter (where e.kind = 'open'))::int,
         (count(*) filter (where e.kind = 'open' and e.locked))::int,
         coalesce(sum(e.secs), 0)::int
  from game_events e
  where e.at > now() - make_interval(days => least(greatest(p_days, 1), 365))
  group by 1, 2
  order by 1, 2;
end;
$$;
revoke execute on function public.game_stats(int) from public, anon;
grant execute on function public.game_stats(int) to authenticated;

-- Founders and sales for the stats page. Same stats_admins gate as game_stats().
-- Accounts = people with a profile (same rule as the founder SQL in README.md).
-- Founders: before the cut-off, how many signed up so far (eligible); after it,
-- how many founder unlocks exist (granted). Subscribers = Stripe/store rows made
-- since the paywall went live, so test purchases from before then don't count.
create or replace function public.account_stats(p_days int default 30)
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  founder_cutoff constant timestamptz := '2026-11-02T00:00:00+11:00'; -- FOUNDER_CUTOFF in app.js
  launch constant timestamptz := '2027-01-04T00:00:00+11:00';         -- PAYWALL_FROM in app.js
  since timestamptz := now() - make_interval(days => least(greatest(p_days, 1), 365));
begin
  if not exists (select 1 from stats_admins where user_id = auth.uid()) then
    raise exception 'not allowed';
  end if;
  return (
    with acc as (select u.created_at from profiles p join auth.users u on u.id = p.id),
         paid as (select created_at, plan, expires_at from entitlements
                  where source in ('stripe', 'apple', 'google') and created_at >= launch),
         active as (select plan from paid where expires_at > now())
    select jsonb_build_object(
      'founder_cutoff', founder_cutoff,
      'launch', launch,
      'accounts', (select count(*) from acc),
      'founders_eligible', (select count(*) from acc where created_at < founder_cutoff),
      'founders_granted', (select count(*) from entitlements where source = 'founder'),
      'signups_since_launch', (select count(*) from acc where created_at >= launch),
      'paid', (select count(*) from paid),
      'active_monthly', (select count(*) from active where plan = 'monthly'),
      'active_yearly', (select count(*) from active where plan = 'yearly'),
      'lapsed', (select count(*) from paid where expires_at <= now()),
      'paywall_hits_since_launch', (select count(*) from game_events
                                    where kind = 'open' and locked and at >= launch),
      'daily', coalesce((
        select jsonb_agg(jsonb_build_object('day', day, 'signups', signups, 'paid', paid) order by day)
        from (select day, sum(s)::int as signups, sum(b)::int as paid from (
                select (created_at at time zone 'Australia/Sydney')::date as day, 1 as s, 0 as b from acc where created_at > since
                union all
                select (created_at at time zone 'Australia/Sydney')::date, 0, 1 from paid where created_at > since
              ) x group by day) d), '[]'::jsonb)
    ));
end;
$$;
revoke execute on function public.account_stats(int) from public, anon;
grant execute on function public.account_stats(int) to authenticated;

-- ── LOCKDOWN (Oct 2026 security audit) ──
-- Supabase grants every table and function to anon (signed out) and authenticated
-- (signed in) by default, and lets RLS sort it out. Trim those grants down to what
-- the app actually uses, so a missing or loose policy can't open anything up.

-- Signed-out visitors never touch these tables directly (invites use pool_preview()).
revoke all on public.profiles, public.sessions, public.pools, public.pool_members, public.entitlements from anon;
revoke truncate, references, trigger on public.profiles, public.sessions, public.pools, public.pool_members, public.entitlements from authenticated;

-- Profiles: created_at decides who is a Founding Flusher, so nobody can set it.
revoke insert, update, delete on public.profiles from authenticated;
grant insert (id, display_name, emoji, share_money), update (id, display_name, emoji, share_money)
  on public.profiles to authenticated;

-- Pools are created and joined through create_pool() / join_pool(); owners can only rename.
revoke insert, update on public.pools from authenticated;
grant update (name) on public.pools to authenticated;
revoke insert, update on public.pool_members from authenticated;

-- Only the Stripe webhook (service role) writes unlocks.
revoke insert, update, delete on public.entitlements from authenticated;

-- Game stats: `at` comes from the server clock, so rows can't be backdated.
revoke insert on public.game_events from anon, authenticated;
grant insert (game, kind, locked, secs) on public.game_events to anon, authenticated;

-- Functions are executable by everyone unless revoked. Signed out only needs pool_preview().
revoke execute on function public.create_pool(text), public.join_pool(text),
  public.regenerate_invite_code(uuid), public.pool_leaderboard(uuid, timestamptz),
  public.is_pool_member(uuid), public.is_pool_mate(uuid) from public, anon;
grant execute on function public.create_pool(text), public.join_pool(text),
  public.regenerate_invite_code(uuid), public.pool_leaderboard(uuid, timestamptz),
  public.is_pool_member(uuid), public.is_pool_mate(uuid) to authenticated;
