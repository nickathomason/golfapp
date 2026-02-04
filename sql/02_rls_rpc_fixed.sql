-- Enable RLS
alter table profiles enable row level security;
alter table rounds enable row level security;
alter table round_players enable row level security;
alter table scores enable row level security;
alter table round_categories enable row level security;
alter table round_results enable row level security;
alter table points_ledger enable row level security;

-- Helper: is current user in round?
create or replace function is_round_user(p_round uuid) returns boolean as $$
  select exists (
    select 1 from round_players rp
    where rp.round_id = p_round and rp.player_id = auth.uid()
  ) or exists (
    select 1 from rounds r where r.id = p_round and r.created_by = auth.uid()
  );
$$ language sql stable;

-- PROFILES policies (drop any existing first)
drop policy if exists "profiles_select_self" on profiles;
drop policy if exists "profiles_upsert_self" on profiles;
drop policy if exists "Enable read access for users based on user_id" on profiles;
drop policy if exists "Enable insert for users based on user_id" on profiles;
drop policy if exists "Enable update for users based on user_id" on profiles;

create policy "profiles_select_self" on profiles
  for select using (id = auth.uid());
create policy "profiles_upsert_self" on profiles
  for all using (id = auth.uid()) with check (id = auth.uid());

-- ROUNDS (drop existing first)
drop policy if exists "rounds_select_participants" on rounds;
drop policy if exists "rounds_insert_auth" on rounds;
drop policy if exists "rounds_update_creator" on rounds;

create policy "rounds_select_participants" on rounds
  for select using (is_round_user(id));
create policy "rounds_insert_auth" on rounds
  for insert with check (auth.uid() is not null);
create policy "rounds_update_creator" on rounds
  for update using (created_by = auth.uid());

-- ROUND_PLAYERS (drop existing first)
drop policy if exists "rp_select" on round_players;
drop policy if exists "rp_insert_creator_or_self" on round_players;
drop policy if exists "rp_delete_creator" on round_players;

create policy "rp_select" on round_players
  for select using (is_round_user(round_id));
create policy "rp_insert_creator_or_self" on round_players
  for insert with check (
    auth.uid() is not null and (
      exists (select 1 from rounds r where r.id = round_id and r.created_by = auth.uid())
      or player_id = auth.uid()
    )
  );
create policy "rp_delete_creator" on round_players
  for delete using (
    exists (select 1 from rounds r where r.id = round_id and r.created_by = auth.uid())
  );

-- SCORES (drop existing first)
drop policy if exists "scores_select" on scores;
drop policy if exists "scores_upsert_self_or_creator" on scores;

create policy "scores_select" on scores
  for select using (is_round_user(round_id));
create policy "scores_upsert_self_or_creator" on scores
  for all using (
    is_round_user(round_id) and (
      player_id = auth.uid() or exists (select 1 from rounds r where r.id = round_id and r.created_by = auth.uid())
    )
  ) with check (
    is_round_user(round_id) and (
      player_id = auth.uid() or exists (select 1 from rounds r where r.id = round_id and r.created_by = auth.uid())
    )
  );

-- CATEGORIES/RESULTS (drop existing first)
drop policy if exists "cat_select" on round_categories;
drop policy if exists "cat_update_creator" on round_categories;
drop policy if exists "res_select" on round_results;
drop policy if exists "res_upsert_creator" on round_results;

create policy "cat_select" on round_categories for select using (is_round_user(round_id));
create policy "cat_update_creator" on round_categories for update using (
  exists (select 1 from rounds r where r.id = round_id and r.created_by = auth.uid())
);
create policy "res_select" on round_results for select using (is_round_user(round_id));
create policy "res_upsert_creator" on round_results for all using (
  exists (select 1 from rounds r where r.id = round_id and r.created_by = auth.uid())
) with check (
  exists (select 1 from rounds r where r.id = round_id and r.created_by = auth.uid())
);

-- LEDGER read (drop existing first)
drop policy if exists "ledger_select_participants" on points_ledger;

create policy "ledger_select_participants" on points_ledger
  for select using (is_round_user(round_id));

-- RPC: close_round
create or replace function close_round(p_round uuid)
returns table(player_id uuid, points numeric, reason text) as $$
DECLARE
  v_players int;
  v_pot numeric;
  v_total_active numeric;
BEGIN
  -- Ensure there are 2–4 players
  select count(*) into v_players from round_players where round_id = p_round;
  if v_players < 2 or v_players > 4 then
    raise exception 'Round must have 2–4 players';
  end if;

  -- Compute pot
  v_pot := v_players * 5.0;

  -- Sum active weights
  select coalesce(sum(weight_pct),0) into v_total_active
  from round_categories where round_id = p_round and active = true;

  if v_total_active = 0 then
    raise exception 'No active categories to allocate';
  end if;

  -- Remove prior allocations (antes remain)
  delete from points_ledger where round_id = p_round and reason like 'alloc:%';

  -- Allocate per active category; split across winners (ties)
  insert into points_ledger(round_id, player_id, points, reason)
  select
    p_round as round_id,
    rr.player_id,
    round((v_pot * (rc.weight_pct / v_total_active)) / nullif(cnt.c,0), 1) as points,
    'alloc:' || rc.category::text as reason
  from round_categories rc
  join (
    select category, count(*) as c
    from round_results
    where round_id = p_round
    group by category
  ) cnt on cnt.category = rc.category
  join round_results rr on rr.round_id = p_round and rr.category = rc.category
  where rc.round_id = p_round and rc.active = true;

  -- Return player totals
  return query
  select pl.player_id, sum(pl.points) as points, 'total' as reason
  from points_ledger pl
  where pl.round_id = p_round
  group by pl.player_id
  order by points desc;
END;
$$ language plpgsql security definer;

revoke all on function close_round(uuid) from public;
grant execute on function close_round(uuid) to authenticated;
