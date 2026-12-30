// Both 18-hole public courses at Chateau Elan, from https://chateauelan.com/golf/scorecards/
export const CHATEAU_COURSE_NAME = 'Chateau Elan - Chateau'
export const WOODLANDS_COURSE_NAME = 'Chateau Elan - Woodlands'

export const CHATEAU_TEE_OPTIONS = ['Silver', 'Green', 'Gold', 'Blue', 'Black']
export const WOODLANDS_TEE_OPTIONS = ['Gold', 'Green', 'White', 'Burgundy']

// Men's ratings. Black is the shortest tee here, and it and Burgundy have only a women's rating
// (70.1/119 and 69.2/129), so their Round HCP is left to the player.
export const CHATEAU_RATINGS = {
  Silver: { rating: 73.8, slope: 137 },
  Green: { rating: 71.3, slope: 129 },
  Gold: { rating: 69.1, slope: 123 },
  Blue: { rating: 66.7, slope: 120 }
}

export const WOODLANDS_RATINGS = {
  Gold: { rating: 73.1, slope: 135 },
  Green: { rating: 71.1, slope: 132 },
  White: { rating: 68.4, slope: 126 }
}

export const CHATEAU_HOLES = [
  { hole: 1, par: 4, strokeIndex: 13, yards: { Silver: 380, Green: 344, Gold: 322, Blue: 322, Black: 266 } },
  { hole: 2, par: 4, strokeIndex: 3, yards: { Silver: 413, Green: 383, Gold: 369, Blue: 330, Black: 330 } },
  { hole: 3, par: 5, strokeIndex: 1, yards: { Silver: 547, Green: 519, Gold: 483, Blue: 451, Black: 451 } },
  { hole: 4, par: 4, strokeIndex: 5, yards: { Silver: 423, Green: 415, Gold: 358, Blue: 303, Black: 303 } },
  { hole: 5, par: 4, strokeIndex: 7, yards: { Silver: 442, Green: 405, Gold: 386, Blue: 333, Black: 333 } },
  { hole: 6, par: 3, strokeIndex: 17, yards: { Silver: 181, Green: 160, Gold: 136, Blue: 136, Black: 96 } },
  { hole: 7, par: 4, strokeIndex: 11, yards: { Silver: 420, Green: 375, Gold: 352, Blue: 330, Black: 330 } },
  { hole: 8, par: 3, strokeIndex: 15, yards: { Silver: 200, Green: 185, Gold: 155, Blue: 155, Black: 121 } },
  { hole: 9, par: 5, strokeIndex: 9, yards: { Silver: 577, Green: 553, Gold: 502, Blue: 450, Black: 450 } },
  { hole: 10, par: 4, strokeIndex: 10, yards: { Silver: 397, Green: 375, Gold: 325, Blue: 325, Black: 287 } },
  { hole: 11, par: 4, strokeIndex: 8, yards: { Silver: 415, Green: 368, Gold: 318, Blue: 318, Black: 287 } },
  { hole: 12, par: 3, strokeIndex: 16, yards: { Silver: 194, Green: 162, Gold: 149, Blue: 149, Black: 120 } },
  { hole: 13, par: 4, strokeIndex: 2, yards: { Silver: 444, Green: 393, Gold: 358, Blue: 288, Black: 288 } },
  { hole: 14, par: 4, strokeIndex: 4, yards: { Silver: 428, Green: 400, Gold: 381, Blue: 281, Black: 281 } },
  { hole: 15, par: 5, strokeIndex: 12, yards: { Silver: 566, Green: 536, Gold: 494, Blue: 451, Black: 451 } },
  { hole: 16, par: 3, strokeIndex: 18, yards: { Silver: 176, Green: 159, Gold: 121, Blue: 121, Black: 115 } },
  { hole: 17, par: 4, strokeIndex: 14, yards: { Silver: 372, Green: 328, Gold: 295, Blue: 295, Black: 248 } },
  { hole: 18, par: 4, strokeIndex: 6, yards: { Silver: 455, Green: 424, Gold: 396, Blue: 335, Black: 335 } }
]

// The card prints 3,235 out for Green, but its nine holes add up to 3,244
export const WOODLANDS_HOLES = [
  { hole: 1, par: 5, strokeIndex: 3, yards: { Gold: 560, Green: 543, White: 523, Burgundy: 455 } },
  { hole: 2, par: 3, strokeIndex: 9, yards: { Gold: 209, Green: 198, White: 172, Burgundy: 107 } },
  { hole: 3, par: 4, strokeIndex: 15, yards: { Gold: 381, Green: 358, White: 326, Burgundy: 252 } },
  { hole: 4, par: 4, strokeIndex: 13, yards: { Gold: 398, Green: 379, White: 355, Burgundy: 300 } },
  { hole: 5, par: 4, strokeIndex: 7, yards: { Gold: 351, Green: 327, White: 295, Burgundy: 256 } },
  { hole: 6, par: 3, strokeIndex: 17, yards: { Gold: 210, Green: 182, White: 171, Burgundy: 139 } },
  { hole: 7, par: 4, strokeIndex: 1, yards: { Gold: 416, Green: 403, White: 384, Burgundy: 289 } },
  { hole: 8, par: 5, strokeIndex: 5, yards: { Gold: 536, Green: 508, White: 484, Burgundy: 423 } },
  { hole: 9, par: 4, strokeIndex: 11, yards: { Gold: 370, Green: 346, White: 313, Burgundy: 282 } },
  { hole: 10, par: 5, strokeIndex: 12, yards: { Gold: 452, Green: 448, White: 419, Burgundy: 407 } },
  { hole: 11, par: 4, strokeIndex: 2, yards: { Gold: 436, Green: 400, White: 364, Burgundy: 288 } },
  { hole: 12, par: 4, strokeIndex: 10, yards: { Gold: 387, Green: 373, White: 351, Burgundy: 248 } },
  { hole: 13, par: 3, strokeIndex: 16, yards: { Gold: 192, Green: 164, White: 134, Burgundy: 111 } },
  { hole: 14, par: 4, strokeIndex: 8, yards: { Gold: 412, Green: 397, White: 377, Burgundy: 315 } },
  { hole: 15, par: 5, strokeIndex: 4, yards: { Gold: 511, Green: 490, White: 465, Burgundy: 406 } },
  { hole: 16, par: 4, strokeIndex: 14, yards: { Gold: 336, Green: 312, White: 312, Burgundy: 217 } },
  { hole: 17, par: 3, strokeIndex: 18, yards: { Gold: 171, Green: 150, White: 135, Burgundy: 91 } },
  { hole: 18, par: 4, strokeIndex: 6, yards: { Gold: 407, Green: 386, White: 347, Burgundy: 264 } }
]
