-- Fix teams bet math: teams winners each get $5 from the other team (not from each golfer)
-- Run this in your Supabase SQL Editor

drop function if exists close_round(uuid);

create or replace function close_round(p_round uuid)
returns table(out_player_id uuid, out_points numeric, out_reason text) as $$
DECLARE
  v_players int;
BEGIN
  -- Count total players in the round
  select count(*) into v_players from round_players where round_id = p_round;

  if v_players < 2 then
    raise exception 'Round must have at least 2 players';
  end if;

  -- Remove prior allocations (antes remain)
  delete from points_ledger where round_id = p_round and reason like 'alloc:%';

  -- For each active category, allocate points
  insert into points_ledger(round_id, player_id, points, reason)
  select
    p_round as round_id,
    rr.player_id,
    case
      -- TEAMS bet: each winner gets $5 from the other team (fixed $5 total, split among winners)
      when rc.category = 'teams' then
        round(5.0 / nullif(winner_count.num_winners, 0), 1)
      -- All other bets: winner gets $5 from each OTHER golfer
      else
        round((5.0 * (v_players - 1)) / nullif(winner_count.num_winners, 0), 1)
    end as points,
    'alloc:' || rc.category::text as reason
  from round_categories rc
  join round_results rr on rr.round_id = p_round and rr.category = rc.category
  join (
    -- Count number of winners per category (for tie handling)
    select category, count(*) as num_winners
    from round_results
    where round_id = p_round
    group by category
  ) winner_count on winner_count.category = rc.category
  where rc.round_id = p_round and rc.active = true;

  -- Return player totals
  return query
  select
    ledger.player_id as out_player_id,
    sum(ledger.points) as out_points,
    'total'::text as out_reason
  from points_ledger ledger
  where ledger.round_id = p_round
  group by ledger.player_id
  order by sum(ledger.points) desc;
END;
$$ language plpgsql security definer;

revoke all on function close_round(uuid) from public;
grant execute on function close_round(uuid) to authenticated;
