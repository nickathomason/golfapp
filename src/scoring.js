export const MIN_STROKES = 1
export const MAX_STROKES = 20
export const PUTT_LIMITS = { start: 2, min: 0, max: 10 }
// 0 is a gimme: close enough that nobody putts it
export const FIRST_PUTT_FEET = [0, 3, 5, 7, 10, 12, 15, 20, 25, 30, 40, 50]

export function formatFirstPutt(feet) {
  return feet === 0 ? 'Gimme' : `${feet} ft`
}

export function scoreKey(playerId, hole) {
  return `${playerId}:${hole}`
}

export function splitScoreKey(key) {
  const at = key.lastIndexOf(':')
  return { playerId: key.slice(0, at), hole: Number(key.slice(at + 1)) }
}

export function stepCount(current, delta, { start, min, max }) {
  if (current == null) return start
  return Math.min(max, Math.max(min, current + delta))
}

// Par is the most likely score, so the first tap lands there whichever button is used.
export function stepStrokes(current, par, delta) {
  return stepCount(current, delta, { start: par, min: MIN_STROKES, max: MAX_STROKES })
}

export function scoreName(strokes, par) {
  if (strokes == null) return ''
  if (strokes === 1) return 'Hole in one'
  const diff = strokes - par
  if (diff === 0) return 'Par'
  if (diff === -1) return 'Birdie'
  if (diff === -2) return 'Eagle'
  if (diff === -3) return 'Albatross'
  if (diff === 1) return 'Bogey'
  if (diff === 2) return 'Double bogey'
  return `+${diff}`
}

export function playerProgress(rows, playerId, holes) {
  let holesScored = 0
  let strokes = 0
  let par = 0
  for (const hole of holes) {
    const row = rows[scoreKey(playerId, hole.hole)]
    if (!row || row.strokes == null) continue
    holesScored += 1
    strokes += row.strokes
    par += hole.par
  }
  return { holes: holesScored, strokes, toPar: strokes - par }
}

// Worth a second look before money changes hands: four or more over par, or two or more under
export function isUnusualScore(strokes, par) {
  return strokes != null && par != null && (strokes >= par + 4 || strokes <= par - 2)
}

export function formatToPar(toPar) {
  if (toPar === 0) return 'E'
  return toPar > 0 ? `+${toPar}` : String(toPar)
}
