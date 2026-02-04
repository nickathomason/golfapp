-- Add email column to profiles table
-- Run this in your Supabase SQL Editor

-- Check if email column exists, if not add it
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT FROM information_schema.columns 
    WHERE table_name = 'profiles' AND column_name = 'email'
  ) THEN
    ALTER TABLE profiles ADD COLUMN email TEXT;
  END IF;
END $$;

-- Update existing profiles with email from auth.users
UPDATE profiles 
SET email = auth.users.email 
FROM auth.users 
WHERE profiles.id = auth.users.id 
AND profiles.email IS NULL;

-- Verify the change
SELECT 'Email column added to profiles table' as status;
SELECT COUNT(*) as profiles_with_email FROM profiles WHERE email IS NOT NULL;
