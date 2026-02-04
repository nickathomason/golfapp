-- Golf Tracker Database Schema
-- Run these commands in your Supabase SQL Editor

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Profiles table (user profiles)
CREATE TABLE IF NOT EXISTS profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  display_name TEXT,
  email TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Rounds table (golf rounds)
CREATE TABLE IF NOT EXISTS rounds (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  played_on DATE NOT NULL,
  course TEXT,
  tee_set TEXT,
  created_by UUID REFERENCES profiles(id),
  is_closed BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. Round players table (players in each round)
CREATE TABLE IF NOT EXISTS round_players (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  round_id UUID REFERENCES rounds(id) ON DELETE CASCADE,
  player_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(round_id, player_id)
);

-- 4. Round results table (winners for different categories)
CREATE TABLE IF NOT EXISTS round_results (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  round_id UUID REFERENCES rounds(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  player_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 5. Points ledger table (tracking points and payouts)
CREATE TABLE IF NOT EXISTS points_ledger (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  round_id UUID REFERENCES rounds(id) ON DELETE CASCADE,
  player_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  points DECIMAL(10,2) NOT NULL,
  reason TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_rounds_played_on ON rounds(played_on);
CREATE INDEX IF NOT EXISTS idx_round_players_round_id ON round_players(round_id);
CREATE INDEX IF NOT EXISTS idx_round_results_round_id ON round_results(round_id);
CREATE INDEX IF NOT EXISTS idx_points_ledger_round_id ON points_ledger(round_id);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers for updated_at
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_rounds_updated_at BEFORE UPDATE ON rounds FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to close a round and calculate payouts
CREATE OR REPLACE FUNCTION close_round(p_round UUID)
RETURNS VOID AS $$
DECLARE
  result_record RECORD;
  points_value DECIMAL(10,2);
BEGIN
  -- Mark round as closed
  UPDATE rounds SET is_closed = TRUE WHERE id = p_round;
  
  -- Calculate points for each result
  FOR result_record IN 
    SELECT * FROM round_results WHERE round_id = p_round
  LOOP
    -- Assign points based on category
    CASE result_record.category
      WHEN 'front' THEN points_value := 1.0;
      WHEN 'back' THEN points_value := 1.0;
      WHEN 'overall' THEN points_value := 2.0;
      WHEN 'net_overall' THEN points_value := 2.0;
      WHEN 'teams' THEN points_value := 1.5;
      WHEN 'greenie_1' THEN points_value := 0.5;
      WHEN 'greenie_2' THEN points_value := 0.5;
      WHEN 'greenie_3' THEN points_value := 0.5;
      WHEN 'greenie_4' THEN points_value := 0.5;
      ELSE points_value := 1.0;
    END CASE;
    
    -- Insert points into ledger
    INSERT INTO points_ledger (round_id, player_id, points, reason)
    VALUES (p_round, result_record.player_id, points_value, result_record.category);
  END LOOP;
END;
$$ LANGUAGE plpgsql;

-- Row Level Security (RLS) Policies
-- Enable RLS on all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE rounds ENABLE ROW LEVEL SECURITY;
ALTER TABLE round_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE round_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE points_ledger ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY "Users can view all profiles" ON profiles FOR SELECT USING (true);
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users can insert own profile" ON profiles FOR INSERT WITH CHECK (auth.uid() = id);

-- Rounds policies
CREATE POLICY "Users can view all rounds" ON rounds FOR SELECT USING (true);
CREATE POLICY "Users can create rounds" ON rounds FOR INSERT WITH CHECK (auth.uid() = created_by);
CREATE POLICY "Users can update rounds they created" ON rounds FOR UPDATE USING (auth.uid() = created_by);

-- Round players policies
CREATE POLICY "Users can view round players" ON round_players FOR SELECT USING (true);
CREATE POLICY "Users can join rounds" ON round_players FOR INSERT WITH CHECK (auth.uid() = player_id);

-- Round results policies
CREATE POLICY "Users can view round results" ON round_results FOR SELECT USING (true);
CREATE POLICY "Users can add results" ON round_results FOR INSERT WITH CHECK (true);

-- Points ledger policies
CREATE POLICY "Users can view points ledger" ON points_ledger FOR SELECT USING (true);
CREATE POLICY "System can insert points" ON points_ledger FOR INSERT WITH CHECK (true);

-- Insert some sample data (optional)
-- INSERT INTO profiles (id, display_name, email) VALUES 
--   ('00000000-0000-0000-0000-000000000001', 'John Doe', 'john@example.com'),
--   ('00000000-0000-0000-0000-000000000002', 'Jane Smith', 'jane@example.com');
