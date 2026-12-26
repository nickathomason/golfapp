-- Support changes for load tracking, closing a round, courses, photos, and live greenies.
-- Run this once in the Supabase SQL editor after 22_live_scores.sql. Safe to run again.

begin;

create table if not exists schema_migrations (
  filename text primary key,
  applied_at timestamptz not null default now()
);

insert into schema_migrations (filename) values
  ('01_schema.sql'),
  ('02_rls_rpc.sql'),
  ('03_fix_profiles.sql'),
  ('04_fix_round_policies.sql'),
  ('05_comprehensive_rls_fix.sql'),
  ('06_add_test_golfers.sql'),
  ('07_fix_close_round.sql'),
  ('08_fix_close_round_v2.sql'),
  ('09_fix_payout_math.sql'),
  ('10_fix_teams_math.sql'),
  ('11_fix_ante_calculation.sql'),
  ('12_debug_ante_and_fix.sql'),
  ('13_fix_ante_simple.sql'),
  ('14_better_category_defaults.sql'),
  ('15_remove_ante_winners_only.sql'),
  ('16_fix_teams_math_final.sql'),
  ('17_add_profile_fields.sql'),
  ('18_add_courses_table.sql'),
  ('19_security_and_payout_fixes.sql'),
  ('20_heritage_course_holes.sql'),
  ('21_round_flow.sql'),
  ('22_live_scores.sql'),
  ('23_app_improvements.sql')
on conflict (filename) do nothing;

alter table schema_migrations enable row level security;
drop policy if exists "schema_migrations_select_authenticated" on schema_migrations;
create policy "schema_migrations_select_authenticated" on schema_migrations
  for select to authenticated using (true);
grant select on schema_migrations to authenticated;

-- Closing a round also marks it closed, so the phone does not have to do that separately.
create or replace function close_round(p_round uuid)
returns table(out_player_id uuid, out_points numeric, out_reason text) as $$
begin
  if not public.is_round_creator(p_round) then
    raise exception 'Only the person who created this round can close it';
  end if;

  if (select count(*) from public.round_players rp where rp.round_id = p_round) < 2 then
    raise exception 'Round must have at least 2 players';
  end if;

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
      500 * count(*) filter (where not e.won) over (partition by e.category) as pot_cents,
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
      else -5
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

-- Only someone who has created a round can add a course name.
drop policy if exists "courses_insert_authenticated" on courses;
drop policy if exists "courses_insert_creator" on courses;
create policy "courses_insert_creator" on courses
  for insert to authenticated
  with check (exists (select 1 from public.rounds r where r.created_by = auth.uid()));

-- A signed-in player can clear an old web photo address, including on someone else's profile.
create or replace function clear_stale_profile_photo(p_player uuid)
returns void as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in to clear a photo address';
  end if;
  update public.profiles
  set profile_picture_url = null
  where id = p_player
    and profile_picture_url ~* '^https?://'
    and profile_picture_url not like '%/storage/v1/object/public/profile-photos/%';
end;
$$ language plpgsql security definer set search_path = '';

revoke all on function clear_stale_profile_photo(uuid) from public, anon;
grant execute on function clear_stale_profile_photo(uuid) to authenticated;

-- Each player's tee and handicaps from the latest round that recorded them.
create or replace function latest_player_settings()
returns table (
  player_id uuid,
  tee_set text,
  playing_handicap numeric,
  ghin_index numeric
) as $$
  select distinct on (rp.player_id)
    rp.player_id, rp.tee_set, rp.playing_handicap, rp.ghin_index
  from public.round_players rp
  join public.rounds r on r.id = rp.round_id
  where rp.tee_set is not null
    and (r.created_by = auth.uid() or public.is_round_user(r.id))
  order by rp.player_id, r.played_on desc, r.created_at desc;
$$ language sql stable security definer set search_path = '';

revoke all on function latest_player_settings() from public, anon;
grant execute on function latest_player_settings() to authenticated;

insert into storage.buckets (id, name, public)
values ('profile-photos', 'profile-photos', true)
on conflict (id) do nothing;

drop policy if exists "profile_photos_read" on storage.objects;
create policy "profile_photos_read" on storage.objects
  for select using (bucket_id = 'profile-photos');

drop policy if exists "profile_photos_insert_own" on storage.objects;
create policy "profile_photos_insert_own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'profile-photos' and name = auth.uid()::text || '.jpg');

drop policy if exists "profile_photos_update_own" on storage.objects;
create policy "profile_photos_update_own" on storage.objects
  for update to authenticated
  using (bucket_id = 'profile-photos' and name = auth.uid()::text || '.jpg')
  with check (bucket_id = 'profile-photos' and name = auth.uid()::text || '.jpg');

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'round_results'
  ) then
    alter publication supabase_realtime add table public.round_results;
  end if;
end
$$;

commit;
