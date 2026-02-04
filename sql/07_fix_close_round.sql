-- Fix the close_round function ambiguous column error
-- Run this in your Supabase SQL Editor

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

  -- Return player totals with explicit column names
  return query
  select
    pl.player_id,
    sum(pl.points) as points,
    'total'::text as reason
  from points_ledger pl
  where pl.round_id = p_round
  group by pl.player_id
  order by sum(pl.points) desc;
END;
$$ language plpgsql security definer;

revoke all on function close_round(uuid) from public;
grant execute on function close_round(uuid) to authenticated;
