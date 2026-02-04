-- Set ante back to simple -$35 per player (7 standard bets)
-- Run this in your Supabase SQL Editor

drop trigger if exists trg_add_ante on round_players;
drop function if exists add_ante();

create or replace function add_ante() returns trigger as $$
BEGIN
  insert into points_ledger(round_id, player_id, points, reason)
  values (new.round_id, new.player_id, -35.0, 'ante')
  on conflict do nothing;
  return new;
END;
$$ language plpgsql security definer;

create trigger trg_add_ante
  after insert on round_players
  for each row execute function add_ante();
