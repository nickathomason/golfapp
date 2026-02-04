-- Add 6 Golfers to the Golf Tracker
-- Run this in your Supabase SQL Editor

-- First, let's create the auth users (this requires the service role key)
-- Note: You'll need to run this part manually in the Supabase dashboard
-- Go to Authentication > Users > Add User for each golfer

-- For now, let's create profiles for existing users or prepare for manual user creation
-- You can manually create the auth users first, then run this script

-- Create profiles for the 6 golfers
-- (You'll need to replace the UUIDs with actual auth user IDs after creating them)

-- Option 1: If you want to create profiles with placeholder UUIDs first
INSERT INTO profiles (id, display_name) VALUES
  ('11111111-1111-1111-1111-111111111111', 'Bob'),
  ('22222222-2222-2222-2222-222222222222', 'Carl'),
  ('33333333-3333-3333-3333-333333333333', 'Ron'),
  ('44444444-4444-4444-4444-444444444444', 'David'),
  ('55555555-5555-5555-5555-555555555555', 'Jeff'),
  ('66666666-6666-6666-6666-666666666666', 'Guest')
ON CONFLICT (id) DO UPDATE SET
  display_name = EXCLUDED.display_name;

-- Option 2: Create profiles for any existing auth users that don't have profiles
INSERT INTO profiles (id, display_name)
SELECT 
  au.id,
  CASE 
    WHEN au.email LIKE '%bob%' THEN 'Bob'
    WHEN au.email LIKE '%carl%' THEN 'Carl'
    WHEN au.email LIKE '%ron%' THEN 'Ron'
    WHEN au.email LIKE '%david%' THEN 'David'
    WHEN au.email LIKE '%jeff%' THEN 'Jeff'
    WHEN au.email LIKE '%guest%' THEN 'Guest'
    ELSE split_part(au.email, '@', 1)
  END as display_name
FROM auth.users au
LEFT JOIN profiles p ON au.id = p.id
WHERE p.id IS NULL
ON CONFLICT (id) DO NOTHING;

-- Verify the golfers were added
SELECT 'Golfers added to profiles table' as status;
SELECT id, display_name, created_at FROM profiles ORDER BY display_name;

-- Show total count
SELECT COUNT(*) as total_profiles FROM profiles;
