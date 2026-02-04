-- Fix ante calculation: $5 per active bet category (not just flat $5)
-- Run this in your Supabase SQL Editor

drop trigger if exists trg_add_ante on round_players;
drop function if exists add_ante();

-- New ante function: charges $5 per active category
create or replace function add_ante() returns trigger as $$
DECLARE
  v_active_categories int;
  v_ante_amount numeric;
BEGIN
  -- Count how many active categories exist for this round
  select count(*) into v_active_categories
  from round_categories
  where round_id = new.round_id and active = true;

  -- Calculate ante: $5 per active category
  v_ante_amount := -5.0 * v_active_categories;

  -- Insert the ante charge
  insert into points_ledger(round_id, player_id, points, reason)
  values (new.round_id, new.player_id, v_ante_amount, 'ante')
  on conflict do nothing;

  return new;
END;
$$ language plpgsql security definer;

create trigger trg_add_ante
  after insert on round_players
  for each row execute function add_ante();
