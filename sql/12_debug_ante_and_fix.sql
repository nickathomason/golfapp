-- Debug and fix ante calculation
-- First, let's check what's happening with your round

-- OPTION 1: If ante should be based on categories with actual winners (not all active categories)
-- This would mean ante is calculated AFTER results are entered, not when player joins

drop trigger if exists trg_add_ante on round_players;
drop function if exists add_ante();

-- Simple flat ante of -$35 per player (7 bets at $5 each)
create or replace function add_ante() returns trigger as $$
BEGIN
  -- Fixed ante of $35 (assuming 7 standard bets: front, back, overall, net, teams, 2 greenies typical)
  insert into points_ledger(round_id, player_id, points, reason)
  values (new.round_id, new.player_id, -35.0, 'ante')
  on conflict do nothing;

  return new;
END;
$$ language plpgsql security definer;

create trigger trg_add_ante
  after insert on round_players
  for each row execute function add_ante();

-- NOTE: If you want dynamic ante based on active categories,
-- you'll need to manually adjust the round_categories table to set active=false
-- for categories you don't want to play
