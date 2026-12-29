import { courseCard } from './courses'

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
  const card = courseCard(course)
  const ratings = card?.ratings[tee]
  const value = parseIndex(index)
  if (!ratings || value === null || Number.isNaN(value)) return null
  const par = card.holes.reduce((total, hole) => total + hole.par, 0)
  const strokes = value * ratings.slope / 113 + ratings.rating - par
  return Math.round(Number(strokes.toFixed(6))) + 0 // + 0 turns -0 into 0
}
