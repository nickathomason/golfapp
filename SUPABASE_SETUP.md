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

## 3. Database Schema and Security

Follow "Database Setup" in [README.md](README.md).

## 4. Test the Connection

Run the development server and check the browser console for any connection errors:

```bash
npm run dev
```

The app will throw an error if the environment variables are missing or invalid.
