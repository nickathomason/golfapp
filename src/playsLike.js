// How far a shot plays once wind, temperature and slope are counted. Rough starting rules:
// the wind figure is modeled 10 m above ground, and trees and swirl do not show in it.
const HEADWIND_PER_MPH = 0.01
const TAILWIND_PER_MPH = 0.005
const YARDS_PER_10F = 2
const NEUTRAL_F = 70
const FEET_PER_YARD_OF_SLOPE = 3
const MAX_CHANGE = 0.25
export const MIN_PLAYS_LIKE_YARDS = 50

// windFrom is where the wind comes from. head is into the player, and negative helps.
// cross comes from the right, and negative comes from the left.
export function windAlong(speed, windFrom, targetBearing) {
  const angle = ((windFrom - targetBearing) * Math.PI) / 180
  return { head: speed * Math.cos(angle), cross: speed * Math.sin(angle) }
}

export function playsLike({ yards, head = 0, temperature = NEUTRAL_F, elevationFeet = 0 }) {
  const wind = yards * head * (head > 0 ? HEADWIND_PER_MPH : TAILWIND_PER_MPH)
  const cold = ((NEUTRAL_F - temperature) / 10) * YARDS_PER_10F
  const change = wind + cold + elevationFeet / FEET_PER_YARD_OF_SLOPE
  const limit = yards * MAX_CHANGE
  return Math.round(yards + Math.min(limit, Math.max(-limit, change)))
}

export function windWords({ head, cross }) {
  const words = []
  if (Math.round(Math.abs(head)) >= 1) words.push(`${Math.round(Math.abs(head))} mph ${head > 0 ? 'into' : 'helping'}`)
  if (Math.round(Math.abs(cross)) >= 1) words.push(`${Math.round(Math.abs(cross))} mph from the ${cross > 0 ? 'right' : 'left'}`)
  return words
}

export function playsLikeReason({ yards, wind, temperature, elevationFeet = 0 }) {
  const slope = elevationFeet ? [`${Math.abs(elevationFeet)} ft ${elevationFeet > 0 ? 'uphill' : 'downhill'}`] : []
  return [`${Math.round(yards)} yds`, ...windWords(wind), `${Math.round(temperature)}°F`, ...slope].join(', ')
}
