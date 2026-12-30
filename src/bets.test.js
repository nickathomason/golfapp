import { describe, expect, it } from 'vitest'
import { HERITAGE_HOLES } from './heritage'
import { scoreKey } from './scoring'
import {
  greenieCategoryByHole,
  holeResult,
  payoutPreview,
  proposeWinners,
  strokesGiven,
  strokesOnHole
} from './bets'

const PLAYERS = [
  { player_id: 'ron', name: 'Ron', team: 1, playingHandicap: 11 },
  { player_id: 'nick', name: 'Nick', team: 1, playingHandicap: 15 },
  { player_id: 'bob', name: 'Bob', team: 2, playingHandicap: 12 },
  { player_id: 'carl', name: 'Carl', team: 2, playingHandicap: 15 }
]

// Everyone makes par on every hole, except where changes[player][hole] gives a gross score.
function round(changes = {}, holeCount = 18) {
  const rows = {}
  for (const player of PLAYERS) {
    for (const hole of HERITAGE_HOLES.slice(0, holeCount)) {
      const strokes = changes[player.player_id]?.[hole.hole] ?? hole.par
      rows[scoreKey(player.player_id, hole.hole)] = { strokes }
    }
  }
  return rows
}

describe('strokesGiven', () => {
  it('gives the lowest handicap nothing and everyone else the difference', () => {
    expect(strokesGiven(PLAYERS)).toEqual({ ron: 0, nick: 4, bob: 1, carl: 4 })
  })

  it('treats a missing handicap as zero', () => {
    expect(strokesGiven([
      { player_id: 'a', playingHandicap: null },
      { player_id: 'b', playingHandicap: 6 }
    ])).toEqual({ a: 0, b: 6 })
  })
})

describe('strokesOnHole', () => {
  it('gives one stroke on the hardest holes, up to the number of strokes', () => {
    expect(strokesOnHole(4, 1)).toBe(1)
    expect(strokesOnHole(4, 4)).toBe(1)
    expect(strokesOnHole(4, 5)).toBe(0)
    expect(strokesOnHole(0, 1)).toBe(0)
  })

  it('goes round the card again past 18 strokes', () => {
    expect(strokesOnHole(20, 2)).toBe(2)
    expect(strokesOnHole(20, 3)).toBe(1)
  })
})

describe('holeResult', () => {
  const hole4 = HERITAGE_HOLES[3] // handicap 1: Nick, Bob and Carl each get a stroke
  const hole1 = HERITAGE_HOLES[0] // handicap 9: nobody gets a stroke

  it('is won by the lowest net score', () => {
    const rows = round({ ron: { 4: 4 }, nick: { 4: 4 }, bob: { 4: 5 }, carl: { 4: 6 } })
    expect(holeResult(PLAYERS, rows, hole4)).toEqual({ decided: true, winner: 'nick', net: 3 })
  })

  it('has no winner when the lowest net score is shared', () => {
    const rows = round({ ron: { 4: 4 }, nick: { 4: 5 }, bob: { 4: 6 }, carl: { 4: 6 } })
    expect(holeResult(PLAYERS, rows, hole4)).toEqual({ decided: true, winner: null, net: 4 })
  })

  it('uses gross scores where nobody gets a stroke', () => {
    const rows = round({ carl: { 1: 4 } })
    expect(holeResult(PLAYERS, rows, hole1)).toEqual({ decided: true, winner: 'carl', net: 4 })
  })

  it('is undecided until every player has a score', () => {
    const rows = round()
    delete rows[scoreKey('bob', 1)]
    expect(holeResult(PLAYERS, rows, hole1)).toEqual({ decided: false, winner: null, net: null })
  })
})

describe('proposeWinners', () => {
  it('gives Front, Back and Overall to whoever won the most holes', () => {
    // Ron birdies 1 and 2, Nick birdies 10. Every other hole is tied on net.
    const rows = round({ ron: { 1: 4, 2: 3 }, nick: { 10: 3 } })
    const bets = proposeWinners(PLAYERS, rows, HERITAGE_HOLES)
    expect(bets.front.winners).toEqual(['ron'])
    expect(bets.back.winners).toEqual(['nick'])
    expect(bets.overall.winners).toEqual(['ron'])
    expect(bets.overall.scores).toEqual([
      { label: 'Ron', value: 2 },
      { label: 'Nick', value: 1 },
      { label: 'Bob', value: 0 },
      { label: 'Carl', value: 0 }
    ])
  })

  it('makes everyone tied for most holes a winner', () => {
    const rows = round({ ron: { 1: 4 }, bob: { 2: 3 } })
    expect(proposeWinners(PLAYERS, rows, HERITAGE_HOLES).front.winners).toEqual(['ron', 'bob'])
  })

  it('proposes nobody when no hole was won', () => {
    expect(proposeWinners(PLAYERS, round(), HERITAGE_HOLES).front.winners).toEqual([])
  })

  it('gives Net Score to the lowest gross minus Round HCP', () => {
    const rows = round({ ron: { 1: 4, 2: 3 }, nick: { 10: 3 } })
    const bets = proposeWinners(PLAYERS, rows, HERITAGE_HOLES)
    // Par is 72: Ron 70 - 11, Nick 71 - 15, Bob 72 - 12, Carl 72 - 15
    expect(bets.net_overall.scores).toEqual([
      { label: 'Nick', value: 56 },
      { label: 'Carl', value: 57 },
      { label: 'Ron', value: 59 },
      { label: 'Bob', value: 60 }
    ])
    expect(bets.net_overall.winners).toEqual(['nick'])
  })

  it('gives Teams to the pair with the lower combined net score', () => {
    const rows = round({ ron: { 1: 4, 2: 3 }, nick: { 10: 3 } })
    const bets = proposeWinners(PLAYERS, rows, HERITAGE_HOLES)
    expect(bets.teams.scores).toEqual([
      { label: 'Team 1: Ron and Nick', value: 115 },
      { label: 'Team 2: Bob and Carl', value: 117 }
    ])
    expect(bets.teams.winners).toEqual(['ron', 'nick'])
  })

  it('makes all four winners when the teams tie', () => {
    // All pars is 118 against 117, so one birdie from Ron levels it.
    const rows = round({ ron: { 1: 4 } })
    expect(proposeWinners(PLAYERS, rows, HERITAGE_HOLES).teams.winners).toEqual(['ron', 'nick', 'bob', 'carl'])
  })

  it('waits for full cards before proposing Net Score and Teams', () => {
    const bets = proposeWinners(PLAYERS, round({ ron: { 1: 4 } }, 9), HERITAGE_HOLES)
    expect(bets.front.winners).toEqual(['ron'])
    expect(bets.net_overall.winners).toEqual([])
    expect(bets.net_overall.incomplete).toBe(true)
    expect(bets.teams.winners).toEqual([])
    expect(bets.teams.incomplete).toBe(true)
  })
})

describe('greenieCategoryByHole', () => {
  it('numbers the par 3s in playing order', () => {
    expect(greenieCategoryByHole(HERITAGE_HOLES)).toEqual({
      3: 'greenie_1',
      5: 'greenie_2',
      11: 'greenie_3',
      16: 'greenie_4'
    })
  })
})

describe('payoutPreview', () => {
  const ids = PLAYERS.map((player) => player.player_id)

  it('has each loser pay $5 to the winner', () => {
    expect(payoutPreview(ids, { front: ['ron'] })).toEqual({ ron: 15, nick: -5, bob: -5, carl: -5 })
  })

  it('uses the amount set for the round', () => {
    expect(payoutPreview(ids, { front: ['ron'] }, 2.5)).toEqual({ ron: 7.5, nick: -2.5, bob: -2.5, carl: -2.5 })
  })

  it('splits a pot between several winners', () => {
    expect(payoutPreview(ids, { teams: ['ron', 'nick'] })).toEqual({ ron: 5, nick: 5, bob: -5, carl: -5 })
  })

  it('adds the bets together and skips those with no winner', () => {
    expect(payoutPreview(ids, { front: ['ron'], back: [], teams: ['bob', 'carl'] }))
      .toEqual({ ron: 10, nick: -10, bob: 0, carl: 0 })
  })

  it('moves no money when everyone is a winner', () => {
    expect(payoutPreview(ids, { teams: ids })).toEqual({ ron: 0, nick: 0, bob: 0, carl: 0 })
  })
})
