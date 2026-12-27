-- Shots a player marks with GPS, and the clubs in their bag. Only that player can read them.
-- Taking a player out of a round also deletes the shots they tracked in it.
-- Run this in the Supabase SQL editor after 27_hole_knowledge.sql. Safe to run more than once.

begin;

create table if not exists player_clubs (
  player_id uuid not null references profiles(id) on delete cascade,
  club text not null check (char_length(club) between 1 and 20),
  sort smallint not null default 0,
  carry_yards smallint check (carry_yards between 1 and 400),
  primary key (player_id, club)
);

create table if not exists shots (
  id uuid primary key,
  round_id uuid not null,
  player_id uuid not null,
  hole smallint not null check (hole between 1 and 18),
  club text check (char_length(club) between 1 and 20),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  accuracy_m numeric(6,2) not null check (accuracy_m >= 0),
  swing text not null default 'full' check (swing in ('full', 'partial')),
  mishit boolean not null default false,
  after_drop boolean not null default false,
  source text not null default 'phone' check (source in ('phone', 'watch')),
  marked_at timestamptz not null,
  updated_at timestamptz not null default now(),
  foreign key (round_id, player_id) references round_players(round_id, player_id) on delete cascade
);

create index if not exists shots_by_player on shots (player_id, marked_at);
create index if not exists shots_by_round on shots (round_id, player_id, hole);

alter table player_clubs enable row level security;
alter table shots enable row level security;

drop policy if exists "player_clubs_own" on player_clubs;
create policy "player_clubs_own" on player_clubs
  for all to authenticated
  using (player_id = auth.uid()) with check (player_id = auth.uid());

drop policy if exists "shots_own" on shots;
create policy "shots_own" on shots
  for all to authenticated
  using (player_id = auth.uid()) with check (player_id = auth.uid());

grant select, insert, update, delete on player_clubs, shots to authenticated;

insert into schema_migrations (filename) values ('28_shot_tracking.sql')
on conflict (filename) do nothing;

commit;

notify pgrst, 'reload schema';
