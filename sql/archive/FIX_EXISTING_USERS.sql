-- Fix Existing Users Without Profiles
-- Run this in your Supabase SQL Editor to create profiles for existing users

-- Create profiles for any auth users that don't have profiles yet
INSERT INTO public.profiles (id, display_name, email)
SELECT 
  au.id,
  COALESCE(au.raw_user_meta_data->>'display_name', split_part(au.email, '@', 1)) as display_name,
  au.email
FROM auth.users au
LEFT JOIN public.profiles p ON au.id = p.id
WHERE p.id IS NULL
ON CONFLICT (id) DO NOTHING;

-- Verify the fix worked
SELECT 
  'Users with profiles: ' || COUNT(*) as status
FROM public.profiles;

SELECT 
  'Auth users: ' || COUNT(*) as status
FROM auth.users;
