import { describe, expect, it } from 'vitest'
import { HERITAGE_HOLES } from './heritage'
import { holesWonLeaderboard, leaderText, playerInitials, playerMarks } from './leaderboard'
import { scoreKey } from './scoring'

const PLAYERS = [
  { player_id: 'ron', name: 'Ron Ferriero', playingHandicap: 11 },
  { player_id: 'nick', name: 'Nick Thomason', playingHandicap: 15 },
  { player_id: 'bob', name: 'Bob Gansel', playingHandicap: 12 },
  { player_id: 'carl', name: 'Carl Valentino', playingHandicap: 15 }
]

function round(changes = {}) {
  const rows = {}
  for (const player of PLAYERS) {
    for (const hole of HERITAGE_HOLES) {
      const strokes = changes[player.player_id]?.[hole.hole] ?? hole.par
      rows[scoreKey(player.player_id, hole.hole)] = { strokes }
    }
  }
  return rows
}

describe('playerInitials', () => {
  it('uses the first and last name, or the first two letters of a single name', () => {
    expect(playerInitials('Nick Thomason')).toBe('NT')
    expect(playerInitials('Ron')).toBe('RO')
    expect(playerInitials('')).toBe('?')
  })
})

describe('playerMarks', () => {
  it('marks each hole won, each greenie, and both on the same par 3', () => {
    const rows = round({
      nick: { 1: 4, 3: 2 },
      ron: { 2: 3 }
    })
    const greenies = { greenie_1: 'nick' }
    expect(playerMarks('nick', PLAYERS, rows, HERITAGE_HOLES, greenies)).toEqual(['•', 'G•'])
    expect(playerMarks('ron', PLAYERS, rows, HERITAGE_HOLES, greenies)).toEqual(['•'])
  })

  it('still marks a greenie when the par 3 is tied', () => {
    expect(playerMarks('bob', PLAYERS, round(), HERITAGE_HOLES, { greenie_1: 'bob' })).toEqual(['G'])
  })
})

describe('holesWonLeaderboard', () => {
  it('is all square before anyone has won a hole', () => {
    const board = holesWonLeaderboard(PLAYERS, {}, HERITAGE_HOLES)
    expect(board.allSquare).toBe(true)
    expect(board.leaders).toEqual([])
  })

  it('is all square when every player has won the same number of holes', () => {
    const rows = round({
      ron: { 1: 4 },
      nick: { 2: 3 },
      bob: { 6: 3 },
      carl: { 7: 3 }
    })
    expect(holesWonLeaderboard(PLAYERS, rows, HERITAGE_HOLES).allSquare).toBe(true)
  })

  it('names a single leader and keeps their marks', () => {
    const rows = round({ ron: { 1: 4, 2: 3 } })
    const board = holesWonLeaderboard(PLAYERS, rows, HERITAGE_HOLES, { greenie_1: 'nick' })
    expect(board.allSquare).toBe(false)
    expect(board.holesWon).toBe(2)
    expect(board.leaders.map((row) => row.player.player_id)).toEqual(['ron'])
    expect(board.leaders[0].marks).toEqual(['•', '•'])
    expect(board.standings.find((row) => row.player.player_id === 'nick').marks).toEqual(['G'])
  })

  it('keeps every player tied for the lead', () => {
    const rows = round({ ron: { 1: 4 }, bob: { 2: 3 } })
    const board = holesWonLeaderboard(PLAYERS, rows, HERITAGE_HOLES)
    expect(board.allSquare).toBe(false)
    expect(board.leaders.map((row) => row.player.player_id)).toEqual(['ron', 'bob'])
  })

  it('does not count a hole until every player has a score', () => {
    const rows = round({ ron: { 1: 4 } })
    delete rows[scoreKey('carl', 1)]
    expect(holesWonLeaderboard(PLAYERS, rows, HERITAGE_HOLES).allSquare).toBe(true)
  })
})

describe('leaderText', () => {
  const board = (changes) => leaderText(holesWonLeaderboard(PLAYERS.map((player) => ({ ...player, playingHandicap: 0 })), round(changes), HERITAGE_HOLES))

  it('names one leader', () => {
    expect(board({ carl: { 1: 2 } })).toEqual({ who: 'Carl Valentino leads', detail: '1 hole won' })
  })

  it('names everyone who shares the lead', () => {
    expect(board({ carl: { 1: 2, 2: 1 }, bob: { 4: 1, 5: 1 } })).toEqual({ who: 'Bob Gansel and Carl Valentino lead', detail: '2 holes won' })
  })

  it('says all square when nobody is ahead', () => {
    expect(board({})).toEqual({ who: 'All square', detail: '' })
    expect(leaderText(null).who).toBe('All square')
  })
})
