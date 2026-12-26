-- Tee-shot direction, bunker shots, and penalty shots.
-- Run this in the Supabase SQL editor after the earlier numbered files.
-- Safe to run more than once.

begin;

alter table scores add column if not exists fairway_bunker smallint;
alter table scores add column if not exists greenside_bunker smallint;
alter table scores add column if not exists hazard_water smallint;
alter table scores add column if not exists drop_shots smallint;
alter table scores add column if not exists out_of_bounds smallint;

alter table scores drop constraint if exists scores_drive_result_check;
alter table scores add constraint scores_drive_result_check
  check (drive_result is null or drive_result in ('Hit', 'Left', 'Right', 'Short', 'Long', 'Miss-hit', 'Far left', 'Far right'));

alter table scores drop constraint if exists scores_shot_counts_check;
alter table scores add constraint scores_shot_counts_check
  check (
    (fairway_bunker is null or fairway_bunker >= 0)
    and (greenside_bunker is null or greenside_bunker >= 0)
    and (hazard_water is null or hazard_water >= 0)
    and (drop_shots is null or drop_shots >= 0)
    and (out_of_bounds is null or out_of_bounds >= 0)
  );

do $$
begin
  if to_regclass('public.schema_migrations') is not null then
    insert into schema_migrations (filename) values ('24_shot_logging.sql')
    on conflict (filename) do nothing;
  end if;
end
$$;

commit;

notify pgrst, 'reload schema';
