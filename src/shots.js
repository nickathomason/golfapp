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

// A shot can be logged by club alone, with no position
export const hasPlace = (shot) => shot.lat != null

// One hole's marks in the order they were made. yards is the total distance to the next mark:
// none for the last mark, a putt, when the ball was moved before the next one, or when either
// one has no position.
export function measureHole(shots) {
  const marks = [...shots].sort((a, b) => Date.parse(a.marked_at) - Date.parse(b.marked_at) || (a.id < b.id ? -1 : 1))
  return marks.map((shot, index) => {
    const next = marks[index + 1]
    const measured = next && !next.after_drop && !isPutter(shot.club) && hasPlace(shot) && hasPlace(next)
    return {
      ...shot,
      number: index + 1,
      yards: measured ? distanceYards(shot, next) : null,
      worstAccuracy: measured ? Math.max(Number(shot.accuracy_m), Number(next.accuracy_m)) : null,
      weak: hasPlace(shot) && gradeAccuracy(Number(shot.accuracy_m)) === 'weak'
    }
  })
}

export const shotsToGreen = (marks) => marks.filter((shot) => !isPutter(shot.club))

// What to call a shot by its place in the list: Tee, 2nd, 3rd
export function shotName(index) {
  if (index === 0) return 'Tee'
  const number = index + 1
  const teen = number % 100 >= 11 && number % 100 <= 13
  return `${number}${(!teen && { 1: 'st', 2: 'nd', 3: 'rd' }[number % 10]) || 'th'}`
}

// The player's bag without the putter, or a standard set until they list one
export function pickableClubs(bag) {
  const clubs = (bag || []).map((row) => row.club).filter((club) => !isPutter(club))
  return clubs.length ? clubs : STARTER_CLUBS.filter((club) => !isPutter(club))
}

// When a club logged now was hit, as far as the order goes: after the shots already there, but
// before any putt, since the clubs are often filled in on the green. marks are in order.
export function nextMarkTime(marks, now) {
  const time = (shot) => Date.parse(shot.marked_at)
  const putt = marks.findIndex((shot) => isPutter(shot.club))
  const before = putt === -1 ? marks[marks.length - 1] : marks[putt - 1]
  let at = before ? Math.max(now, time(before) + 1) : now
  if (putt !== -1) at = before ? (time(before) + time(marks[putt])) / 2 : time(marks[putt]) - 60000
  return new Date(at).toISOString()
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
