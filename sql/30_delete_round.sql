-- Lets the person who created a round delete it, as long as it is not finished.
-- Deleting a round also deletes its players, scores, bets, winners, pins and tracked shots.
-- A closed round can't be deleted. Neither can one that was paid out and then reopened, or one
-- from before the guided flow, which has no phase.
-- Run this in the Supabase SQL editor after 29_club_logging.sql. Safe to run more than once.

begin;

drop policy if exists "rounds_delete_creator_unfinished" on rounds;
create policy "rounds_delete_creator_unfinished" on rounds
  for delete to authenticated
  using (
    created_by = auth.uid()
    and phase in ('scoring', 'confirm', 'settle')
    and not exists (select 1 from points_ledger pl where pl.round_id = rounds.id)
  );

grant delete on rounds to authenticated;

insert into schema_migrations (filename) values ('30_delete_round.sql')
on conflict (filename) do nothing;

commit;

notify pgrst, 'reload schema';
