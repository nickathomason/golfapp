-- Comprehensive RLS policy fixes for all remaining issues
-- Run this in your Supabase SQL Editor to fix Round Admin errors

-- 1. Ensure profiles policies allow authenticated users to read all profiles
drop policy if exists "profiles_select_all_authenticated" on profiles;
drop policy if exists "profiles_select_self" on profiles;
drop policy if exists "profiles_upsert_self" on profiles;
drop policy if exists "profiles_insert_self" on profiles;
drop policy if exists "profiles_update_self" on profiles;

-- Allow all authenticated users to read all profiles (for golfer selection)
create policy "profiles_select_authenticated" on profiles
  for select using (auth.role() = 'authenticated');

-- Allow users to insert/update only their own profile
create policy "profiles_insert_own" on profiles
  for insert with check (id = auth.uid());

create policy "profiles_update_own" on profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

-- 2. Fix round_players policies to allow adding ANY golfer to rounds you created
drop policy if exists "rp_select" on round_players;
drop policy if exists "rp_insert_creator_or_self" on round_players;
drop policy if exists "rp_delete_creator" on round_players;

-- Allow selecting round_players for rounds you're involved in
create policy "rp_select_involved" on round_players
  for select using (
    exists (select 1 from rounds r where r.id = round_id and r.created_by = auth.uid())
    or player_id = auth.uid()
  );

-- Allow round creators to add ANY golfer to their rounds
create policy "rp_insert_creator" on round_players
  for insert with check (
    exists (select 1 from rounds r where r.id = round_id and r.created_by = auth.uid())
  );

-- Allow round creators to remove ANY golfer from their rounds
create policy "rp_delete_creator_only" on round_players
  for delete using (
    exists (select 1 from rounds r where r.id = round_id and r.created_by = auth.uid())
  );

-- 3. Ensure round_results policies allow creators to manage results
drop policy if exists "res_select" on round_results;
drop policy if exists "res_upsert_creator" on round_results;

create policy "res_select_participants" on round_results
  for select using (is_round_user(round_id));

create policy "res_insert_creator" on round_results
  for insert with check (
    exists (select 1 from rounds r where r.id = round_id and r.created_by = auth.uid())
  );

create policy "res_update_creator" on round_results
  for update using (
    exists (select 1 from rounds r where r.id = round_id and r.created_by = auth.uid())
  ) with check (
    exists (select 1 from rounds r where r.id = round_id and r.created_by = auth.uid())
  );

create policy "res_delete_creator" on round_results
  for delete using (
    exists (select 1 from rounds r where r.id = round_id and r.created_by = auth.uid())
  );
