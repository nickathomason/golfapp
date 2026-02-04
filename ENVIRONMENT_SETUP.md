# Environment Setup

## Step 1: Get Your Supabase Credentials

1. Go to your Supabase project dashboard: https://supabase.com/dashboard
2. Select your project
3. Go to **Settings** → **API**
4. Copy the following values:
   - **Project URL** (starts with `https://`)
   - **anon public** key (starts with `eyJ`)

## Step 2: Configure Environment Variables

Edit the `.env.local` file in your project root and add:

```env
VITE_SUPABASE_URL=https://rruxahevlukbyvttvukv.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJydXhhaGV2bHVrYnl2dHR2dWt2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjkxNzgxODgsImV4cCI6MjA4NDc1NDE4OH0.17RtLk-VP1Bgo6FOMSj5MHVza_iyI9DTxBfZOERKH7I```

**Replace the placeholder values with your actual Supabase credentials.**

## Step 3: Verify Setup

After adding your credentials, run:
```bash
npm run dev
```

The app should start without connection errors. If you see errors about missing environment variables, double-check your `.env.local` file.

## Security Notes

- ✅ `.env.local` is already in `.gitignore` (won't be committed to git)
- ✅ Only use the **anon public** key, never the service role key
- ✅ The `VITE_` prefix makes these variables available to the frontend
