import { describe, expect, it } from 'vitest'
import { roundStats } from './stats'

const PLAYERS = [
  { player_id: 'ron', name: 'Ron Ferriero' },
  { player_id: 'nick', name: 'Nick Thomason' }
]

const score = (player_id, hole, extra = {}) => ({
  player_id, hole, strokes: 4, putts: null, drive_result: null, first_putt_feet: null, note: null, ...extra
})

describe('roundStats', () => {
  it('adds up putts on the holes where they were entered', () => {
    const [ron] = roundStats(PLAYERS, [
      score('ron', 1, { putts: 2 }),
      score('ron', 2, { putts: 1 }),
      score('ron', 3, { putts: 3 }),
      score('ron', 4, { putts: 4 }),
      score('ron', 5, { putts: 0 }),
      score('ron', 6)
    ])
    expect(ron.putts).toEqual({ holes: 5, total: 10, average: 2, onePutts: 1, threePutts: 2 })
  })

  it('counts tee shots by where they went', () => {
    const [ron] = roundStats(PLAYERS, [
      score('ron', 1, { drive_result: 'Hit' }),
      score('ron', 2, { drive_result: 'Left' }),
      score('ron', 3, { drive_result: 'Hit' }),
      score('ron', 4, { drive_result: 'Right' }),
      score('ron', 5, { drive_result: 'Left' }),
      score('ron', 6)
    ])
    expect(ron.teeShots).toEqual({
      holes: 5,
      hit: 2,
      misses: [{ result: 'Left', count: 2 }, { result: 'Right', count: 1 }]
    })
  })

  it('averages the first putt distance', () => {
    const [ron] = roundStats(PLAYERS, [
      score('ron', 1, { first_putt_feet: 10 }),
      score('ron', 2, { first_putt_feet: 25 }),
      score('ron', 3)
    ])
    expect(ron.firstPutt).toEqual({ holes: 2, averageFeet: 17.5, gimmes: 0 })
  })

  it('counts gimmes apart from the first putt average', () => {
    const [ron, nick] = roundStats(PLAYERS, [
      score('ron', 1, { first_putt_feet: 20 }),
      score('ron', 2, { first_putt_feet: 0 }),
      score('nick', 1, { first_putt_feet: 0 })
    ])
    expect(ron.firstPutt).toEqual({ holes: 1, averageFeet: 20, gimmes: 1 })
    expect(nick.firstPutt).toEqual({ holes: 0, averageFeet: null, gimmes: 1 })
    expect(nick.hasAny).toBe(true)
  })

  it('lists notes in hole order', () => {
    const [ron] = roundStats(PLAYERS, [
      score('ron', 12, { note: 'Chip in' }),
      score('ron', 4, { note: 'Lost ball' }),
      score('ron', 5, { note: '  ' })
    ])
    expect(ron.notes).toEqual([{ hole: 4, note: 'Lost ball' }, { hole: 12, note: 'Chip in' }])
  })

  it('keeps each player to their own scores, in the order given', () => {
    const stats = roundStats(PLAYERS, [score('nick', 1, { putts: 3 }), score('ron', 1, { putts: 1 })])
    expect(stats.map((entry) => [entry.name, entry.putts.total])).toEqual([['Ron Ferriero', 1], ['Nick Thomason', 3]])
  })

  it('says when a player recorded nothing', () => {
    const [ron, nick] = roundStats(PLAYERS, [score('ron', 1), score('nick', 1, { putts: 2 })])
    expect(ron.hasAny).toBe(false)
    expect(ron.putts).toEqual({ holes: 0, total: 0, average: null, onePutts: 0, threePutts: 0 })
    expect(nick.hasAny).toBe(true)
  })

  it('counts a wider tee miss and bunker shots', () => {
    const [ron] = roundStats(PLAYERS, [
      score('ron', 1, { drive_result: 'Far left', fairway_bunker: 2, hazard_water: 1 })
    ])
    expect(ron.teeShots.misses).toEqual([{ result: 'Far left', count: 1 }])
    expect(ron.shotCounts).toEqual([
      { key: 'fairway_bunker', label: 'Fairway bunker', total: 2 },
      { key: 'hazard_water', label: 'Hazard / water', total: 1 }
    ])
  })
})
