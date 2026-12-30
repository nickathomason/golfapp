-- Adds Quota as a bet. It starts off in every round; the app turns it on when it is picked.
-- Rounds that are not finished get it too, switched off, so Edit can turn it on.
-- Also stores what each loser pays per bet, so a round can be played for something other than $5,
-- and makes close_round() pay out that amount. Rounds already closed keep their payouts.
-- Run this in the Supabase SQL editor after 30_delete_round.sql. Safe to run more than once.

-- Postgres won't use a new enum value in the transaction that adds it, so this commits first.
begin;
alter type category_t add value if not exists 'quota';
commit;

begin;

-- Its own trigger, so the starting state of the other bets is left alone.
create or replace function seed_round_quota() returns trigger as $$
begin
  insert into public.round_categories(round_id, category, weight_pct, active)
  values (new.id, 'quota', 0, false)
  on conflict do nothing;
  return new;
end;
$$ language plpgsql security definer set search_path = '';

drop trigger if exists trg_seed_round_quota on rounds;
create trigger trg_seed_round_quota
  after insert on rounds
  for each row execute function seed_round_quota();

insert into round_categories(round_id, category, weight_pct, active)
select r.id, 'quota', 0, false
from rounds r
where r.phase in ('scoring', 'confirm', 'settle')
on conflict do nothing;

alter table rounds add column if not exists bet_amount numeric(6,2) not null default 5;
alter table rounds drop constraint if exists rounds_bet_amount_check;
alter table rounds add constraint rounds_bet_amount_check check (bet_amount between 0 and 1000);

-- The same as in 23_app_improvements.sql, except that the bet is the round's own amount.
create or replace function close_round(p_round uuid)
returns table(out_player_id uuid, out_points numeric, out_reason text) as $$
declare
  bet_cents integer;
begin
  if not public.is_round_creator(p_round) then
    raise exception 'Only the person who created this round can close it';
  end if;

  if (select count(*) from public.round_players rp where rp.round_id = p_round) < 2 then
    raise exception 'Round must have at least 2 players';
  end if;

  select round(r.bet_amount * 100) into bet_cents from public.rounds r where r.id = p_round;

  delete from public.points_ledger pl where pl.round_id = p_round;

  with entries as (
    select rc.category, rp.player_id, (rr.player_id is not null) as won
    from public.round_categories rc
    join public.round_players rp on rp.round_id = rc.round_id
    left join public.round_results rr
      on rr.round_id = rc.round_id and rr.category = rc.category and rr.player_id = rp.player_id
    where rc.round_id = p_round and rc.active
  ),
  counted as (
    select e.*,
      count(*) filter (where e.won) over (partition by e.category) as winners,
      bet_cents * count(*) filter (where not e.won) over (partition by e.category) as pot_cents,
      row_number() over (
        partition by e.category, e.won
        order by md5(p_round::text || e.category::text || e.player_id::text)
      ) as place
    from entries e
  )
  insert into public.points_ledger(round_id, player_id, points, reason)
  select
    p_round,
    c.player_id,
    case
      when c.won then
        (c.pot_cents / c.winners + case when c.place <= c.pot_cents % c.winners then 1 else 0 end) / 100.0
      else -bet_cents / 100.0
    end,
    case when c.won then 'won:' else 'lost:' end || c.category::text
  from counted c
  where c.winners > 0;

  update public.rounds set phase = 'closed' where id = p_round;

  return query
    select pl.player_id, sum(pl.points), 'total'::text
    from public.points_ledger pl
    where pl.round_id = p_round
    group by pl.player_id
    order by sum(pl.points) desc;
end;
$$ language plpgsql security definer set search_path = '';

revoke all on function close_round(uuid) from public, anon;
grant execute on function close_round(uuid) to authenticated;

insert into schema_migrations (filename) values ('31_quota_and_bet_amount.sql')
on conflict (filename) do nothing;

commit;

notify pgrst, 'reload schema';
