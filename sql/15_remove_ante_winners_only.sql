-- Remove ante system: winners get paid, losers pay
-- Run this in your Supabase SQL Editor

-- 1. Remove the ante trigger completely
drop trigger if exists trg_add_ante on round_players;
drop function if exists add_ante();

-- 2. Rewrite close_round to calculate: losers pay $5, winners collect
drop function if exists close_round(uuid);

create or replace function close_round(p_round uuid)
returns table(out_player_id uuid, out_points numeric, out_reason text) as $$
DECLARE
  v_players int;
  v_category record;
  v_winner record;
  v_loser record;
  v_num_winners int;
  v_payout_per_winner numeric;
BEGIN
  -- Count total players in the round
  select count(*) into v_players from round_players where round_id = p_round;

  if v_players < 2 then
    raise exception 'Round must have at least 2 players';
  end if;

  -- Clear previous payouts
  delete from points_ledger where round_id = p_round;

  -- Process each active category with results
  for v_category in (
    select rc.category, count(rr.player_id) as num_winners
    from round_categories rc
    left join round_results rr on rr.round_id = p_round and rr.category = rc.category
    where rc.round_id = p_round and rc.active = true
    group by rc.category
    having count(rr.player_id) > 0  -- only categories with winners
  ) loop
    v_num_winners := v_category.num_winners;

    -- Special handling for teams: fixed $5 total, split among winners
    if v_category.category = 'teams' then
      v_payout_per_winner := 5.0 / v_num_winners;
    else
      -- Regular bets: each winner gets $5 from each loser
      -- Number of losers = total players - number of winners
      v_payout_per_winner := 5.0 * (v_players - v_num_winners) / v_num_winners;
    end if;

    -- Credit winners
    for v_winner in (
      select rr.player_id
      from round_results rr
      where rr.round_id = p_round and rr.category = v_category.category
    ) loop
      insert into points_ledger(round_id, player_id, points, reason)
      values (p_round, v_winner.player_id, round(v_payout_per_winner, 1), 'won:' || v_category.category::text);
    end loop;

    -- Debit losers (players not in winners list)
    if v_category.category = 'teams' then
      -- Teams: losers each pay $5 total (split among them)
      for v_loser in (
        select rp.player_id
        from round_players rp
        where rp.round_id = p_round
          and not exists (
            select 1 from round_results rr
            where rr.round_id = p_round
              and rr.category = v_category.category
              and rr.player_id = rp.player_id
          )
      ) loop
        insert into points_ledger(round_id, player_id, points, reason)
        values (p_round, v_loser.player_id, round(-5.0 / (v_players - v_num_winners), 1), 'lost:' || v_category.category::text);
      end loop;
    else
      -- Regular bets: each loser pays $5
      for v_loser in (
        select rp.player_id
        from round_players rp
        where rp.round_id = p_round
          and not exists (
            select 1 from round_results rr
            where rr.round_id = p_round
              and rr.category = v_category.category
              and rr.player_id = rp.player_id
          )
      ) loop
        insert into points_ledger(round_id, player_id, points, reason)
        values (p_round, v_loser.player_id, -5.0, 'lost:' || v_category.category::text);
      end loop;
    end if;
  end loop;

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
