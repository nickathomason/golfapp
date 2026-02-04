-- Add test golfers for testing purposes
-- Run this in your Supabase SQL Editor

-- Note: These UUIDs are randomly generated for testing
-- The profiles won't have associated auth users, but they can be added to rounds

insert into profiles (id, display_name, email, handicap_index)
values
  (gen_random_uuid(), 'Bob', 'bob@example.com', 12.5),
  (gen_random_uuid(), 'Carl', 'carl@example.com', 8.2),
  (gen_random_uuid(), 'Ron', 'ron@example.com', 15.0)
on conflict (id) do nothing;
