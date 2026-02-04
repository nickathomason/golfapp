-- Function to create golfers with auth users and profiles
-- This requires the service role key to be used

-- Create a function to add a golfer
CREATE OR REPLACE FUNCTION add_golfer(
  golfer_name TEXT,
  golfer_email TEXT DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
  user_id UUID;
  email_address TEXT;
BEGIN
  -- Generate email if not provided
  IF golfer_email IS NULL THEN
    email_address := LOWER(golfer_name) || '@golftracker.local';
  ELSE
    email_address := golfer_email;
  END IF;
  
  -- Create auth user (this requires service role)
  INSERT INTO auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    recovery_sent_at,
    last_sign_in_at,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at,
    confirmation_token,
    email_change,
    email_change_token_new,
    recovery_token
  ) VALUES (
    (SELECT id FROM auth.instances LIMIT 1),
    gen_random_uuid(),
    'authenticated',
    'authenticated',
    email_address,
    crypt('password123', gen_salt('bf')),
    NOW(),
    NOW(),
    NOW(),
    '{"provider":"email","providers":["email"]}',
    '{"display_name":"' || golfer_name || '"}',
    NOW(),
    NOW(),
    '',
    '',
    '',
    ''
  ) RETURNING id INTO user_id;
  
  -- Create profile
  INSERT INTO profiles (id, display_name)
  VALUES (user_id, golfer_name);
  
  RETURN user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Add the 6 golfers
SELECT add_golfer('Bob');
SELECT add_golfer('Carl');
SELECT add_golfer('Ron');
SELECT add_golfer('David');
SELECT add_golfer('Jeff');
SELECT add_golfer('Guest');

-- Verify the golfers were created
SELECT 'Golfers created successfully' as status;
SELECT p.display_name, p.id, au.email 
FROM profiles p 
JOIN auth.users au ON p.id = au.id 
WHERE p.display_name IN ('Bob', 'Carl', 'Ron', 'David', 'Jeff', 'Guest')
ORDER BY p.display_name;

-- Clean up the function
DROP FUNCTION add_golfer(TEXT, TEXT);
