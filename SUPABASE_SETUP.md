# Supabase Setup Guide

## 1. Environment Variables

Create a `.env.local` file in your project root with the following variables:

```env
VITE_SUPABASE_URL=your_supabase_project_url_here
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key_here
```

## 2. Get Your Supabase Credentials

1. Go to your Supabase project dashboard
2. Navigate to Settings > API
3. Copy your Project URL and anon/public key
4. Replace the placeholder values in `.env.local`

## 3. Database Schema

Make sure your Supabase database has a `rounds` table with the following structure:

```sql
CREATE TABLE rounds (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  date DATE NOT NULL,
  course_name TEXT NOT NULL,
  score INTEGER NOT NULL,
  par INTEGER,
  putts INTEGER,
  fairways_hit INTEGER,
  greens_in_regulation INTEGER,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

## 4. Row Level Security (RLS)

If you want to enable user authentication later, you can add RLS policies:

```sql
-- Enable RLS
ALTER TABLE rounds ENABLE ROW LEVEL SECURITY;

-- Allow all operations for now (you can restrict this later)
CREATE POLICY "Allow all operations" ON rounds FOR ALL USING (true);
```

## 5. Test the Connection

Run the development server and check the browser console for any connection errors:

```bash
npm run dev
```

The app will throw an error if the environment variables are missing or invalid.
