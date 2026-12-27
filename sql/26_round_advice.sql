-- One switch per round: whether the app may show "plays like" yardages and caddy advice.
-- Off unless the round manager turns it on, because the Rules of Golf do not allow it.
-- Run this in the Supabase SQL editor after 25_course_mapping.sql. Safe to run more than once.

begin;

alter table rounds add column if not exists advice_allowed boolean not null default false;

insert into schema_migrations (filename) values ('26_round_advice.sql')
on conflict (filename) do nothing;

commit;

notify pgrst, 'reload schema';
