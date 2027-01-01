import { scoreKey } from './scoring'

const ACTIVE_PHASES = ['scoring', 'confirm', 'settle']

const PHASE_LABELS = {
  scoring: 'In progress',
  confirm: 'Confirming scores',
  settle: 'Settling up',
  closed: 'Closed'
}

// Finished rounds stay for good. That includes one that was paid out and then reopened.
// The database has the same rule, in 30_delete_round.sql.
export function canDeleteRound(round, paidOut) {
  return ACTIVE_PHASES.includes(round.phase) && !paidOut
}

export function phaseLabel(phase) {
  return PHASE_LABELS[phase] || ''
}

// The round to reopen: the latest one that has been started and not closed.
// Rounds from before the guided flow have no phase and are never resumed.
export function findActiveRound(rounds) {
  let best = null
  for (const round of rounds || []) {
    if (!ACTIVE_PHASES.includes(round.phase)) continue
    const later = !best
      || round.played_on > best.played_on
      || (round.played_on === best.played_on && (round.created_at || '') > (best.created_at || ''))
    if (later) best = round
  }
  return best
}

export function firstOpenHole(rows, playerIds, holeCount) {
  if (playerIds.length === 0) return 1
  for (let hole = 1; hole <= holeCount; hole += 1) {
    if (playerIds.some((playerId) => rows[scoreKey(playerId, hole)]?.strokes == null)) return hole
  }
  return holeCount
}

export function todayLocal() {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

// Latest first, the order the rounds are loaded in
export function withRound(rounds, saved) {
  return [saved, ...rounds.filter((round) => round.id !== saved.id)]
    .sort((a, b) => b.played_on.localeCompare(a.played_on))
}

function localDate(isoDate) {
  const [year, month, day] = isoDate.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function formatRoundDate(isoDate, today = new Date(), locale = undefined) {
  if (!isoDate) return ''
  const date = localDate(isoDate)
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const daysAgo = Math.round((startOfToday - date) / 86400000)
  if (daysAgo === 0) return 'Today'
  if (daysAgo === 1) return 'Yesterday'
  const options = { weekday: 'short', month: 'short', day: 'numeric' }
  if (date.getFullYear() !== today.getFullYear()) options.year = 'numeric'
  return date.toLocaleDateString(locale, options)
}
