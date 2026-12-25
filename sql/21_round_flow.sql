-- Round setup, hole stats, score confirmation, and settle-up.
-- Run this in the Supabase SQL Editor after 20_heritage_course_holes.sql.
-- Safe to run more than once.

begin;

alter table rounds add column if not exists phase text;
alter table rounds drop constraint if exists rounds_phase_check;
alter table rounds add constraint rounds_phase_check
  check (phase is null or phase in ('scoring', 'confirm', 'settle', 'closed'));

alter table round_players add column if not exists tee_set text;
alter table round_players add column if not exists playing_handicap numeric(4,1);
alter table round_players add column if not exists ghin_index numeric(4,1);
alter table round_players add column if not exists score_confirmed boolean not null default false;

alter table scores add column if not exists putts smallint;
alter table scores add column if not exists drive_result text;
alter table scores add column if not exists first_putt_feet smallint;
alter table scores add column if not exists note text;

alter table scores drop constraint if exists scores_putts_check;
alter table scores add constraint scores_putts_check
  check (putts is null or putts >= 0);

alter table scores drop constraint if exists scores_drive_result_check;
alter table scores add constraint scores_drive_result_check
  check (drive_result is null or drive_result in ('Hit', 'Left', 'Right', 'Short', 'Long', 'Miss-hit'));

alter table scores drop constraint if exists scores_first_putt_feet_check;
alter table scores add constraint scores_first_putt_feet_check
  check (first_putt_feet is null or first_putt_feet >= 0);

grant update on round_players to authenticated;
grant select, insert, update, delete on scores to authenticated;

drop policy if exists "rp_update_creator_or_self" on round_players;
create policy "rp_update_creator_or_self" on round_players
  for update to authenticated
  using (is_round_creator(round_id) or player_id = auth.uid())
  with check (is_round_creator(round_id) or player_id = auth.uid());

commit;

notify pgrst, 'reload schema';
