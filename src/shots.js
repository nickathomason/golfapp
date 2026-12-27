import { distanceYards } from './geo'
import { GPS_LIMITS, gradeAccuracy } from './gpsPosition'

export const STARTER_CLUBS = [
  'Driver', '3 wood', '5 wood', '4 hybrid', '5 iron', '6 iron', '7 iron',
  '8 iron', '9 iron', 'PW', 'GW', 'SW', 'LW', 'Putter'
]
export const MAX_CLUBS = 14
export const MIN_SHOTS = 5
const BEST_OF_LAST_MS = 3000
const MAX_AVERAGE_ACCURACY_M = 15

export const isPutter = (club) => String(club || '').trim().toLowerCase() === 'putter'

// The most accurate reading of the last three seconds, or null when there is none worth using
export function bestReading(readings, now) {
  return readings
    .filter((reading) => now - reading.at <= BEST_OF_LAST_MS && reading.accuracy <= GPS_LIMITS.imprecise)
    .reduce((best, reading) => (!best || reading.accuracy <= best.accuracy ? reading : best), null)
}

// One hole's marks in the order they were made. yards is the total distance to the next mark:
// none for the last mark, a putt, or when the ball was moved before the next one.
export function measureHole(shots) {
  const marks = [...shots].sort((a, b) => Date.parse(a.marked_at) - Date.parse(b.marked_at) || (a.id < b.id ? -1 : 1))
  return marks.map((shot, index) => {
    const next = marks[index + 1]
    const measured = next && !next.after_drop && !isPutter(shot.club)
    return {
      ...shot,
      number: index + 1,
      yards: measured ? distanceYards(shot, next) : null,
      worstAccuracy: measured ? Math.max(Number(shot.accuracy_m), Number(next.accuracy_m)) : null,
      weak: gradeAccuracy(Number(shot.accuracy_m)) === 'weak'
    }
  })
}

// Halfway between neighbors where the position falls between two values
export function percentile(values, fraction) {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  const position = (sorted.length - 1) * fraction
  const below = Math.floor(position)
  const above = Math.min(below + 1, sorted.length - 1)
  return sorted[below] + (sorted[above] - sorted[below]) * (position - below)
}

// Total distance by club: { [club]: { count, middle, low, high } }, over full swings that were
// struck and measured well. Distances stay null until there are enough shots to trust.
export function clubDistances(shots) {
  const holes = new Map()
  for (const shot of shots) {
    const key = `${shot.round_id}:${shot.hole}`
    holes.set(key, [...(holes.get(key) || []), shot])
  }
  const byClub = {}
  for (const marks of holes.values()) {
    for (const shot of measureHole(marks)) {
      const counts = shot.yards != null && shot.club && shot.swing === 'full' && !shot.mishit
        && shot.worstAccuracy <= MAX_AVERAGE_ACCURACY_M
      if (counts) (byClub[shot.club] ??= []).push(shot.yards)
    }
  }
  return Object.fromEntries(Object.entries(byClub).map(([club, yards]) => {
    const enough = yards.length >= MIN_SHOTS
    return [club, {
      count: yards.length,
      middle: enough ? Math.round(percentile(yards, 0.5)) : null,
      low: enough ? Math.round(percentile(yards, 0.25)) : null,
      high: enough ? Math.round(percentile(yards, 0.75)) : null
    }]
  }))
}

// Checks an edited bag: rows are { club, carry, original }. Gives back a problem or null.
export function bagProblem(rows, savedNames) {
  const names = rows.map((row) => row.club.trim())
  if (rows.length > MAX_CLUBS) return `A bag holds up to ${MAX_CLUBS} clubs.`
  if (names.some((name) => !name)) return 'Every club needs a name.'
  if (names.some((name) => name.length > 20)) return 'A club name can be up to 20 characters.'
  const lower = names.map((name) => name.toLowerCase())
  const twice = names.find((_, index) => lower.indexOf(lower[index]) !== index)
  if (twice) return `${twice} is in the bag twice.`
  // Renaming moves a club's shots with it, so it must not land on another club's shots
  const clash = rows.find((row) => row.club.trim() !== row.original && savedNames.includes(row.club.trim()))
  if (clash && clash.original) return `${clash.club.trim()} was already in the bag. Save that change first, then rename.`
  const carry = rows.find((row) => row.carry !== '' && !(Number.isInteger(Number(row.carry)) && row.carry >= 1 && row.carry <= 400))
  if (carry) return `Carry for ${carry.club.trim()} is a whole number from 1 to 400.`
  return null
}
