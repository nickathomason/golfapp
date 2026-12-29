import { describe, expect, it } from 'vitest'
import { BEARS_BEST_HOLES } from './bearsBest'
import { HERITAGE_COURSE_NAME, HERITAGE_HOLES } from './heritage'
import { roundStats } from './stats'
import { countsTowardSeason, fetchAllRows, formatStat, seasonStats } from './seasonStats'

const round = (id, playedOn, extra = {}) => ({ id, played_on: playedOn, course: HERITAGE_COURSE_NAME, phase: 'closed', ...extra })
const row = (round_id, hole, extra = {}) => ({ round_id, player_id: 'ron', hole, strokes: null, putts: null, drive_result: null, ...extra })
// A full card, over par by the same amount on every hole
const card = (roundId, over = 0, extra = {}) =>
  HERITAGE_HOLES.map(({ hole, par }) => row(roundId, hole, { strokes: par + over, ...extra }))
const day = (n) => `2026-06-${String(n).padStart(2, '0')}`
const season = (rounds, rows) => {
  const result = seasonStats(rounds, rows, HERITAGE_HOLES)
  return { ...result, ...Object.fromEntries(result.stats.map((stat) => [stat.key, stat])) }
}

describe('seasonStats', () => {
  it('counts finished rounds and older rounds without a phase', () => {
    expect([null, 'settle', 'closed'].every((phase) => countsTowardSeason({ phase }))).toBe(true)
    expect(['scoring', 'confirm'].some((phase) => countsTowardSeason({ phase }))).toBe(false)
    const result = season(
      [round('a', day(1)), round('b', day(2), { phase: 'scoring' })],
      [...card('a', 1), ...card('b', 5)]
    )
    expect(result.rounds).toBe(1)
    expect(result.toPar.average).toBe(18)
  })

  it('ignores scores for a round the player is no longer in', () => {
    expect(season([round('a', day(1))], [...card('a'), ...card('gone', 9)]).toPar).toMatchObject({ rounds: 1, average: 0 })
  })

  it('leaves blanks out instead of counting them as zero', () => {
    const { putts, threePutts } = season([round('a', day(1))], [
      row('a', 1, { putts: 2 }), row('a', 2, { putts: 3 }), row('a', 3, { putts: 0 }), row('a', 4), row('a', 5)
    ])
    expect(putts).toMatchObject({ amount: 5, count: 3, rounds: 1 })
    expect(putts.average).toBeCloseTo(5 / 3)
    expect(threePutts).toMatchObject({ amount: 1, count: 3 })
  })

  it('leaves out a round where the stat was never recorded', () => {
    const { putts } = season([round('a', day(1)), round('b', day(2))], [...card('a', 0, { putts: 2 }), ...card('b')])
    expect(putts).toMatchObject({ rounds: 1, count: 18, average: 2 })
  })

  it('counts fairways on par 4s and 5s only', () => {
    // Hole 1 is a par 5, 2 a par 4, 3 a par 3
    const { fairways } = season([round('a', day(1))], [
      row('a', 1, { drive_result: 'Hit' }), row('a', 2, { drive_result: 'Far left' }), row('a', 3, { drive_result: 'Hit' }), row('a', 4)
    ])
    expect(fairways).toMatchObject({ amount: 1, count: 2 })
  })

  it.each([
    ['par 3', 3, 3, 2, 1], ['par 3', 3, 4, 2, 0],
    ['par 4', 2, 4, 2, 1], ['par 4', 2, 4, 1, 0],
    ['par 5', 1, 4, 2, 1], ['par 5', 1, 5, 1, 0]
  ])('works out greens in regulation on a %s (hole %i, %i strokes, %i putts)', (_, hole, strokes, putts, hit) => {
    expect(season([round('a', day(1))], [row('a', hole, { strokes, putts })]).greens).toMatchObject({ amount: hit, count: 1 })
  })

  it('needs both a score and putts for a green', () => {
    expect(season([round('a', day(1))], [row('a', 1, { strokes: 4 }), row('a', 2, { putts: 2 })]).greens.rounds).toBe(0)
  })

  it('averages the score by hole type', () => {
    const result = season([round('a', day(1))], card('a', 1))
    expect([result.par3, result.par4, result.par5].map((stat) => [stat.average, stat.count])).toEqual([[4, 4], [5, 10], [6, 4]])
  })

  it('counts bunkers and penalties a round without judging a change', () => {
    const rounds = [1, 2, 3, 4, 5, 6, 7].map((n) => round(`r${n}`, day(n)))
    const rows = rounds.flatMap(({ id }, i) => [
      row(id, 1, { fairway_bunker: i < 2 ? 5 : 1, greenside_bunker: 1 }),
      row(id, 2, { hazard_water: 1, drop_shots: 1 }),
      row(id, 3)
    ])
    const { bunkers, penalties } = season(rounds, rows)
    expect(bunkers).toMatchObject({ rounds: 7, amount: 22, lastFive: 2, verdict: null })
    expect(penalties).toMatchObject({ rounds: 7, amount: 14, average: 2, verdict: null })
  })

  it('uses a partial round for per-hole figures but not round totals', () => {
    const result = season([round('a', day(1))], card('a', 1, { putts: 2 }).slice(0, 9))
    expect(result.toPar).toMatchObject({ rounds: 0, average: null })
    expect(result.putts.count).toBe(9)
    expect(result.par4.count).toBe(5)
  })

  it('keeps other courses out of every figure that needs par', () => {
    const rounds = [round('a', day(1)), round('b', day(2), { course: 'Elsewhere' })]
    const heritage = card('a', 0, { putts: 2, drive_result: 'Hit' })
    const both = season(rounds, [...heritage, ...card('b', 6, { putts: 3, drive_result: 'Left' })])
    const alone = season([rounds[0]], heritage)
    for (const key of ['toPar', 'fairways', 'greens', 'par3', 'par4', 'par5']) expect(both[key]).toEqual(alone[key])
    expect(both.putts).toMatchObject({ rounds: 2, average: 2.5 })
  })

  it("uses Bear's Best pars for its rounds but leaves them out of the Heritage hole list", () => {
    const rounds = [1, 2, 3].map((n) => round(`b${n}`, day(n), { course: "Bear's Best Atlanta" }))
    const rows = rounds.flatMap(({ id }) => BEARS_BEST_HOLES.map(({ hole, par }) => ({ round_id: id, hole, strokes: par + 1 })))
    const result = seasonStats(rounds, rows, HERITAGE_HOLES)
    expect(result.stats.find((stat) => stat.key === 'toPar')).toMatchObject({ rounds: 3, average: 18 })
    expect(result.hardest).toEqual([])
  })

  it('shows a trend from three rounds and compares from six', () => {
    const upTo = (n) => {
      const rounds = Array.from({ length: n }, (_, i) => round(`r${i + 1}`, day(i + 1)))
      return season(rounds, rounds.flatMap(({ id }, i) => card(id, i === 0 ? 2 : 1))).toPar
    }
    expect(upTo(2)).toMatchObject({ rounds: 2, average: 27, recent: [], verdict: null })
    expect(upTo(4).recent.map((entry) => entry.value)).toEqual([36, 18, 18, 18])
    expect(upTo(4)).toMatchObject({ verdict: null, average: 22.5, lastFive: 22.5 })
    expect(upTo(5).verdict).toBeNull()
    expect(upTo(6)).toMatchObject({ verdict: 'better', average: 21, lastFive: 18 })
    expect(upTo(12).recent).toHaveLength(10)
  })

  it('knows which direction is better', () => {
    const rounds = [1, 2, 3, 4, 5, 6].map((n) => round(`r${n}`, day(n)))
    const rows = (first, rest) => rounds.flatMap(({ id }, i) => card(id, 0, i === 0 ? first : rest))
    expect(season(rounds, rows({ drive_result: 'Left' }, { drive_result: 'Hit' })).fairways.verdict).toBe('better')
    expect(season(rounds, rows({ putts: 1 }, { putts: 2 })).putts.verdict).toBe('worse')
    expect(season(rounds, rows({ putts: 2 }, { putts: 2 })).putts.verdict).toBe('same')
  })

  it('puts two rounds on one day in the order they were started', () => {
    const rounds = [1, 2, 3].map((n) => round(`r${n}`, day(1), { created_at: `2026-06-01T1${n}:00:00Z` }))
    expect(season(rounds, rounds.flatMap(({ id }, i) => card(id, i))).toPar.recent.map((entry) => entry.value)).toEqual([0, 18, 36])
  })

  it('lists the hardest and easiest holes once each has three plays', () => {
    const rounds = [1, 2, 3].map((n) => round(`r${n}`, day(n)))
    const over = { 4: 3, 9: 2, 18: 2, 3: -1, 16: -1, 1: -2 }
    const rows = rounds.flatMap(({ id }) => HERITAGE_HOLES.map(({ hole, par }) => row(id, hole, { strokes: par + (over[hole] || 0) })))
    const result = season(rounds, rows)
    expect(result.hardest.map((entry) => [entry.hole, entry.toPar])).toEqual([[4, 3], [9, 2], [18, 2]])
    expect(result.easiest.map((entry) => entry.hole)).toEqual([1, 16, 3])
    expect(season(rounds.slice(0, 2), rows).hardest).toEqual([])
    // Three holes to choose from: none may be both hardest and easiest
    const few = season(rounds, rows.filter((entry) => [1, 4, 9].includes(entry.hole)))
    expect([few.hardest, few.easiest].map((list) => list.map((entry) => entry.hole))).toEqual([[4], [1]])
  })

  it('has nothing to show without rounds', () => {
    const result = season([], [])
    expect(result.rounds).toBe(0)
    expect(result.stats.every((stat) => stat.rounds === 0 && stat.average === null && stat.verdict === null)).toBe(true)
  })

  it('agrees with the round stats panel for one round', () => {
    const rows = HERITAGE_HOLES.map(({ hole, par }) => row('a', hole, {
      strokes: par + (hole % 3), putts: hole % 5 === 0 ? null : hole % 4,
      drive_result: par === 3 ? null : hole % 2 ? 'Hit' : 'Right',
      greenside_bunker: hole % 6 === 0 ? 1 : null, hazard_water: hole === 7 ? 2 : null
    }))
    const [panel] = roundStats([{ player_id: 'ron', name: 'Ron' }], rows)
    const result = season([round('a', day(1))], rows)
    const total = (key) => panel.shotCounts.find((shot) => shot.key === key).total
    expect(result.putts).toMatchObject({ amount: panel.putts.total, count: panel.putts.holes, average: panel.putts.average })
    expect(result.threePutts.amount).toBe(panel.putts.threePutts)
    expect(result.fairways).toMatchObject({ amount: panel.teeShots.hit, count: panel.teeShots.holes })
    expect(result.bunkers.amount).toBe(total('greenside_bunker'))
    expect(result.penalties.amount).toBe(total('hazard_water'))
  })
})

describe('formatStat', () => {
  it('writes each kind of figure', () => {
    expect(['toPar', 'toPar', 'toPar', 'toPar'].map((format, i) => formatStat(format, [14.25, 3, 0.04, -2][i]))).toEqual(['+14.3', '+3', 'E', '−2'])
    expect(formatStat('toPar', 2.15)).toBe('+2.2')
    expect(formatStat('toPar', 10)).toBe('+10')
    expect(formatStat('percent', 8 / 14)).toBe('57%')
    expect(formatStat('strokes', 1.857)).toBe('1.86')
    expect(formatStat('count', 2.5)).toBe('2.5')
  })
})

describe('fetchAllRows', () => {
  const pages = (total) => {
    const calls = []
    const getPage = async (from, to) => {
      calls.push([from, to])
      return { data: Array.from({ length: Math.max(0, Math.min(total, to + 1) - from) }, (_, i) => from + i), error: null }
    }
    return { calls, getPage }
  }

  it('reads past 1,000 rows without missing or repeating any', async () => {
    const { calls, getPage } = pages(2345)
    const { data } = await fetchAllRows(getPage)
    expect(data).toEqual(Array.from({ length: 2345 }, (_, i) => i))
    expect(calls).toEqual([[0, 999], [1000, 1999], [2000, 2999]])
  })

  it('stops when the last page is exactly full', async () => {
    const { calls, getPage } = pages(1000)
    expect((await fetchAllRows(getPage)).data).toHaveLength(1000)
    expect(calls).toHaveLength(2)
  })

  it('returns the error and no partial rows', async () => {
    let call = 0
    const getPage = async () => (call++ ? { data: null, error: { message: 'lost' } } : { data: Array(1000).fill(0), error: null })
    expect(await fetchAllRows(getPage)).toEqual({ data: null, error: { message: 'lost' } })
  })
})
