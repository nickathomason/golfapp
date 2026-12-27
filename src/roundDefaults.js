import { HERITAGE_COURSE_NAME } from './heritage'

export const DRIVE_RESULTS = ['Hit', 'Left', 'Right', 'Short', 'Long', 'Miss-hit', 'Far left', 'Far right']

// short is the label under each counter, where its group is already named
export const SHOT_COUNTS = [
  { key: 'fairway_bunker', label: 'Fairway bunker', short: 'Fairway' },
  { key: 'greenside_bunker', label: 'Green side', short: 'Green side' },
  { key: 'hazard_water', label: 'Hazard / water', short: 'Hazard, water' },
  { key: 'drop_shots', label: 'Drop shot', short: 'Drop shot' },
  { key: 'out_of_bounds', label: 'Out of bounds', short: 'Out of bounds' }
]

export const DEFAULT_FOURSOME = [
  { name: 'Ron Ferriero', tee: 'Member', playingHandicap: 11, ghinIndex: 11.3 },
  { name: 'Nick Thomason', tee: 'White', playingHandicap: 15, ghinIndex: 16.1 },
  { name: 'Bob Gansel', tee: 'Red', playingHandicap: 12, ghinIndex: 20.9 },
  { name: 'Carl Valentino', tee: 'Red', playingHandicap: 15, ghinIndex: 23.7 }
]

const GUEST_TEE = 'White'

export function normalizeName(name) {
  return String(name || '').trim().toLowerCase()
}

export function findPlayerByName(players, name) {
  const wanted = normalizeName(name)
  return (players || []).find((player) => normalizeName(player.display_name) === wanted) || null
}

function asText(value) {
  return value == null ? '' : String(value)
}

// What each player used the last time they played: { playerId: { tee, playingHandicap, ghinIndex } }.
// history is round_players rows, each with the round's played_on and created_at under rounds.
export function lastRoundSettings(history) {
  const latest = {}
  for (const row of history || []) {
    if (!row.tee_set) continue
    const when = `${row.rounds?.played_on || ''} ${row.rounds?.created_at || ''}`
    if (latest[row.player_id] && latest[row.player_id].when >= when) continue
    latest[row.player_id] = {
      when,
      settings: { tee: row.tee_set, playingHandicap: row.playing_handicap, ghinIndex: row.ghin_index }
    }
  }
  return Object.fromEntries(Object.entries(latest).map(([playerId, entry]) => [playerId, entry.settings]))
}

export function slotForPlayer(player, lastSettings = {}) {
  const last = lastSettings[player.id]
  return {
    key: player.id,
    playerId: player.id,
    name: player.display_name,
    tee: last?.tee || GUEST_TEE,
    playingHandicap: asText(last?.playingHandicap),
    ghinIndex: asText(last?.ghinIndex ?? player.handicap_index),
    team: '',
    missing: false
  }
}

export function defaultSetupPlayers(players, lastSettings = {}) {
  return DEFAULT_FOURSOME.map((slot) => {
    const match = findPlayerByName(players, slot.name)
    const last = match ? lastSettings[match.id] : null
    return {
      key: slot.name,
      playerId: match?.id || '',
      name: slot.name,
      tee: last?.tee || slot.tee,
      playingHandicap: asText(last?.playingHandicap ?? slot.playingHandicap),
      ghinIndex: asText(last?.ghinIndex ?? slot.ghinIndex),
      team: '',
      missing: !match
    }
  })
}

// Tapping a team puts the player on it; tapping it again takes them off. With an even
// group, filling one side leaves only one place for everyone else, so they are put there.
export function assignTeam(slots, key, team) {
  const next = slots.map((slot) => {
    if (slot.key !== key) return slot
    return { ...slot, team: slot.team === team ? '' : team }
  })
  const playing = next.filter((slot) => slot.playerId)
  if (playing.length % 2 !== 0) return next
  const half = playing.length / 2
  for (const full of ['1', '2']) {
    if (playing.filter((slot) => slot.team === full).length !== half) continue
    const other = full === '1' ? '2' : '1'
    return next.map((slot) => (slot.playerId && slot.team === '' ? { ...slot, team: other } : slot))
  }
  return next
}

export function teamsReady(slots) {
  const playing = slots.filter((slot) => slot.playerId)
  if (playing.length < 2) return false
  return playing.every((slot) => slot.team === '1' || slot.team === '2')
    && new Set(playing.map((slot) => slot.team)).size === 2
}

export { HERITAGE_COURSE_NAME }
