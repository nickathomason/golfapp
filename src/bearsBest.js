export const BEARS_BEST_COURSE_NAME = "Bear's Best Atlanta"

export const BEARS_BEST_TEE_OPTIONS = ['Gold', 'Nicklaus', 'Blue', 'Blue/White', 'White', 'Red']

// Men's ratings from the scorecard. Red has only a women's rating there (68.7/121), which would
// give a man several strokes too many, so its Round HCP is left to the player.
export const BEARS_BEST_RATINGS = {
  Gold: { rating: 73.3, slope: 143 },
  Nicklaus: { rating: 71.9, slope: 140 },
  Blue: { rating: 70.1, slope: 137 },
  'Blue/White': { rating: 69.3, slope: 130 },
  White: { rating: 68.0, slope: 126 }
}

// Blue/White plays the yardage circled on the card for each hole
export const BEARS_BEST_HOLES = [
  { hole: 1, par: 4, strokeIndex: 3, yards: { Gold: 429, Nicklaus: 405, Blue: 390, 'Blue/White': 387, White: 387, Red: 342 } },
  { hole: 2, par: 4, strokeIndex: 13, yards: { Gold: 369, Nicklaus: 337, Blue: 314, 'Blue/White': 314, White: 296, Red: 172 } },
  { hole: 3, par: 3, strokeIndex: 15, yards: { Gold: 148, Nicklaus: 145, Blue: 134, 'Blue/White': 134, White: 110, Red: 78 } },
  { hole: 4, par: 4, strokeIndex: 17, yards: { Gold: 355, Nicklaus: 353, Blue: 316, 'Blue/White': 316, White: 292, Red: 182 } },
  { hole: 5, par: 4, strokeIndex: 1, yards: { Gold: 414, Nicklaus: 399, Blue: 360, 'Blue/White': 338, White: 338, Red: 270 } },
  { hole: 6, par: 3, strokeIndex: 9, yards: { Gold: 154, Nicklaus: 151, Blue: 147, 'Blue/White': 147, White: 121, Red: 99 } },
  { hole: 7, par: 5, strokeIndex: 11, yards: { Gold: 579, Nicklaus: 519, Blue: 489, 'Blue/White': 481, White: 481, Red: 428 } },
  { hole: 8, par: 4, strokeIndex: 5, yards: { Gold: 409, Nicklaus: 379, Blue: 370, 'Blue/White': 370, White: 306, Red: 254 } },
  { hole: 9, par: 5, strokeIndex: 7, yards: { Gold: 554, Nicklaus: 529, Blue: 509, 'Blue/White': 474, White: 474, Red: 427 } },
  { hole: 10, par: 4, strokeIndex: 12, yards: { Gold: 339, Nicklaus: 331, Blue: 323, 'Blue/White': 323, White: 315, Red: 282 } },
  { hole: 11, par: 3, strokeIndex: 4, yards: { Gold: 180, Nicklaus: 177, Blue: 163, 'Blue/White': 163, White: 155, Red: 80 } },
  { hole: 12, par: 5, strokeIndex: 16, yards: { Gold: 521, Nicklaus: 518, Blue: 475, 'Blue/White': 414, White: 414, Red: 386 } },
  { hole: 13, par: 4, strokeIndex: 6, yards: { Gold: 417, Nicklaus: 413, Blue: 381, 'Blue/White': 352, White: 352, Red: 308 } },
  { hole: 14, par: 5, strokeIndex: 8, yards: { Gold: 559, Nicklaus: 556, Blue: 532, 'Blue/White': 506, White: 506, Red: 432 } },
  { hole: 15, par: 4, strokeIndex: 18, yards: { Gold: 348, Nicklaus: 342, Blue: 316, 'Blue/White': 316, White: 279, Red: 275 } },
  { hole: 16, par: 3, strokeIndex: 14, yards: { Gold: 167, Nicklaus: 163, Blue: 151, 'Blue/White': 151, White: 141, Red: 128 } },
  { hole: 17, par: 4, strokeIndex: 10, yards: { Gold: 415, Nicklaus: 375, Blue: 355, 'Blue/White': 301, White: 301, Red: 277 } },
  { hole: 18, par: 4, strokeIndex: 2, yards: { Gold: 467, Nicklaus: 421, Blue: 413, 'Blue/White': 356, White: 356, Red: 305 } }
]
