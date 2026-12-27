import { HERITAGE_HOLES, isHeritageCourse } from './heritage'

// Men's ratings from the Heritage scorecard. Black has none here, so its handicap is typed in.
const HERITAGE_RATINGS = {
  Blue: { rating: 71.2, slope: 135 },
  Member: { rating: 70.1, slope: 133 },
  White: { rating: 68.6, slope: 131 },
  Red: { rating: 62.1, slope: 118 }
}
const HERITAGE_PAR = HERITAGE_HOLES.reduce((total, hole) => total + hole.par, 0)
const HIGHEST_INDEX = 54

// What someone typed as a GHIN index: null when blank, NaN when it can't be one. GHIN writes a
// better-than-scratch index as +1.2, which counts as minus 1.2.
export function parseIndex(text) {
  const typed = String(text ?? '').trim()
  if (typed === '') return null
  const index = typed.startsWith('+') ? -Number(typed.slice(1) || NaN) : Number(typed)
  return Math.abs(index) <= HIGHEST_INDEX ? index : NaN
}

// The strokes a GHIN index is worth from a tee: index x slope / 113, plus rating minus par.
// Null when the course or tee has no rating here, or the index is blank or not a real one.
export function courseHandicap(index, tee, course) {
  const ratings = isHeritageCourse(course) ? HERITAGE_RATINGS[tee] : null
  const value = parseIndex(index)
  if (!ratings || value === null || Number.isNaN(value)) return null
  const strokes = value * ratings.slope / 113 + ratings.rating - HERITAGE_PAR
  return Math.round(Number(strokes.toFixed(6))) + 0 // + 0 turns -0 into 0
}
