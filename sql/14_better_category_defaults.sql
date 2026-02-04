-- Better category defaults: teams and greenies start as inactive
-- Run this in your Supabase SQL Editor

drop trigger if exists trg_seed_round_categories on rounds;
drop function if exists seed_round_categories();

-- New default: only core 4 bets are active (front, back, overall, net)
-- Teams and greenies are inactive by default
create or replace function seed_round_categories() returns trigger as $$
begin
  insert into round_categories(round_id, category, weight_pct, active) values
    (new.id, 'front',      20.0, true),
    (new.id, 'back',       20.0, true),
    (new.id, 'overall',    20.0, true),
    (new.id, 'net_overall',20.0, true),
    (new.id, 'teams',      10.0, false),  -- inactive by default
    (new.id, 'greenie_1',   2.5, false),  -- inactive by default
    (new.id, 'greenie_2',   2.5, false),  -- inactive by default
    (new.id, 'greenie_3',   2.5, false),  -- inactive by default
    (new.id, 'greenie_4',   2.5, false)   -- inactive by default
  on conflict do nothing;
  return new;
end; $$ language plpgsql security definer;

create trigger trg_seed_round_categories
  after insert on rounds
  for each row execute function seed_round_categories();
