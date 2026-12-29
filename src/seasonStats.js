import { courseCard } from './courses'
import { isHeritageCourse } from './heritage'

export const MIN_ROUNDS_FOR_TREND = 3
export const LAST_ROUNDS = 5
export const CHART_ROUNDS = 10
const MIN_PLAYS_PER_HOLE = 3
const FULL_ROUND = 18

const entered = (value) => value != null
const sum = (values) => values.reduce((total, value) => total + value, 0)

// Adds up a stat over the holes where it was recorded. Null when there were none,
// so a round without the stat is left out instead of counting as zero.
function overHoles(rows, counts, value) {
  const used = rows.filter(counts)
  return used.length ? { amount: sum(used.map(value)), of: used.length } : null
}

function entriesInRound(keys) {
  return (rows) => {
    const used = rows.filter((row) => keys.some((key) => entered(row[key])))
    return used.length ? { amount: sum(used.map((row) => sum(keys.map((key) => Number(row[key] || 0))))), of: 1 } : null
  }
}

const strokesOnPar = (par) => (rows) =>
  overHoles(rows, (row) => row.par === par && entered(row.strokes), (row) => Number(row.strokes))

// format: toPar, strokes (two decimals), percent or count.
// of: what the average is taken over. parBased stats use only courses whose pars are known.
// better is left out where a change cannot be judged: the app saves a hole with no bunker
// shots or penalties as a blank, so a clean round looks the same as one nobody tracked.
export const STATS = [
  {
    key: 'toPar',
    label: 'Score to par',
    format: 'toPar',
    of: 'round',
    better: 'lower',
    parBased: true,
    inRound: (rows) => {
      const scored = rows.filter((row) => entered(row.strokes) && row.par)
      return scored.length === FULL_ROUND
        ? { amount: sum(scored.map((row) => Number(row.strokes) - row.par)), of: 1 }
        : null
    }
  },
  {
    key: 'putts',
    label: 'Putts per hole',
    format: 'strokes',
    of: 'hole',
    better: 'lower',
    inRound: (rows) => overHoles(rows, (row) => entered(row.putts), (row) => Number(row.putts))
  },
  {
    key: 'threePutts',
    label: 'Three-putts',
    format: 'percent',
    of: 'hole',
    better: 'lower',
    inRound: (rows) => overHoles(rows, (row) => entered(row.putts), (row) => (Number(row.putts) >= 3 ? 1 : 0))
  },
  {
    key: 'fairways',
    label: 'Fairways hit',
    format: 'percent',
    of: 'fairway',
    better: 'higher',
    parBased: true,
    inRound: (rows) => overHoles(rows, (row) => row.par >= 4 && row.drive_result, (row) => (row.drive_result === 'Hit' ? 1 : 0))
  },
  {
    key: 'greens',
    label: 'Greens in regulation',
    format: 'percent',
    of: 'green',
    better: 'higher',
    parBased: true,
    inRound: (rows) => overHoles(
      rows,
      (row) => row.par && entered(row.strokes) && entered(row.putts),
      (row) => (Number(row.strokes) - Number(row.putts) <= row.par - 2 ? 1 : 0)
    )
  },
  { key: 'par3', label: 'Par 3s', format: 'strokes', of: 'hole', better: 'lower', parBased: true, inRound: strokesOnPar(3) },
  { key: 'par4', label: 'Par 4s', format: 'strokes', of: 'hole', better: 'lower', parBased: true, inRound: strokesOnPar(4) },
  { key: 'par5', label: 'Par 5s', format: 'strokes', of: 'hole', better: 'lower', parBased: true, inRound: strokesOnPar(5) },
  {
    key: 'bunkers',
    label: 'Bunker shots',
    format: 'count',
    of: 'round',
    inRound: entriesInRound(['fairway_bunker', 'greenside_bunker'])
  },
  {
    key: 'penalties',
    label: 'Penalty entries',
    format: 'count',
    of: 'round',
    inRound: entriesInRound(['hazard_water', 'drop_shots', 'out_of_bounds'])
  }
]

// Rounds still being scored or confirmed can change. Older rounds have no phase.
export function countsTowardSeason(round) {
  return round.phase == null || round.phase === 'settle' || round.phase === 'closed'
}

// Rounds halves up. toFixed alone would turn 2.15 into 2.1.
export function formatStat(format, value) {
  if (format === 'percent') return `${Math.round(value * 100)}%`
  if (format === 'strokes') return (Math.round(value * 100) / 100).toFixed(2)
  const text = String(Math.round(Math.abs(value) * 10) / 10)
  if (format === 'count') return text
  if (text === '0') return 'E'
  return value > 0 ? `+${text}` : `−${text}`
}

function pool(entries) {
  const amount = sum(entries.map((entry) => entry.amount))
  const of = sum(entries.map((entry) => entry.of))
  return { amount, of, value: of ? amount / of : null }
}

// Compares what is shown, so two figures that read the same are never called better or worse.
function compare(stat, recent, average) {
  if (formatStat(stat.format, recent) === formatStat(stat.format, average)) return 'same'
  return (recent < average) === (stat.better === 'lower') ? 'better' : 'worse'
}

function summarize(stat, played) {
  const entries = []
  for (const { round, rows, parsKnown } of played) {
    if (stat.parBased && !parsKnown) continue
    const result = stat.inRound(rows)
    if (result) entries.push({ roundId: round.id, playedOn: round.played_on, ...result, value: result.amount / result.of })
  }
  const all = pool(entries)
  const lastFive = pool(entries.slice(0, LAST_ROUNDS))
  return {
    ...stat,
    rounds: entries.length,
    amount: all.amount,
    count: all.of,
    average: all.value,
    lastFive: lastFive.value,
    // With five rounds or fewer, the last five are all of them and there is nothing to compare
    verdict: stat.better && entries.length > LAST_ROUNDS ? compare(stat, lastFive.value, all.value) : null,
    // Oldest first, for the chart. Empty when there are too few rounds to call it a trend.
    recent: entries.length >= MIN_ROUNDS_FOR_TREND ? entries.slice(0, CHART_ROUNDS).reverse() : []
  }
}

function holeAverages(played, holes) {
  const averages = []
  for (const { hole, par } of holes) {
    const scores = played
      .filter((entry) => isHeritageCourse(entry.round.course))
      .flatMap((entry) => entry.rows)
      .filter((row) => row.hole === hole && entered(row.strokes))
      .map((row) => Number(row.strokes) - par)
    if (scores.length >= MIN_PLAYS_PER_HOLE) averages.push({ hole, par, plays: scores.length, toPar: sum(scores) / scores.length })
  }
  return averages
}

// One player's figures. rounds are the rounds they were in, rows their score rows, and
// holes the Heritage card, the only course the hardest and easiest holes are worked out for.
export function seasonStats(rounds, rows, holes) {
  const parsOf = (card) => Object.fromEntries((card || []).map((hole) => [hole.hole, hole.par]))
  const rowsByRound = new Map()
  for (const row of rows) {
    if (!rowsByRound.has(row.round_id)) rowsByRound.set(row.round_id, [])
    rowsByRound.get(row.round_id).push(row)
  }

  const newestFirst = (a, b) =>
    b.played_on.localeCompare(a.played_on) || (b.created_at || '').localeCompare(a.created_at || '')
  const played = rounds
    .filter((round) => countsTowardSeason(round) && rowsByRound.has(round.id))
    .sort(newestFirst)
    .map((round) => {
      const card = courseCard(round.course)
      const pars = parsOf(isHeritageCourse(round.course) ? holes : card?.holes)
      return {
        round,
        parsKnown: Boolean(card),
        rows: rowsByRound.get(round.id).map((row) => ({ ...row, par: pars[row.hole] ?? null }))
      }
    })

  // Splitting in half keeps a hole from being listed as both hardest and easiest
  const averages = holeAverages(played, holes).sort((a, b) => b.toPar - a.toPar || a.hole - b.hole)
  const listed = Math.min(3, Math.floor(averages.length / 2))
  return {
    rounds: played.length,
    stats: STATS.map((stat) => summarize(stat, played)),
    hardest: averages.slice(0, listed),
    easiest: listed ? averages.slice(-listed).reverse() : []
  }
}

// Supabase returns at most 1,000 rows a request. getPage(from, to) must use a fixed order.
export async function fetchAllRows(getPage, pageSize = 1000) {
  const rows = []
  for (;;) {
    const { data, error } = await getPage(rows.length, rows.length + pageSize - 1)
    if (error) return { data: null, error }
    rows.push(...data)
    if (data.length < pageSize) return { data: rows, error: null }
  }
}
