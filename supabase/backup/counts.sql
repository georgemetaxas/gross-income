-- Rows that matter, in a fixed order. The restore check compares these.
select 'auth.users=' || count(*) from auth.users;
select 'entitlements=' || count(*) from public.entitlements;
select 'profiles=' || count(*) from public.profiles;
select 'pools=' || count(*) from public.pools;
select 'pool_members=' || count(*) from public.pool_members;
select 'sessions=' || count(*) from public.sessions;
select 'game_events=' || count(*) from public.game_events;
select 'stats_admins=' || count(*) from public.stats_admins;
