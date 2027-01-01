-- Lets someone record a round as just its money: what each player won or lost, with no hole scores.
-- points_ledger has no write policy, so the round, its players and the amounts are saved together by
-- one function. Calling it again with the same id replaces what was saved, which is how an entry is
-- corrected, and means trying again after a lost connection can't record it twice.
-- Run this in the Supabase SQL editor after 30_delete_round.sql. Safe to run more than once. It does
-- not matter whether 31_quota_and_bet_amount.sql has been run.

begin;

alter table rounds add column if not exists settle_only boolean not null default false;

-- The search_path is public, not empty as in the other functions, because the trigger that adds a new
-- round's bets (14_better_category_defaults.sql) inherits it and names its table without a schema.
-- p_amounts is [{"player_id": "...", "amount": -12.5}, ...], in dollars, one entry per player
create or replace function save_settle_up(p_round uuid, p_played_on date, p_course text, p_amounts jsonb)
returns setof public.rounds as $$
declare
  v_round public.rounds;
  v_count integer;
  v_players integer;
  v_total numeric;
begin
  if auth.uid() is null then
    raise exception 'Sign in to enter a settle up';
  end if;
  if p_round is null or p_played_on is null then
    raise exception 'A settle up needs a date';
  end if;

  select count(*), count(distinct a.player_id), sum(a.amount) into v_count, v_players, v_total
  from jsonb_to_recordset(p_amounts) as a(player_id uuid, amount numeric);
  if v_players < 2 or v_players <> v_count then
    raise exception 'A settle up needs at least 2 players, each listed once';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(p_amounts) as a(player_id uuid, amount numeric)
    where a.amount is null or abs(a.amount) > 10000 or a.amount <> round(a.amount, 2)
  ) then
    raise exception 'Every player needs an amount in dollars and cents';
  end if;
  if v_total <> 0 then
    raise exception 'What was won has to match what was lost';
  end if;

  insert into public.rounds(id, played_on, course, created_by, phase, settle_only)
  values (p_round, p_played_on, p_course, auth.uid(), 'closed', true)
  on conflict (id) do nothing;

  select * into v_round from public.rounds r where r.id = p_round for update;
  if v_round.created_by <> auth.uid() or not v_round.settle_only then
    raise exception 'Only the person who entered this settle up can change it';
  end if;

  update public.rounds r set played_on = p_played_on, course = p_course, phase = 'closed' where r.id = p_round;

  delete from public.points_ledger pl where pl.round_id = p_round;
  delete from public.round_players rp
  where rp.round_id = p_round
    and rp.player_id not in (select a.player_id from jsonb_to_recordset(p_amounts) as a(player_id uuid));
  insert into public.round_players(round_id, player_id)
  select p_round, a.player_id from jsonb_to_recordset(p_amounts) as a(player_id uuid)
  on conflict do nothing;
  insert into public.points_ledger(round_id, player_id, points, reason)
  select p_round, a.player_id, a.amount, 'settle_up'
  from jsonb_to_recordset(p_amounts) as a(player_id uuid, amount numeric);

  return query select * from public.rounds r where r.id = p_round;
end;
$$ language plpgsql security definer set search_path = public, pg_temp;

revoke all on function save_settle_up(uuid, date, text, jsonb) from public, anon;
grant execute on function save_settle_up(uuid, date, text, jsonb) to authenticated;

insert into schema_migrations (filename) values ('32_settle_up_only.sql')
on conflict (filename) do nothing;

commit;

notify pgrst, 'reload schema';
