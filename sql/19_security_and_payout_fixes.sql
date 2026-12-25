-- Security, visibility and payout fixes.
-- Run this in your Supabase SQL Editor after 18_add_courses_table.sql.
-- Safe to run more than once. It runs in one transaction: if any step fails, nothing changes.
--
-- What it does:
--   1. Resets every RLS policy on the app's tables to the set defined here. Postgres combines
--      policies with OR, so a leftover "view all" policy from an older script would otherwise
--      cancel the stricter ones. Each dropped policy is listed as a NOTICE.
--   2. Lets everyone in a round see all of its players (before, only the creator could).
--   3. Hides email, phone, GHIN and notes from people you have never shared a round with.
--   4. Stops users creating rounds in someone else's name.
--   5. Lets only the round's creator close it.
--   6. Makes payouts balance to the cent.
--
-- Rounds that are already closed keep their old payouts until someone closes them again.

begin;

-- ---------------------------------------------------------------------------
-- 1. Clear existing policies on the app's tables
-- ---------------------------------------------------------------------------
do $$
declare
  p record;
begin
  for p in
    select tablename, policyname from pg_policies
    where schemaname = 'public'
      and tablename in ('profiles', 'rounds', 'round_players', 'scores', 'round_categories',
                        'round_results', 'points_ledger', 'courses')
  loop
    raise notice 'dropping policy "%" on %', p.policyname, p.tablename;
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

alter table profiles enable row level security;
alter table rounds enable row level security;
alter table round_players enable row level security;
alter table scores enable row level security;
alter table round_categories enable row level security;
alter table round_results enable row level security;
alter table points_ledger enable row level security;
alter table courses enable row level security;

-- ---------------------------------------------------------------------------
-- 2. Helpers. SECURITY DEFINER so they can read rounds/round_players without
--    re-triggering the policies that call them.
-- ---------------------------------------------------------------------------
create or replace function is_round_user(p_round uuid) returns boolean as $$
  select exists (
    select 1 from public.round_players rp
    where rp.round_id = p_round and rp.player_id = auth.uid()
  ) or exists (
    select 1 from public.rounds r where r.id = p_round and r.created_by = auth.uid()
  );
$$ language sql stable security definer set search_path = '';

create or replace function is_round_creator(p_round uuid) returns boolean as $$
  select exists (
    select 1 from public.rounds r where r.id = p_round and r.created_by = auth.uid()
  );
$$ language sql stable security definer set search_path = '';

-- ---------------------------------------------------------------------------
-- 3. Policies
-- ---------------------------------------------------------------------------
create policy "profiles_select_authenticated" on profiles
  for select to authenticated using (true);  -- columns are limited in step 4
create policy "profiles_insert_own" on profiles
  for insert to authenticated with check (id = auth.uid());
create policy "profiles_update_own" on profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy "rounds_select_involved" on rounds
  for select to authenticated using (created_by = auth.uid() or is_round_user(id));
create policy "rounds_insert_own" on rounds
  for insert to authenticated with check (created_by = auth.uid());
create policy "rounds_update_creator" on rounds
  for update to authenticated using (created_by = auth.uid()) with check (created_by = auth.uid());

create policy "rp_select_involved" on round_players
  for select to authenticated using (is_round_user(round_id));
create policy "rp_insert_creator" on round_players
  for insert to authenticated with check (is_round_creator(round_id));
create policy "rp_delete_creator" on round_players
  for delete to authenticated using (is_round_creator(round_id));

create policy "scores_select_involved" on scores
  for select to authenticated using (is_round_user(round_id));
create policy "scores_write_self_or_creator" on scores
  for all to authenticated
  using (is_round_user(round_id) and (player_id = auth.uid() or is_round_creator(round_id)))
  with check (is_round_user(round_id) and (player_id = auth.uid() or is_round_creator(round_id)));

create policy "cat_select_involved" on round_categories
  for select to authenticated using (is_round_user(round_id));
create policy "cat_update_creator" on round_categories
  for update to authenticated using (is_round_creator(round_id)) with check (is_round_creator(round_id));

create policy "res_select_involved" on round_results
  for select to authenticated using (is_round_user(round_id));
create policy "res_write_creator" on round_results
  for all to authenticated using (is_round_creator(round_id)) with check (is_round_creator(round_id));

-- The ledger is written only by close_round().
create policy "ledger_select_involved" on points_ledger
  for select to authenticated using (is_round_user(round_id));

create policy "courses_select_authenticated" on courses
  for select to authenticated using (true);
create policy "courses_insert_authenticated" on courses
  for insert to authenticated with check (true);

-- Table access for signed-in users. Older Supabase projects granted this automatically;
-- newer ones need it spelled out. The policies above still decide which rows are allowed.
grant usage on schema public to authenticated;
grant insert, update on profiles to authenticated;  -- reading is limited in step 4
grant select, insert, update on rounds to authenticated;
grant select, insert, delete on round_players to authenticated;
grant select, insert, update, delete on scores, round_results to authenticated;
grant select, update on round_categories to authenticated;
grant select on points_ledger to authenticated;
grant select, insert on courses to authenticated;
grant execute on function is_round_user(uuid), is_round_creator(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Contact details. Everyone signed in can read names and handicaps (needed to
--    pick golfers). The other columns come only through list_players().
--    If you add a column to profiles that everyone may read, grant it here too.
-- ---------------------------------------------------------------------------
revoke select on profiles from anon, authenticated;
grant select (id, display_name, handicap_index, profile_picture_url, created_at)
  on profiles to authenticated;

create or replace function list_players()
returns table (
  id uuid,
  display_name text,
  handicap_index numeric,
  profile_picture_url text,
  email text,
  phone text,
  ghin_number text,
  notes text,
  contact_visible boolean
) as $$
  with my_rounds as (
    select rp.round_id from public.round_players rp where rp.player_id = auth.uid()
    union
    select r.id from public.rounds r where r.created_by = auth.uid()
  ),
  known as (
    select auth.uid() as player_id
    union
    select rp.player_id from public.round_players rp join my_rounds m on m.round_id = rp.round_id
    union
    select r.created_by from public.rounds r join my_rounds m on m.round_id = r.id
  )
  select
    p.id, p.display_name, p.handicap_index, p.profile_picture_url,
    case when k.player_id is not null then p.email end,
    case when k.player_id is not null then p.phone end,
    case when k.player_id is not null then p.ghin_number end,
    case when k.player_id is not null then p.notes end,
    k.player_id is not null
  from public.profiles p
  left join known k on k.player_id = p.id
  where auth.uid() is not null
  order by p.display_name;
$$ language sql stable security definer set search_path = '';

revoke all on function list_players() from public, anon;
grant execute on function list_players() to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Payouts. Each loser pays $5 per bet and the winners split it to the cent.
--    When it doesn't divide evenly the spare cents go one each to some of the
--    winners, chosen per round and bet so it isn't always the same person.
-- ---------------------------------------------------------------------------
alter table points_ledger alter column points type numeric(8,2);

drop function if exists close_round(uuid);

create function close_round(p_round uuid)
returns table(out_player_id uuid, out_points numeric, out_reason text) as $$
begin
  if not public.is_round_creator(p_round) then
    raise exception 'Only the person who created this round can close it';
  end if;

  if (select count(*) from public.round_players rp where rp.round_id = p_round) < 2 then
    raise exception 'Round must have at least 2 players';
  end if;

  delete from public.points_ledger pl where pl.round_id = p_round;

  -- Joining to round_players ignores results left behind by a removed golfer.
  with entries as (
    select rc.category, rp.player_id, (rr.player_id is not null) as won
    from public.round_categories rc
    join public.round_players rp on rp.round_id = rc.round_id
    left join public.round_results rr
      on rr.round_id = rc.round_id and rr.category = rc.category and rr.player_id = rp.player_id
    where rc.round_id = p_round and rc.active
  ),
  counted as (
    select e.*,
      count(*) filter (where e.won) over (partition by e.category) as winners,
      500 * count(*) filter (where not e.won) over (partition by e.category) as pot_cents,
      row_number() over (
        partition by e.category, e.won
        order by md5(p_round::text || e.category::text || e.player_id::text)
      ) as place
    from entries e
  )
  insert into public.points_ledger(round_id, player_id, points, reason)
  select
    p_round,
    c.player_id,
    case
      when c.won then
        (c.pot_cents / c.winners + case when c.place <= c.pot_cents % c.winners then 1 else 0 end) / 100.0
      else -5
    end,
    case when c.won then 'won:' else 'lost:' end || c.category::text
  from counted c
  where c.winners > 0;

  return query
    select pl.player_id, sum(pl.points), 'total'::text
    from public.points_ledger pl
    where pl.round_id = p_round
    group by pl.player_id
    order by sum(pl.points) desc;
end;
$$ language plpgsql security definer set search_path = '';

revoke all on function close_round(uuid) from public, anon;
grant execute on function close_round(uuid) to authenticated;

commit;

-- Make the API pick up the new function straight away.
notify pgrst, 'reload schema';
