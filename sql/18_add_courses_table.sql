-- Add courses table for managing golf courses
-- Run this in your Supabase SQL Editor

create table if not exists courses (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  location text,
  created_at timestamptz default now()
);

-- Enable RLS
alter table courses enable row level security;

-- Allow all authenticated users to read courses
create policy "courses_select_authenticated" on courses
  for select using (auth.role() = 'authenticated');

-- Allow authenticated users to insert new courses
create policy "courses_insert_authenticated" on courses
  for insert with check (auth.role() = 'authenticated');

-- Add some default courses (optional)
insert into courses (name, location) values
  ('Custom Course', 'Enter location'),
  ('Local Municipal', 'City Course')
on conflict (name) do nothing;
