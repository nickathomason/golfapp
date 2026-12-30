import { describe, expect, it } from 'vitest'
import { proposeWinners } from './bets'
import { HERITAGE_HOLES } from './heritage'
import { quotaLeaderText } from './leaderboard'
import { isQuotaOnly, quotaFor, quotaPoints, quotaStanding } from './quota'
import { scoreKey } from './scoring'

const PLAYERS = [
  { player_id: 'ron', name: 'Ron', playingHandicap: 10 }, // quota 26
  { player_id: 'nick', name: 'Nick', playingHandicap: 18 }, // quota 18
  { player_id: 'bob', name: 'Bob', playingHandicap: 14 } // quota 22
]

// over[player] is how far over par that player is on each hole, in playing order; the rest are doubles
function round(over, holeCount = 18) {
  const rows = {}
  for (const player of PLAYERS) {
    HERITAGE_HOLES.slice(0, holeCount).forEach((hole, index) => {
      rows[scoreKey(player.player_id, hole.hole)] = { strokes: hole.par + (over[player.player_id]?.[index] ?? 2) }
    })
  }
  return rows
}
const times = (count, value) => Array(count).fill(value)

describe('quotaPoints', () => {
  it('scores gross against par', () => {
    expect([1, 2, 3, 4, 5, 6, 7].map((strokes) => quotaPoints(strokes, 4))).toEqual([8, 8, 4, 2, 1, 0, 0])
    expect(quotaPoints(1, 3)).toBe(8)
    expect(quotaPoints(null, 4)).toBe(0)
  })
})

describe('quotaFor', () => {
  it('is 36 minus Round HCP, and more than 36 for a plus handicap', () => {
    expect(quotaFor({ playingHandicap: 15 })).toBe(21)
    expect(quotaFor({ playingHandicap: -2 })).toBe(38)
    expect(quotaFor({ playingHandicap: null })).toBe(36)
  })
})

describe('the Quota bet', () => {
  it('goes to whoever is furthest past their quota, not to the most points', () => {
    // Ron 13 pars = 26 (0). Nick 18 bogeys + one birdie instead = 17 + 4 = 21 (+3). Bob 10 pars = 20 (-2)
    const rows = round({ ron: times(13, 0), nick: [-1, ...times(17, 1)], bob: times(10, 0) })
    const { quota } = proposeWinners(PLAYERS, rows, HERITAGE_HOLES)
    expect(quota.scores).toEqual([
      { label: 'Nick', value: 3 },
      { label: 'Ron', value: 0 },
      { label: 'Bob', value: -2 }
    ])
    expect(quota.winners).toEqual(['nick'])
  })

  it('goes to the closest when nobody makes their quota, and ties share it', () => {
    const rows = round({ ron: times(12, 0), nick: times(8, 0), bob: times(9, 0) })
    expect(proposeWinners(PLAYERS, rows, HERITAGE_HOLES).quota.winners).toEqual(['ron', 'nick'])
  })

  it('waits for full cards', () => {
    const { quota } = proposeWinners(PLAYERS, round({}, 17), HERITAGE_HOLES)
    expect(quota.incomplete).toBe(true)
    expect(quota.winners).toEqual([])
  })
})

describe('quota during the round', () => {
  it('compares points with the share of the quota due so far', () => {
    const rows = round({ ron: times(9, 0), nick: times(9, 1) }, 9)
    expect(quotaStanding(PLAYERS[0], rows, HERITAGE_HOLES)).toEqual({ quota: 26, points: 18, played: 9, pace: 5 })
    expect(quotaLeaderText(PLAYERS, rows, HERITAGE_HOLES)).toEqual({ who: 'Ron leads', detail: '5 over quota pace' })
  })

  it('names nobody before the first score', () => {
    expect(quotaLeaderText(PLAYERS, {}, HERITAGE_HOLES)).toEqual({ who: 'All square', detail: '' })
  })

  it('drops the word pace once every hole is in', () => {
    const rows = round({ ron: times(12, 0) })
    expect(quotaLeaderText(PLAYERS, rows, HERITAGE_HOLES).detail).toBe('2 under quota')
  })
})

describe('isQuotaOnly', () => {
  it('is true when no bet on holes won is on', () => {
    expect(isQuotaOnly(['quota', 'greenie_1'])).toBe(true)
    expect(isQuotaOnly(['quota', 'front'])).toBe(false)
    expect(isQuotaOnly(['net_overall'])).toBe(false)
  })
})
