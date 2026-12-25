-- Heritage Golf Links hole details for hole-by-hole scoring.
-- Run this in the Supabase SQL Editor after 19_security_and_payout_fixes.sql.
-- Safe to run more than once.
--
-- The live database already stores holes as course_holes.hole_number and
-- course_holes.handicap, with yardage in course_tees and course_hole_yardages.
-- This script uses that schema. If course_holes already uses hole and
-- stroke_index, it updates those hole rows and leaves that layout in place.

begin;

do $$
begin
  if to_regclass('public.course_holes') is null then
    create table course_holes (
      id uuid primary key default gen_random_uuid(),
      course_id uuid not null references courses(id) on delete cascade,
      hole_number smallint not null check (hole_number between 1 and 18),
      par smallint not null check (par between 3 and 6),
      handicap smallint not null check (handicap between 1 and 18),
      created_at timestamptz default now(),
      unique (course_id, hole_number)
    );
  end if;

  if to_regclass('public.course_tees') is null then
    create table course_tees (
      id uuid primary key default gen_random_uuid(),
      course_id uuid not null references courses(id) on delete cascade,
      tee_name text not null,
      color text,
      created_at timestamptz default now(),
      unique (course_id, tee_name)
    );
  end if;

  if to_regclass('public.course_hole_yardages') is null
     and exists (
       select 1 from information_schema.columns
       where table_schema = 'public' and table_name = 'course_holes' and column_name = 'id'
     ) then
    create table course_hole_yardages (
      id uuid primary key default gen_random_uuid(),
      course_hole_id uuid not null references course_holes(id) on delete cascade,
      course_tee_id uuid not null references course_tees(id) on delete cascade,
      yardage integer not null check (yardage > 0),
      created_at timestamptz default now(),
      unique (course_hole_id, course_tee_id)
    );
  end if;
end $$;

alter table course_holes enable row level security;

drop policy if exists "course_holes_select_authenticated" on course_holes;
create policy "course_holes_select_authenticated" on course_holes
  for select to authenticated using (true);

grant select on course_holes to authenticated;

do $$
begin
  if to_regclass('public.course_tees') is not null then
    alter table course_tees enable row level security;
    drop policy if exists "course_tees_select_authenticated" on course_tees;
    create policy "course_tees_select_authenticated" on course_tees
      for select to authenticated using (true);
    grant select on course_tees to authenticated;
  end if;

  if to_regclass('public.course_hole_yardages') is not null then
    alter table course_hole_yardages enable row level security;
    drop policy if exists "course_hole_yardages_select_authenticated" on course_hole_yardages;
    create policy "course_hole_yardages_select_authenticated" on course_hole_yardages
      for select to authenticated using (true);
    grant select on course_hole_yardages to authenticated;
  end if;
end $$;

insert into courses (name, location)
values ('Heritage Golf Links', 'Home course')
on conflict (name) do nothing;

do $$
declare
  heritage_id uuid;
  has_hole_number boolean;
  has_hole boolean;
begin
  select id into heritage_id
  from courses
  where name = 'Heritage Golf Links';

  select exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'course_holes' and column_name = 'hole_number'
  ) into has_hole_number;

  select exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'course_holes' and column_name = 'hole'
  ) into has_hole;

  if has_hole_number then
    insert into course_holes (course_id, hole_number, par, handicap)
    select heritage_id, v.hole_number, v.par, v.handicap
    from (
      values
        (1, 5, 9), (2, 4, 7), (3, 3, 17), (4, 4, 1), (5, 3, 11), (6, 4, 15),
        (7, 4, 5), (8, 5, 13), (9, 4, 3), (10, 4, 14), (11, 3, 8), (12, 4, 6),
        (13, 4, 16), (14, 5, 12), (15, 5, 4), (16, 3, 18), (17, 4, 10), (18, 4, 2)
    ) as v(hole_number, par, handicap)
    where not exists (
      select 1 from course_holes h
      where h.course_id = heritage_id and h.hole_number = v.hole_number
    );

    update course_holes h
    set par = v.par,
        handicap = v.handicap
    from (
      values
        (1, 5, 9), (2, 4, 7), (3, 3, 17), (4, 4, 1), (5, 3, 11), (6, 4, 15),
        (7, 4, 5), (8, 5, 13), (9, 4, 3), (10, 4, 14), (11, 3, 8), (12, 4, 6),
        (13, 4, 16), (14, 5, 12), (15, 5, 4), (16, 3, 18), (17, 4, 10), (18, 4, 2)
    ) as v(hole_number, par, handicap)
    where h.course_id = heritage_id
      and h.hole_number = v.hole_number;

    insert into course_tees (course_id, tee_name, color)
    select heritage_id, v.tee_name, v.color
    from (
      values
        ('Black', 'black'),
        ('Blue', 'blue'),
        ('Member', 'member'),
        ('White', 'white'),
        ('Red', 'red')
    ) as v(tee_name, color)
    where not exists (
      select 1 from course_tees t
      where t.course_id = heritage_id
        and (
          lower(t.tee_name) = lower(v.tee_name)
          or lower(coalesce(t.color, '')) = lower(v.tee_name)
        )
    );

    insert into course_hole_yardages (course_hole_id, course_tee_id, yardage)
    select h.id, t.id, v.yardage
    from (
      values
        ('Black', 1, 528), ('Black', 2, 381), ('Black', 3, 143), ('Black', 4, 431),
        ('Black', 5, 253), ('Black', 6, 391), ('Black', 7, 417), ('Black', 8, 515),
        ('Black', 9, 442), ('Black', 10, 363), ('Black', 11, 237), ('Black', 12, 414),
        ('Black', 13, 371), ('Black', 14, 538), ('Black', 15, 496), ('Black', 16, 123),
        ('Black', 17, 406), ('Black', 18, 426),
        ('Blue', 1, 492), ('Blue', 2, 347), ('Blue', 3, 116), ('Blue', 4, 416),
        ('Blue', 5, 221), ('Blue', 6, 362), ('Blue', 7, 390), ('Blue', 8, 492),
        ('Blue', 9, 421), ('Blue', 10, 355), ('Blue', 11, 220), ('Blue', 12, 395),
        ('Blue', 13, 340), ('Blue', 14, 511), ('Blue', 15, 474), ('Blue', 16, 115),
        ('Blue', 17, 377), ('Blue', 18, 409),
        ('Member', 1, 492), ('Member', 2, 347), ('Member', 3, 116), ('Member', 4, 345),
        ('Member', 5, 171), ('Member', 6, 362), ('Member', 7, 390), ('Member', 8, 492),
        ('Member', 9, 377), ('Member', 10, 355), ('Member', 11, 182), ('Member', 12, 366),
        ('Member', 13, 340), ('Member', 14, 511), ('Member', 15, 474), ('Member', 16, 115),
        ('Member', 17, 377), ('Member', 18, 409),
        ('White', 1, 455), ('White', 2, 311), ('White', 3, 92), ('White', 4, 345),
        ('White', 5, 171), ('White', 6, 338), ('White', 7, 359), ('White', 8, 439),
        ('White', 9, 377), ('White', 10, 317), ('White', 11, 182), ('White', 12, 366),
        ('White', 13, 313), ('White', 14, 492), ('White', 15, 419), ('White', 16, 106),
        ('White', 17, 344), ('White', 18, 324),
        ('Red', 1, 427), ('Red', 2, 206), ('Red', 3, 66), ('Red', 4, 276),
        ('Red', 5, 123), ('Red', 6, 197), ('Red', 7, 316), ('Red', 8, 398),
        ('Red', 9, 306), ('Red', 10, 271), ('Red', 11, 135), ('Red', 12, 284),
        ('Red', 13, 261), ('Red', 14, 437), ('Red', 15, 387), ('Red', 16, 93),
        ('Red', 17, 279), ('Red', 18, 192)
    ) as v(tee_name, hole_number, yardage)
    join course_holes h
      on h.course_id = heritage_id and h.hole_number = v.hole_number
    join course_tees t
      on t.course_id = heritage_id
     and (
       lower(t.tee_name) = lower(v.tee_name)
       or lower(coalesce(t.color, '')) = lower(v.tee_name)
     )
    where not exists (
      select 1 from course_hole_yardages y
      where y.course_hole_id = h.id and y.course_tee_id = t.id
    );

    update course_hole_yardages y
    set yardage = v.yardage
    from (
      values
        ('Black', 1, 528), ('Black', 2, 381), ('Black', 3, 143), ('Black', 4, 431),
        ('Black', 5, 253), ('Black', 6, 391), ('Black', 7, 417), ('Black', 8, 515),
        ('Black', 9, 442), ('Black', 10, 363), ('Black', 11, 237), ('Black', 12, 414),
        ('Black', 13, 371), ('Black', 14, 538), ('Black', 15, 496), ('Black', 16, 123),
        ('Black', 17, 406), ('Black', 18, 426),
        ('Blue', 1, 492), ('Blue', 2, 347), ('Blue', 3, 116), ('Blue', 4, 416),
        ('Blue', 5, 221), ('Blue', 6, 362), ('Blue', 7, 390), ('Blue', 8, 492),
        ('Blue', 9, 421), ('Blue', 10, 355), ('Blue', 11, 220), ('Blue', 12, 395),
        ('Blue', 13, 340), ('Blue', 14, 511), ('Blue', 15, 474), ('Blue', 16, 115),
        ('Blue', 17, 377), ('Blue', 18, 409),
        ('Member', 1, 492), ('Member', 2, 347), ('Member', 3, 116), ('Member', 4, 345),
        ('Member', 5, 171), ('Member', 6, 362), ('Member', 7, 390), ('Member', 8, 492),
        ('Member', 9, 377), ('Member', 10, 355), ('Member', 11, 182), ('Member', 12, 366),
        ('Member', 13, 340), ('Member', 14, 511), ('Member', 15, 474), ('Member', 16, 115),
        ('Member', 17, 377), ('Member', 18, 409),
        ('White', 1, 455), ('White', 2, 311), ('White', 3, 92), ('White', 4, 345),
        ('White', 5, 171), ('White', 6, 338), ('White', 7, 359), ('White', 8, 439),
        ('White', 9, 377), ('White', 10, 317), ('White', 11, 182), ('White', 12, 366),
        ('White', 13, 313), ('White', 14, 492), ('White', 15, 419), ('White', 16, 106),
        ('White', 17, 344), ('White', 18, 324),
        ('Red', 1, 427), ('Red', 2, 206), ('Red', 3, 66), ('Red', 4, 276),
        ('Red', 5, 123), ('Red', 6, 197), ('Red', 7, 316), ('Red', 8, 398),
        ('Red', 9, 306), ('Red', 10, 271), ('Red', 11, 135), ('Red', 12, 284),
        ('Red', 13, 261), ('Red', 14, 437), ('Red', 15, 387), ('Red', 16, 93),
        ('Red', 17, 279), ('Red', 18, 192)
    ) as v(tee_name, hole_number, yardage)
    join course_holes h
      on h.course_id = heritage_id and h.hole_number = v.hole_number
    join course_tees t
      on t.course_id = heritage_id
     and (
       lower(t.tee_name) = lower(v.tee_name)
       or lower(coalesce(t.color, '')) = lower(v.tee_name)
     )
    where y.course_hole_id = h.id
      and y.course_tee_id = t.id;
  elsif has_hole then
    insert into course_holes (course_id, hole, par, stroke_index)
    select heritage_id, v.hole, v.par, v.stroke_index
    from (
      values
        (1, 5, 9), (2, 4, 7), (3, 3, 17), (4, 4, 1), (5, 3, 11), (6, 4, 15),
        (7, 4, 5), (8, 5, 13), (9, 4, 3), (10, 4, 14), (11, 3, 8), (12, 4, 6),
        (13, 4, 16), (14, 5, 12), (15, 5, 4), (16, 3, 18), (17, 4, 10), (18, 4, 2)
    ) as v(hole, par, stroke_index)
    on conflict (course_id, hole) do update
    set par = excluded.par,
        stroke_index = excluded.stroke_index;
  end if;
end $$;

commit;

notify pgrst, 'reload schema';
