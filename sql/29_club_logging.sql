-- Lets a player log the club for a shot without marking where the ball was.
-- Run this in the Supabase SQL editor after 28_shot_tracking.sql. Safe to run more than once.

begin;

alter table shots alter column lat drop not null;
alter table shots alter column lng drop not null;
alter table shots alter column accuracy_m drop not null;

-- A shot has a whole position or none. One with no position has to name its club.
alter table shots drop constraint if exists shots_place_or_club;
alter table shots add constraint shots_place_or_club check (
  num_nulls(lat, lng, accuracy_m) = 0
  or (num_nulls(lat, lng, accuracy_m) = 3 and club is not null)
);

insert into schema_migrations (filename) values ('29_club_logging.sql')
on conflict (filename) do nothing;

commit;

notify pgrst, 'reload schema';
