-- Fix profiles table and RLS policies
-- Run this in your Supabase SQL Editor after 01_schema.sql and 02_rls_rpc.sql

-- Add email column if it doesn't exist
alter table profiles add column if not exists email text;

-- Drop existing restrictive policies
drop policy if exists "profiles_select_self" on profiles;
drop policy if exists "profiles_upsert_self" on profiles;

-- New policies: allow authenticated users to read all profiles (for golfer selection)
-- but only insert/update their own
create policy "profiles_select_all_authenticated" on profiles
  for select using (auth.role() = 'authenticated');

create policy "profiles_insert_self" on profiles
  for insert with check (id = auth.uid());

create policy "profiles_update_self" on profiles
  for update using (id = auth.uid()) with check (id = auth.uid());
