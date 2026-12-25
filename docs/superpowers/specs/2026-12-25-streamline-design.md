# Fewer taps: streamlining the round

## Goal

A round should take as few taps as possible on a phone, from opening the app to paying out. The work is split into seven changes, built in this order, one pull request each.

## 1. Score the whole group on one hole screen

- The hole screen lists every player in the round. Each has a minus and a plus button.
- The first tap on either button sets par. Each tap after that moves the score by one, between 1 and 20.
- There is no Save button. A change is written about half a second after the last tap, and straight away when the hole changes, the round is finished, or the phone is locked.
- A write that fails stays on the screen and is counted in a notice with a Try again button.
- Putts, tee shot, first putt distance and a note sit in a panel under each player that opens on request. The app remembers on this phone whose panel is open.
- Putts and notes entered before the score are kept on the screen and written once the score is in.
- A player can change their own row. The round's creator can change every row.
- A strip of 18 hole buttons jumps to any hole and marks the holes where everyone has a score.
- Finishing with holes unscored asks first and names the holes.

## 2. Open on the round in progress

- The home screen shows one main button: resume the unfinished round, or start a round.
- Opening a round that is being scored goes to the first hole that is missing a score.

## 3. Settle-up filled in from the scorecard

The app proposes each winner; the round's creator can change any of them before closing.

- **Strokes.** The lowest Round HCP in the group gets no strokes. Everyone else gets the difference, one stroke on each hole whose handicap number is at or below that difference. Example: Ron 11 and Nick 15, so Nick gets a stroke on handicap holes 1 to 4.
- **Front 9, Back 9, Overall.** Holes won. A hole is won by the player with the lowest net score on it; when the lowest score is shared, nobody wins that hole. Front counts holes 1 to 9, Back counts 10 to 18, Overall is the two added together. The most holes won takes the bet.
- **Net Score.** Lowest 18-hole gross minus Round HCP.
- **Teams.** Both partners' net totals added together. The lower team wins, and both partners are winners.
- **Greenies.** The round's creator picks the winner on the hole screen of each par 3 (holes 3, 5, 11 and 16 at Heritage), in that order: Greenie 1 to 4. They can also be picked at settle-up.
- **Ties.** Everyone tied is a winner and they split the pot.
- A wrong winner can be removed. The screen shows what each player wins or owes, and closing asks for confirmation.
- Winners are saved when the round is closed. A closed round can be reopened by its creator to change them.
- The hole screen marks who gets a stroke on the hole and says who won it once everyone has a score.

## 4. One-screen setup

- Date, course, players, tees, handicaps and teams are on one screen.
- Teams are set by tapping each name onto Team 1 or Team 2. There is still no default pairing.
- In an even group, filling one team puts everyone left on the other team. Four players take two taps.
- Tees, Round HCP and GHIN index start from each player's last round, and fall back to the regular foursome's values.
- A regular can sit out and another player can be added from the same screen.

## 5. Live scores and weak signal

- Scores entered on another phone appear without a reload. This uses Supabase Realtime and needs `sql/22_live_scores.sql`.
- The hole screen also re-reads the round's scores every 15 seconds and when the app comes back to the front, so phones stay in step if a live update is missed or the SQL has not been run.
- Scores entered without a signal are kept on the phone and sent when the signal returns. They survive closing the app, and go out the next time the round's hole screen is open.
- A score that has not been sent is never replaced by one from another phone. When two phones change the same player and hole, the last one to reach Supabase wins.
- The round cannot be finished while this phone still holds unsent scores.
- A save that Supabase refuses is shown as an error, not as a weak signal.

## 6. Navigation and styling

- A tab bar at the bottom of the screen replaces the tabs at the top. It stays clear of the phone's home indicator.
- The title bar is gone. "Sign out" sits under the home, leaderboard and players screens, and is left off the round and setup screens.
- Each screen has one main button, in the same green. On the confirm screen the manager's is "Confirm all and settle up"; a player's is "Confirm my score". The manager can also go back to scoring to fix a score.
- Messages appear on the page, not in pop-up alerts.
- The round's Edit screen sets each player's team, tee and Round HCP, adds or removes a player (removing asks first), and turns bets on or off. The "Add all" and "Remove all" buttons are gone.
- On a phone, the players screen shows the list or one player, not both.
- Money reads +$15.00 and −$5.00 everywhere.

## 7. Stats

- Putts, tee shots, first-putt distances and notes are shown per player for a round, under "Putts and tee shots" on the settle-up and closed screens.
- Putts: total, average a hole, one-putts, and three-putts or worse. Tee shots: how many were hit, and the misses by direction. First putt: average distance.
- Only holes where the stat was entered are counted. Players who entered nothing are left out, and the section is hidden when nobody entered anything.
