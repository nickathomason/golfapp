-- One lasting note per hole, and the pin position for each hole of a round.
-- Run this in the Supabase SQL editor after 26_round_advice.sql. Safe to run more than once.

begin;

create table if not exists hole_knowledge (
  course_id uuid not null references courses(id) on delete cascade,
  hole_number smallint not null check (hole_number between 1 and 18),
  notes text not null default '' check (char_length(notes) <= 2000),
  elevation_change_ft smallint check (elevation_change_ft between -300 and 300),
  updated_by uuid default auth.uid() references profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (course_id, hole_number)
);

create table if not exists round_pins (
  round_id uuid not null references rounds(id) on delete cascade,
  hole smallint not null check (hole between 1 and 18),
  pin text not null check (pin in ('front', 'middle', 'back')),
  set_by uuid default auth.uid() references profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (round_id, hole)
);

alter table hole_knowledge enable row level security;
alter table round_pins enable row level security;

drop policy if exists "hole_knowledge_select" on hole_knowledge;
create policy "hole_knowledge_select" on hole_knowledge
  for select to authenticated using (true);

drop policy if exists "hole_knowledge_write_mapper" on hole_knowledge;
create policy "hole_knowledge_write_mapper" on hole_knowledge
  for all to authenticated
  using (is_course_mapper(course_id)) with check (is_course_mapper(course_id));

drop policy if exists "round_pins_in_round" on round_pins;
create policy "round_pins_in_round" on round_pins
  for all to authenticated
  using (is_round_user(round_id)) with check (is_round_user(round_id));

grant select, insert, update, delete on hole_knowledge, round_pins to authenticated;

-- A pin chosen with no signal can arrive after a newer choice. The newer one stays.
-- A phone whose clock runs fast must not block later choices, so times are capped at now.
create or replace function keep_latest_pin() returns trigger as $$
begin
  new.updated_at := least(new.updated_at, now());
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return null;
  end if;
  return new;
end;
$$ language plpgsql set search_path = '';

drop trigger if exists round_pins_keep_latest on round_pins;
create trigger round_pins_keep_latest before insert or update on round_pins
  for each row execute function keep_latest_pin();

-- Lets the other phones in the round see a pin as soon as it is set
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'round_pins'
    ) then
    alter publication supabase_realtime add table public.round_pins;
  end if;
end;
$$;

insert into schema_migrations (filename) values ('27_hole_knowledge.sql')
on conflict (filename) do nothing;

commit;

notify pgrst, 'reload schema';
