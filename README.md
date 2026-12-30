# Golf Group Tracker

A golf group management system built with Vite, React, Tailwind CSS, and Supabase.

## Features

- **Authentication**: Email and password login, with password reset. The sign-in screen does not offer new accounts.
- **Round Management**: Set up a round, score it hole by hole, confirm scores, and settle up
- **One-screen setup**: Tap each player onto a team; tees and handicaps carry over from each player's last round
- **Four built-in courses**: Heritage Golf Links, Bear's Best Atlanta, and the Chateau and Woodlands courses at Chateau Elan, each with its own tees, pars, stroke indexes and yardages. Changing the course in round setup changes everyone's tee and Round HCP to suit
- **Optional team bet**: With two or three players, the team bet starts off and nobody picks a team. A switch in round setup, or the round's Edit screen, turns it on
- **Quota**: Pick it in round setup, on top of the standard bets or on its own, or turn it on later from the round's Edit screen. Each player's quota is 36 minus Round HCP; bogey is 1 point, par 2, birdie 4 and eagle or better 8, on gross scores. The most points past their quota wins, and it pays like the other bets. Score cards show each player's points against their quota. At a course with no built-in scorecard the app can't count points, so the winner is picked by hand
- **Bet amount**: Set what each loser pays per bet when starting a round ($5 unless changed). The round's creator can change it at settle-up, before closing
- **Handicap calculator**: At a built-in course, type a new GHIN index and Round HCP is worked out from the player's tee (men's ratings; Red at Bear's Best, Black at Chateau and Burgundy at Woodlands have none, so Round HCP is typed there)
- **Group scoring**: One screen per hole for the whole group, with plus and minus buttons that save as you tap and the next hole button always in reach. A tee shot, putts or a note entered before the score stay on the phone until the score is in
- **Heritage hole photos**: Heritage Golf Links scoring uses a full-screen aerial photo of the hole, with the scoring controls on dark cards that stay readable in sunlight. Other courses keep the plain scoring layout
- **Live scores**: Scores entered on one phone show on the others, and scores entered with no signal are sent when it returns
- **Live leaderboard**: One line on the scoring screen shows who leads in holes won, or that the group is all square. Each golfer’s card shows their score to par and holes won, and on a par 3 with a greenie bet, a button for who won it
- **Round stats**: Putts, tee shots, first-putt distance, bunker shots, penalty shots, and notes for each player who tracked them
- **My game**: The Season tab shows a player’s averages, last five rounds, trend line, and hardest and easiest holes. Tapping someone on the Players tab shows theirs, from rounds you were both in. Figures that need par use rounds at the built-in courses, and hardest and easiest holes use Heritage
- **Course mapping**: A player you name as mapper stands at each tee, green and hazard to record it, or walks around it to trace it. Works with no signal while the app is open
- **Live yardages**: Front, middle and back of the green from where you stand, and how far to reach and clear each hazard, on mapped holes
- **Weather and plays-like**: Temperature and wind for the hole. The round's manager can also allow a plays-like estimate, which the Rules of Golf do not permit, so it starts off
- **Hole notes and pins**: A lasting note for each hole, typed or pasted in for the whole course, and today's pin shared with everyone in the round
- **Shot tracking**: Log the club for each shot on your own score card, or also mark each ball with GPS and see your usual total distance for each club. After the round, see which clubs you hit off the tee and how often they hit. Off until you turn it on, and only you can see them
- **Scorecard**: Hole-by-hole gross scores for a built-in course, with par, stroke index, and tee yardage
- **Player Management**: Add or remove players and change teams, tees and handicaps from a round's Edit screen
- **Deleting a Round**: The round's creator can delete it from the Edit screen until it is finished. Finished rounds can't be deleted
- **Profile photos**: Players can add a photo from their phone. Carl Valentino’s, Bob Gansel’s, Ron Ferriero’s, Nick Thomason’s, and Jeff Peterson’s photos are included, including when a profile uses just a first name, and photos show on the player list, season totals, and score cards. A photo chosen on the phone replaces the included picture. An old web photo address can be cleared from the player screen.
- **Confirming scores**: Every hole is listed for each player, with scores far from par shaded, and the manager can open any hole to fix it
- **Who pays whom**: Settle-up turns the bets into a short list of payments, such as Bob pays Carl $20
- **Past rounds**: Each round in the list shows your score, who won the most, and what you won or lost
- **Results Tracking**: Winners for each bet (front, back, overall, net, teams, quota, greenies) are proposed from the scorecard and confirmed by the round's creator
- **Home screen**: Your last result, this calendar year's money, and one button to start or resume a round. Past rounds are one tap away
- **Install help**: The Home screen's Install app link gives an Install button on Android and the Add to Home Screen steps on iPhone. Not now hides it for 30 days; the Install app link beside Sign out always brings it back
- **Points & Payouts**: Automatic points calculation and payout distribution
- **Ledger System**: Complete transaction history with player totals

## Prerequisites

- Node.js 18+ and npm
- A Supabase account and project

## Setup Instructions

### 1. Database Setup

**New project:** in your Supabase SQL editor, run the files in `sql/` in number order, from `01_schema.sql` to `31_quota_and_bet_amount.sql`. Skip `06_add_test_golfers.sql` unless you want sample golfers.

**Existing project:** run `sql/19_security_and_payout_fixes.sql` if you have not already, then run the current `sql/20_heritage_course_holes.sql`, `sql/21_round_flow.sql`, `sql/22_live_scores.sql`, `sql/23_app_improvements.sql`, `sql/24_shot_logging.sql`, `sql/25_course_mapping.sql`, `sql/26_round_advice.sql`, `sql/27_hole_knowledge.sql`, `sql/28_shot_tracking.sql`, `sql/29_club_logging.sql`, `sql/30_delete_round.sql`, and `sql/31_quota_and_bet_amount.sql`. The security file replaces all access policies on the app's tables with a known set, and is safe to run again. The Heritage file adds the home-course hole details. The round-flow file adds per-player tees, handicaps, hole stats, and score confirmation. The live-scores file lets phones see each other's scores as they are entered; without it they catch up about every 15 seconds. The improvements file records which SQL files have been applied, stores profile photos as files, and lets closing a round mark it closed. The shot-logging file adds bunker and penalty counts, plus the wider tee-shot misses. Files 25 to 31 add course mapping, the plays-like switch, hole notes and pins, shot tracking, logging clubs without GPS, deleting an unfinished round, Quota, and the bet amount. Until each one is run, the app works as before and leaves that feature out.

**Course mappers:** only people you name can map the course and edit its notes. After running `25_course_mapping.sql`, add each one with their sign-in email:

```sql
insert into course_mappers (course_id, player_id)
select courses.id, users.id
from courses, auth.users as users
where courses.name = 'Heritage Golf Links' and users.email = 'you@example.com'
on conflict do nothing;
```

To see which files are recorded, run `select filename, applied_at from schema_migrations order by filename;`.

Files in `sql/archive/` are from previous migrations and should not be used. Some of them create policies that let every user see or change everything.

Then, in the Supabase dashboard under Authentication:

- **URL Configuration:** set the Site URL to your deployed address and add it to the redirect URLs, so password reset emails open the app.
- **Sign-ups:** once your group has registered, turn off new user sign-ups. Anyone who signs up can see player names and handicaps.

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

### Running Against a Local Database (optional)

The app needs Supabase's login and API services, not just Postgres. The Supabase CLI runs all of them locally in Docker:

```bash
npx supabase init
```

In the new `supabase/config.toml`, set `site_url = "http://localhost:5173"`, then:

```bash
npx supabase start
for f in sql/[0-9]*.sql; do
  psql -v ON_ERROR_STOP=1 -f "$f" postgresql://postgres:postgres@localhost:54322/postgres || break
done
```

Put the API URL and the anon (or publishable) key that `supabase start` prints into `.env.local`, then run `npm run dev`. Password reset emails are captured at `http://localhost:54324`.

## Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production (includes automatic cleanup)
- `npm run preview` - Preview production build locally
- `npm run clean` - Clean build artifacts and cache
- `npm test` - Run the unit tests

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

### Install on a Phone

The deployed site must use HTTPS.

- **iPhone:** open it in Safari, tap Share (on recent versions, tap ••• by the address first), scroll down to Add to Home Screen, then tap Add. The installed app asks you to sign in again the first time.
- **Android:** open it in Chrome and tap Install app on the Home screen, or tap the menu, then Add to Home screen or Install app

The installed app opens without a signal, but loading a round needs a connection. Keep the app open during a round: yardages, notes, pins, shots and scores then carry on through dead spots, and anything unsent goes when the signal returns.

### Environment Variables in Production

Make sure to set these environment variables in your hosting platform:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

## Project Structure

```
golf-tracker/
├── src/
│   ├── App.jsx                    # Sign-in and the round, season, and players screens
│   ├── main.jsx                   # React entry point and service worker updates
│   ├── HoleScoring.jsx            # In components/: hole-by-hole scoring
│   ├── useRoundScores.js          # Live scores and the offline save queue
│   ├── seasonStats.js             # Stats over all of a player's rounds
│   ├── geo.js                     # Distances, bearings and shapes on the ground
│   ├── gpsPosition.js             # The one location watch the whole app shares
│   ├── offlineQueue.js            # Keeps unsent changes on the phone until they arrive
│   ├── holeGeometry.js            # Yardages to greens and hazards
│   ├── playsLike.js               # Wind, temperature and climb as extra yards
│   ├── holeNotes.js               # Splits pasted notes by hole
│   ├── shots.js                   # Shot distances and club averages
│   ├── installPrompt.js           # Which install help each phone gets
│   ├── components/                # Setup, scoring, confirm, settle-up, players
│   └── index.css                  # Global styles (Tailwind)
├── sql/
│   ├── 01_schema.sql              # Database schema
│   ├── 19_security_and_payout_fixes.sql  # Current policies and payout rules
│   ├── 20_heritage_course_holes.sql      # Heritage Golf Links hole details
│   ├── 21_round_flow.sql                 # Round setup, hole stats, and confirmation
│   ├── 22_live_scores.sql                # Live score updates between phones
│   ├── 23_app_improvements.sql           # Applied-file record, photo storage, close status
│   ├── 24_shot_logging.sql               # Bunker, penalty, and tee-shot counts
│   ├── 25_course_mapping.sql             # Mapped tees, greens and hazards, and who may map
│   ├── 26_round_advice.sql               # Whether a round allows plays-like
│   ├── 27_hole_knowledge.sql             # Hole notes and each round's pins
│   ├── 28_shot_tracking.sql              # Each player's own shots and clubs
│   ├── 29_club_logging.sql               # Shots logged by club, with no position
│   ├── 30_delete_round.sql               # Deleting a round that is not finished
│   ├── 31_quota_and_bet_amount.sql       # Quota as a bet, and each round's bet amount
│   └── archive/                   # Historical migration files (unused)
├── .github/workflows/ci.yml       # Tests and production build on each pull request
├── .env.example                   # Environment variables template
└── package.json                   # Dependencies and scripts
```

## Database Schema Overview

- **profiles** - User profiles with display name and handicap
- **rounds** - Golf rounds with date, course, and tee set
- **round_players** - Player participation in rounds
- **scores** - Per-hole gross strokes
- **course_holes** - Par and handicap stroke index for each course hole
- **course_tees** - Tees for a course
- **course_hole_yardages** - Yardage for each hole and tee
- **round_categories** - Category weights for pot distribution
- **round_results** - Winners per category per round
- **points_ledger** - Points transactions and payouts
- **course_features** - Mapped tees, greens, aim points and hazards for each hole
- **course_mappers** - Who may map a course and edit its notes
- **hole_knowledge** - A lasting note and the climb for each hole
- **round_pins** - Pin position for each hole of a round
- **shots** - Shots a player logged or marked, readable only by that player
- **player_clubs** - A player's bag and typed carries, readable only by that player

## Security

- Row Level Security (RLS) enabled on all tables
- Users can only access rounds they participate in or created
- Only a round's creator can edit it, add winners or close it, or delete it before it is finished
- Email, phone, GHIN and notes are visible only to people who have shared a round
- A player's location stays on their phone, except for the shots and course features they choose to save. Weather requests use the green's position to about half a mile, never the player's
- Email and password authentication via Supabase Auth
- Environment variables protected by `.gitignore`

## Troubleshooting

**Issue**: "No data showing after login"
- Verify you ran all the SQL files in order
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