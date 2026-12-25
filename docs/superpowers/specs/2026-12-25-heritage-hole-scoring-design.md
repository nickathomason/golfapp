# Heritage Golf Links hole-by-hole scoring

## Goal

Heritage Golf Links rounds can keep a hole-by-hole gross score. The scorecard shows par, stroke index, and the yardage for the tee played. Front, back, and total come from the holes entered. Bet winners stay a manual pick.

## Scope

- Only rounds whose course name is Heritage Golf Links, matched without regard to case or surrounding spaces.
- Tees for a Heritage round: Black, Blue, Member, White, Red.
- Member yardage is the circled white-or-blue yardage on each hole. Member totals 6,221 yards.
- Gross strokes only. Net scores, greenies, automatic winners, and other courses are out of scope.
- A player can edit their own holes. The round creator can edit any player's holes. Everyone in the round can view the card.
- Scores stay editable after payouts, because closing a round does not lock scores today.

## Course data

| Hole | Par | Stroke index | Black | Blue | Member | White | Red |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 5 | 9 | 528 | 492 | 492 | 455 | 427 |
| 2 | 4 | 7 | 381 | 347 | 347 | 311 | 206 |
| 3 | 3 | 17 | 143 | 116 | 116 | 92 | 66 |
| 4 | 4 | 1 | 431 | 416 | 345 | 345 | 276 |
| 5 | 3 | 11 | 253 | 221 | 171 | 171 | 123 |
| 6 | 4 | 15 | 391 | 362 | 362 | 338 | 197 |
| 7 | 4 | 5 | 417 | 390 | 390 | 359 | 316 |
| 8 | 5 | 13 | 515 | 492 | 492 | 439 | 398 |
| 9 | 4 | 3 | 442 | 421 | 377 | 377 | 306 |
| Out | 36 | | 3501 | 3257 | 3092 | 2887 | 2315 |
| 10 | 4 | 14 | 363 | 355 | 355 | 317 | 271 |
| 11 | 3 | 8 | 237 | 220 | 182 | 182 | 135 |
| 12 | 4 | 6 | 414 | 395 | 366 | 366 | 284 |
| 13 | 4 | 16 | 371 | 340 | 340 | 313 | 261 |
| 14 | 5 | 12 | 538 | 511 | 511 | 492 | 437 |
| 15 | 5 | 4 | 496 | 474 | 474 | 419 | 387 |
| 16 | 3 | 18 | 123 | 115 | 115 | 106 | 93 |
| 17 | 4 | 10 | 406 | 377 | 377 | 344 | 279 |
| 18 | 4 | 2 | 426 | 409 | 409 | 324 | 192 |
| In | 36 | | 3374 | 3196 | 3129 | 2863 | 2339 |
| Total | 72 | | 6875 | 6453 | 6221 | 5750 | 4654 |

Men's and ladies' stroke indexes are the same on this card, so one stroke index is stored.

## Storage

- Seed the course and hole rows in `sql/20_heritage_course_holes.sql`.
- `course_holes` stores par and stroke index.
- `course_tee_yards` stores yards by tee and hole.
- Player strokes stay in the existing `scores` table.
- Signed-in users can read the course hole tables. The app does not edit them.
- If those tables are missing or empty, the scorecard uses the same Heritage numbers bundled in the app so the card can still be shown. Saving strokes still needs the existing `scores` table.

## Round screen

- Creating a Heritage round offers the five Heritage tees. Other courses keep Gold, Blue, Member, White, and Red.
- Round admin uses the same Heritage tee list when the course is Heritage.
- On a Heritage round, the scorecard appears above the player list.
- The card shows two nines. Each nine lists hole, par, stroke index, and yards for the round tee, then one row per player.
- A score field accepts a whole number from 1 to 20. Clearing the field removes that hole's score.
- Front, back, and total add the holes entered so far. A nine that is not finished shows how many of its holes have a score.
- If the round tee is not one of the five Heritage tees, par and stroke index still show, and the yards row says to set a Heritage tee.

## Errors

- A failed save keeps the previous saved score and shows the error.
- A score outside 1 to 20 is rejected before it is saved.
- Offline, the existing offline banner stays, and a save fails until the connection returns.
