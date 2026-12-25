import { HERITAGE_COURSE_NAME } from './heritage'

export const DRIVE_RESULTS = ['Hit', 'Left', 'Right', 'Short', 'Long', 'Miss-hit']

export const DEFAULT_FOURSOME = [
  { name: 'Ron Ferriero', tee: 'Member', playingHandicap: 11, ghinIndex: 11.3 },
  { name: 'Nick Thomason', tee: 'White', playingHandicap: 15, ghinIndex: 16.1 },
  { name: 'Bob Gansel', tee: 'Red', playingHandicap: 12, ghinIndex: 20.9 },
  { name: 'Carl Valentino', tee: 'Red', playingHandicap: 15, ghinIndex: 23.7 }
]

export function normalizeName(name) {
  return String(name || '').trim().toLowerCase()
}

export function findPlayerByName(players, name) {
  const wanted = normalizeName(name)
  return (players || []).find((player) => normalizeName(player.display_name) === wanted) || null
}

export function defaultSetupPlayers(players) {
  return DEFAULT_FOURSOME.map((slot) => {
    const match = findPlayerByName(players, slot.name)
    return {
      key: slot.name,
      playerId: match?.id || '',
      name: slot.name,
      tee: slot.tee,
      playingHandicap: String(slot.playingHandicap),
      ghinIndex: String(slot.ghinIndex),
      team: '',
      missing: !match
    }
  })
}

export { HERITAGE_COURSE_NAME }
