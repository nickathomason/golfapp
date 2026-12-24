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
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key```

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
