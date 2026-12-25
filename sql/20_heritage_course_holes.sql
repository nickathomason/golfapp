-- Heritage Golf Links hole details for hole-by-hole scoring.
-- Run this in the Supabase SQL Editor after 19_security_and_payout_fixes.sql.
-- Safe to run more than once.

begin;

create table if not exists course_holes (
  course_id uuid not null references courses(id) on delete cascade,
  hole smallint not null check (hole between 1 and 18),
  par smallint not null check (par between 3 and 6),
  stroke_index smallint not null check (stroke_index between 1 and 18),
  primary key (course_id, hole),
  unique (course_id, stroke_index)
);

create table if not exists course_tee_yards (
  course_id uuid not null references courses(id) on delete cascade,
  tee_set text not null,
  hole smallint not null check (hole between 1 and 18),
  yards integer not null check (yards > 0),
  primary key (course_id, tee_set, hole)
);

alter table course_holes enable row level security;
alter table course_tee_yards enable row level security;

drop policy if exists "course_holes_select_authenticated" on course_holes;
create policy "course_holes_select_authenticated" on course_holes
  for select to authenticated using (true);

drop policy if exists "course_tee_yards_select_authenticated" on course_tee_yards;
create policy "course_tee_yards_select_authenticated" on course_tee_yards
  for select to authenticated using (true);

grant select on course_holes, course_tee_yards to authenticated;

insert into courses (name, location)
values ('Heritage Golf Links', 'Home course')
on conflict (name) do nothing;

insert into course_holes (course_id, hole, par, stroke_index)
select c.id, v.hole, v.par, v.stroke_index
from courses c
cross join (
  values
    (1, 5, 9),
    (2, 4, 7),
    (3, 3, 17),
    (4, 4, 1),
    (5, 3, 11),
    (6, 4, 15),
    (7, 4, 5),
    (8, 5, 13),
    (9, 4, 3),
    (10, 4, 14),
    (11, 3, 8),
    (12, 4, 6),
    (13, 4, 16),
    (14, 5, 12),
    (15, 5, 4),
    (16, 3, 18),
    (17, 4, 10),
    (18, 4, 2)
) as v(hole, par, stroke_index)
where c.name = 'Heritage Golf Links'
on conflict (course_id, hole) do update
set par = excluded.par,
    stroke_index = excluded.stroke_index;

insert into course_tee_yards (course_id, tee_set, hole, yards)
select c.id, v.tee_set, v.hole, v.yards
from courses c
cross join (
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
) as v(tee_set, hole, yards)
where c.name = 'Heritage Golf Links'
on conflict (course_id, tee_set, hole) do update
set yards = excluded.yards;

commit;

notify pgrst, 'reload schema';
