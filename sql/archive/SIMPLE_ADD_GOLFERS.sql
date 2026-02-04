-- Simple Add Golfers Script
-- Run this in your Supabase SQL Editor

-- First, manually create the auth users in Supabase Dashboard:
-- 1. Go to Authentication > Users
-- 2. Click "Add User" for each golfer:
--    - Bob: bob@golftracker.local
--    - Carl: carl@golftracker.local  
--    - Ron: ron@golftracker.local
--    - David: david@golftracker.local
--    - Jeff: jeff@golftracker.local
--    - Guest: guest@golftracker.local

-- After creating the auth users, run this script to create their profiles:

-- Create profiles for the golfers (replace UUIDs with actual auth user IDs)
-- You can get the UUIDs from the Authentication > Users section

-- Example (replace with actual UUIDs from your auth.users table):
INSERT INTO profiles (id, display_name) VALUES
  ('REPLACE_WITH_BOB_UUID', 'Bob'),
  ('REPLACE_WITH_CARL_UUID', 'Carl'),
  ('REPLACE_WITH_RON_UUID', 'Ron'),
  ('REPLACE_WITH_DAVID_UUID', 'David'),
  ('REPLACE_WITH_JEFF_UUID', 'Jeff'),
  ('REPLACE_WITH_GUEST_UUID', 'Guest')
ON CONFLICT (id) DO UPDATE SET
  display_name = EXCLUDED.display_name;

-- Alternative: Create profiles for any auth users that don't have profiles yet
INSERT INTO profiles (id, display_name)
SELECT 
  au.id,
  CASE 
    WHEN au.email = 'bob@golftracker.local' THEN 'Bob'
    WHEN au.email = 'carl@golftracker.local' THEN 'Carl'
    WHEN au.email = 'ron@golftracker.local' THEN 'Ron'
    WHEN au.email = 'david@golftracker.local' THEN 'David'
    WHEN au.email = 'jeff@golftracker.local' THEN 'Jeff'
    WHEN au.email = 'guest@golftracker.local' THEN 'Guest'
    ELSE split_part(au.email, '@', 1)
  END as display_name
FROM auth.users au
LEFT JOIN profiles p ON au.id = p.id
WHERE p.id IS NULL
ON CONFLICT (id) DO NOTHING;

-- Verify the golfers were added
SELECT 'Golfers added to profiles table' as status;
SELECT p.display_name, p.id, au.email 
FROM profiles p 
LEFT JOIN auth.users au ON p.id = au.id 
WHERE p.display_name IN ('Bob', 'Carl', 'Ron', 'David', 'Jeff', 'Guest')
ORDER BY p.display_name;
