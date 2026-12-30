import { courseCard, guestTee, matchingTee, sameCourse } from './courses'
import { courseHandicap } from './handicap'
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

// Tee and handicaps from a round elsewhere, carried over to a course the app has a card for
function carryOver(settings, fromCourse, toCourse) {
  if (!fromCourse || !courseCard(toCourse) || sameCourse(fromCourse, toCourse)) return settings
  const tee = matchingTee(settings.tee, fromCourse, toCourse)
  return { ...settings, tee, playingHandicap: courseHandicap(settings.ghinIndex, tee, toCourse) }
}

// What to start each player from at a course: { playerId: { tee, playingHandicap, ghinIndex } }.
// That is what they used there last time, brought up to their latest index, or else their last
// round anywhere. history is round_players rows, each with its round's course, played_on and
// created_at under rounds.
export function lastRoundSettings(history, course = HERITAGE_COURSE_NAME) {
  const when = (row) => `${row.rounds?.played_on || ''} ${row.rounds?.created_at || ''}`
  const newestFirst = (history || [])
    .filter((row) => row.tee_set)
    .sort((a, b) => when(b).localeCompare(when(a)))
  const latest = {}
  const here = {}
  for (const row of newestFirst) {
    latest[row.player_id] ??= row
    if (sameCourse(row.rounds?.course, course)) here[row.player_id] ??= row
  }
  return Object.fromEntries(Object.entries(latest).map(([playerId, last]) => {
    const used = here[playerId] || last
    const settings = { tee: used.tee_set, playingHandicap: used.playing_handicap, ghinIndex: last.ghin_index ?? used.ghin_index }
    if (!here[playerId]) return [playerId, carryOver(settings, last.rounds?.course, course)]
    const indexMoved = asText(settings.ghinIndex) !== asText(used.ghin_index)
    const strokes = indexMoved ? courseHandicap(settings.ghinIndex, settings.tee, course) : null
    return [playerId, strokes === null ? settings : { ...settings, playingHandicap: strokes }]
  }))
}

export function slotForPlayer(player, lastSettings = {}, course = HERITAGE_COURSE_NAME) {
  const last = lastSettings[player.id]
  return {
    key: player.id,
    playerId: player.id,
    name: player.display_name,
    tee: last?.tee || guestTee(course),
    playingHandicap: asText(last?.playingHandicap),
    ghinIndex: asText(last?.ghinIndex ?? player.handicap_index),
    team: '',
    missing: false
  }
}

export function defaultSetupPlayers(players, lastSettings = {}, course = HERITAGE_COURSE_NAME) {
  return DEFAULT_FOURSOME.map((regular) => {
    const slot = { ...regular, ...carryOver(regular, HERITAGE_COURSE_NAME, course) }
    const match = findPlayerByName(players, slot.name)
    const last = match ? lastSettings[match.id] : null
    return {
      key: slot.name,
      playerId: match?.id || '',
      name: slot.name,
      tee: last?.tee || slot.tee,
      playingHandicap: asText(last ? last.playingHandicap : slot.playingHandicap),
      ghinIndex: asText(last?.ghinIndex ?? slot.ghinIndex),
      team: '',
      missing: !match
    }
  })
}

// Everyone's tee and handicaps for a different course. Teams stay, and so does an index typed in
// on this screen. A course with no card has nothing to work from, so nothing changes.
export function slotsForCourse(slots, players, history, course) {
  if (!courseCard(course)) return slots
  const lastSettings = lastRoundSettings(history, course)
  const regulars = defaultSetupPlayers(players, lastSettings, course)
  return slots.map((slot) => {
    const player = (players || []).find((row) => row.id === slot.playerId)
    if (!player) return slot
    const start = regulars.find((row) => row.playerId === player.id) || slotForPlayer(player, lastSettings, course)
    const strokes = start.ghinIndex === slot.ghinIndex && start.playingHandicap !== ''
      ? start.playingHandicap
      : courseHandicap(slot.ghinIndex, start.tee, course)
    return { ...slot, tee: start.tee, playingHandicap: asText(strokes) }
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

// Two or three players can't make even teams, so the group may leave the team bet out
export function teamBetOptional(playerCount) {
  return playerCount < 4
}

export function teamsReady(slots) {
  const playing = slots.filter((slot) => slot.playerId)
  if (playing.length < 2) return false
  return playing.every((slot) => slot.team === '1' || slot.team === '2')
    && new Set(playing.map((slot) => slot.team)).size === 2
}

export { HERITAGE_COURSE_NAME }
