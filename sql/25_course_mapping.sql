-- Tees, greens and hazards located on the course, and who may edit them.
-- Run this in the Supabase SQL editor after 24_shot_logging.sql. Safe to run more than once.
--
-- Then make someone a mapper, using their sign-in email:
--
--   insert into course_mappers (course_id, player_id)
--   select c.id, u.id from courses c, auth.users u
--   where c.name = 'Heritage Golf Links' and u.email = 'YOUR_EMAIL'
--   on conflict do nothing;

begin;

create table if not exists course_mappers (
  course_id uuid not null references courses(id) on delete cascade,
  player_id uuid not null references profiles(id) on delete cascade,
  primary key (course_id, player_id)
);

create or replace function is_course_mapper(p_course uuid) returns boolean as $$
  select exists (
    select 1 from public.course_mappers m
    where m.course_id = p_course and m.player_id = auth.uid()
  );
$$ language sql stable security definer set search_path = '';

revoke all on function is_course_mapper(uuid) from public, anon;
grant execute on function is_course_mapper(uuid) to authenticated;

-- geometry is GeoJSON, so coordinates are [longitude, latitude].
create table if not exists course_features (
  id uuid primary key,
  course_id uuid not null references courses(id) on delete cascade,
  hole_number smallint not null check (hole_number between 1 and 18),
  kind text not null check (kind in (
    'tee', 'green_front', 'green_middle', 'green_back', 'aim_point',
    'green', 'fairway', 'bunker', 'water', 'out_of_bounds'
  )),
  label text check (char_length(label) <= 60),
  geometry jsonb not null check (geometry->>'type' in ('Point', 'LineString', 'Polygon')),
  accuracy_m numeric(6,2) check (accuracy_m >= 0),
  source text not null check (source in ('gps_point', 'gps_trace', 'map_trace')),
  captured_by uuid default auth.uid() references profiles(id) on delete set null,
  captured_at timestamptz not null,
  updated_at timestamptz not null default now()
);

create index if not exists course_features_by_hole on course_features (course_id, hole_number);

alter table course_mappers enable row level security;
alter table course_features enable row level security;

drop policy if exists "course_mappers_select_own" on course_mappers;
create policy "course_mappers_select_own" on course_mappers
  for select to authenticated using (player_id = auth.uid());

drop policy if exists "course_features_select" on course_features;
create policy "course_features_select" on course_features
  for select to authenticated using (true);

drop policy if exists "course_features_write_mapper" on course_features;
create policy "course_features_write_mapper" on course_features
  for all to authenticated
  using (is_course_mapper(course_id)) with check (is_course_mapper(course_id));

grant select on course_mappers to authenticated;
grant select, insert, update, delete on course_features to authenticated;

insert into schema_migrations (filename) values ('25_course_mapping.sql')
on conflict (filename) do nothing;

commit;

notify pgrst, 'reload schema';
