import { scoreKey } from './scoring'

// Quota: everyone chases their own number, 36 minus Round HCP. Points come from gross scores,
// because the handicap is already in the number. Whoever finishes furthest past theirs wins, and
// if nobody gets there, whoever is closest does. Ties share the bet.
export const QUOTA_BASE = 36

// Points by score against par. Anything better than an eagle counts as an eagle.
export const QUOTA_POINTS = { eagle: 8, birdie: 4, par: 2, bogey: 1 }

// The bets that go by handicap strokes on each hole
const HOLE_BETS = ['front', 'back', 'overall']

export function quotaPoints(strokes, par) {
  if (strokes == null) return 0
  const diff = strokes - par
  if (diff <= -2) return QUOTA_POINTS.eagle
  if (diff === -1) return QUOTA_POINTS.birdie
  if (diff === 0) return QUOTA_POINTS.par
  if (diff === 1) return QUOTA_POINTS.bogey
  return 0
}

export function quotaFor(player) {
  return QUOTA_BASE - Math.round(Number(player.playingHandicap) || 0)
}

// Pace is the points so far against the share of the quota due by now, so players who have
// scored different numbers of holes still compare. After the last hole it is the final margin.
export function quotaStanding(player, rows, holes) {
  const quota = quotaFor(player)
  let points = 0
  let played = 0
  for (const hole of holes) {
    const strokes = rows[scoreKey(player.player_id, hole.hole)]?.strokes
    if (strokes == null) continue
    played += 1
    points += quotaPoints(strokes, hole.par)
  }
  const due = holes.length ? (quota * played) / holes.length : 0
  return { quota, points, played, pace: Math.round((points - due) * 10) / 10 }
}

export function formatMargin(margin) {
  return margin > 0 ? `+${margin}` : String(margin)
}

// Who is ahead at Quota, in one line
export function quotaLeader(players, rows, holes) {
  const standings = players.map((player) => ({ player, ...quotaStanding(player, rows, holes) }))
  if (!standings.some((row) => row.played > 0)) return { names: [], pace: 0, finished: false }
  const best = Math.max(...standings.map((row) => row.pace))
  const leaders = standings.filter((row) => row.pace === best)
  return {
    names: standings.length > 1 && leaders.length === standings.length ? [] : leaders.map((row) => row.player.name),
    pace: best,
    finished: standings.every((row) => row.played === holes.length)
  }
}

export function isQuotaOnly(activeBets) {
  return activeBets.includes('quota') && !HOLE_BETS.some((bet) => activeBets.includes(bet))
}
