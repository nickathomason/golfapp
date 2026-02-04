# Golf Group Tracker

A golf group management system built with Vite, React, Tailwind CSS, and Supabase.

## Features

- **Authentication**: Magic link email login
- **Round Management**: Create and manage golf rounds
- **Player Management**: Add/remove players from rounds
- **Results Tracking**: Track winners across multiple categories (front, back, overall, net, teams, greenies)
- **Points & Payouts**: Automatic points calculation and payout distribution
- **Ledger System**: Complete transaction history with player totals

## Prerequisites

- Node.js 18+ and npm
- A Supabase account and project

## Setup Instructions

### 1. Database Setup

In your Supabase project SQL editor, run these files **in order**:

1. `sql/01_schema.sql` - Creates all tables, triggers, and functions
2. `sql/02_rls_rpc.sql` - Sets up Row Level Security policies and RPC functions

**Important**: Use only these two SQL files. Files in `sql/archive/` are from previous migrations and should not be used.

### 2. Environment Configuration

1. Copy the example environment file:
   ```bash
   cp .env.example .env.local
   ```

2. Edit `.env.local` and add your Supabase credentials:
   ```
   VITE_SUPABASE_URL=your_supabase_project_url
   VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
   ```

   Find these values in your Supabase project settings under API.

### 3. Install Dependencies

```bash
npm install
```

### 4. Run Development Server

```bash
npm run dev
```

The app will open at `http://localhost:5173`

## Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production (includes automatic cleanup)
- `npm run preview` - Preview production build locally
- `npm run clean` - Clean build artifacts and cache

## Deployment

### Build for Production

```bash
npm run build
```

This creates an optimized production build in the `dist/` directory.

### Deploy to Hosting Platform

The `dist/` folder can be deployed to any static hosting service:

- **Vercel**: Connect your Git repo or use Vercel CLI
- **Netlify**: Drag & drop the `dist/` folder or connect Git
- **Cloudflare Pages**: Connect Git repo
- **GitHub Pages**: Push `dist/` to `gh-pages` branch

### Environment Variables in Production

Make sure to set these environment variables in your hosting platform:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

## Project Structure

```
golf-tracker/
├── src/
│   ├── App.jsx                    # Main application component
│   ├── main.jsx                   # React entry point
│   ├── supabaseClient.js          # Supabase client configuration
│   ├── components/
│   │   └── RoundAdmin.jsx         # Player management component
│   └── index.css                  # Global styles (Tailwind)
├── sql/
│   ├── 01_schema.sql              # Database schema
│   ├── 02_rls_rpc.sql             # Security policies & RPC functions
│   └── archive/                   # Historical migration files (unused)
├── .env.example                   # Environment variables template
├── .gitignore                     # Git ignore rules
├── index.html                     # HTML entry point
├── package.json                   # Dependencies and scripts
├── tailwind.config.js             # Tailwind configuration
├── postcss.config.js              # PostCSS configuration
└── vite.config.js                 # Vite configuration
```

## Database Schema Overview

- **profiles** - User profiles with display name and handicap
- **rounds** - Golf rounds with date, course, and tee set
- **round_players** - Player participation in rounds
- **scores** - Per-hole scoring (schema ready, UI not implemented)
- **round_categories** - Category weights for pot distribution
- **round_results** - Winners per category per round
- **points_ledger** - Points transactions and payouts

## Security

- Row Level Security (RLS) enabled on all tables
- Users can only access rounds they participate in
- Magic link authentication via Supabase Auth
- Environment variables protected by `.gitignore`

## Troubleshooting

**Issue**: "No data showing after login"
- Verify you ran both SQL files in order
- Check your `.env.local` has correct Supabase credentials
- Check browser console for errors

**Issue**: "Can't create rounds"
- Ensure your user profile was created (happens automatically on first login)
- Check Supabase logs for RLS policy errors

**Issue**: "Build fails"
- Delete `node_modules/` and run `npm install` again
- Clear Vite cache with `npm run clean`

## License

Private project - All rights reserved.