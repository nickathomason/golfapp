-- Enable extensions
create extension if not exists pgcrypto;

-- PROFILES
create table if not exists profiles (
  id uuid primary key default auth.uid(),
  display_name text not null,
  handicap_index numeric(4,1),
  created_at timestamptz default now()
);

-- ROUNDS
create table if not exists rounds (
  id uuid primary key default gen_random_uuid(),
  played_on date not null,
  course text,
  tee_set text,
  notes text,
  created_by uuid not null references profiles(id) on delete restrict,
  created_at timestamptz default now()
);

-- PARTICIPANTS
create table if not exists round_players (
  round_id uuid references rounds(id) on delete cascade,
  player_id uuid references profiles(id) on delete cascade,
  team smallint check (team in (1,2)),
  primary key (round_id, player_id)
);

-- SCORES
create table if not exists scores (
  round_id uuid references rounds(id) on delete cascade,
  player_id uuid references profiles(id) on delete cascade,
  hole smallint check (hole between 1 and 18),
  strokes smallint check (strokes > 0),
  gir boolean,
  primary key (round_id, player_id, hole)
);

-- CATEGORIES
do $$ begin
  create type category_t as enum ('front','back','overall','net_overall','teams','greenie_1','greenie_2','greenie_3','greenie_4');
exception when duplicate_object then null;
end $$;

create table if not exists round_categories (
  round_id uuid references rounds(id) on delete cascade,
  category category_t not null,
  weight_pct numeric(6,3) not null,
  active boolean not null default true,
  primary key (round_id, category)
);

-- RESULTS
create table if not exists round_results (
  round_id uuid references rounds(id) on delete cascade,
  category category_t not null,
  player_id uuid references profiles(id) on delete cascade,
  value numeric,
  notes text,
  primary key (round_id, category, player_id)
);

-- LEDGER
create table if not exists points_ledger (
  round_id uuid references rounds(id) on delete cascade,
  player_id uuid references profiles(id) on delete cascade,
  points numeric(8,1) not null,
  reason text not null,
  created_at timestamptz default now(),
  primary key (round_id, player_id, reason)
);

-- Default category weights on round creation
create or replace function seed_round_categories() returns trigger as $$
begin
  insert into round_categories(round_id, category, weight_pct, active) values
    (new.id, 'front',      20.0, true),
    (new.id, 'back',       20.0, true),
    (new.id, 'overall',    20.0, true),
    (new.id, 'net_overall',20.0, true),
    (new.id, 'teams',      10.0, true),
    (new.id, 'greenie_1',   2.5, true),
    (new.id, 'greenie_2',   2.5, true),
    (new.id, 'greenie_3',   2.5, true),
    (new.id, 'greenie_4',   2.5, true)
  on conflict do nothing;
  return new;
end; $$ language plpgsql security definer;

drop trigger if exists trg_seed_round_categories on rounds;
create trigger trg_seed_round_categories
  after insert on rounds
  for each row execute function seed_round_categories();

-- Ante on join (-5)
create or replace function add_ante() returns trigger as $$
begin
  insert into points_ledger(round_id, player_id, points, reason)
  values (new.round_id, new.player_id, -5.0, 'ante')
  on conflict do nothing;
  return new;
end; $$ language plpgsql security definer;

drop trigger if exists trg_add_ante on round_players;
create trigger trg_add_ante
  after insert on round_players
  for each row execute function add_ante();