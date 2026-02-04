-- Fix round RLS policies to allow creators to see their own rounds
-- Run this in your Supabase SQL Editor after the previous SQL files

-- Drop the existing restrictive round select policy
drop policy if exists "rounds_select_participants" on rounds;

-- New policy: allow users to see rounds they created OR participate in
create policy "rounds_select_creator_or_participant" on rounds
  for select using (
    created_by = auth.uid() or is_round_user(id)
  );
