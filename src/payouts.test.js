import { describe, expect, it } from 'vitest'
import { payoutPreview } from './bets'
import { ledgerTotals, listNames, roundOutcomes, settlePayments } from './payouts'

const IDS = ['bob', 'carl', 'nick', 'ron']
const lines = (totals, ids = IDS) => settlePayments(ids, totals).map((row) => `${row.from} pays ${row.to} ${row.amount}`)

describe('settlePayments', () => {
  it('sends every debt to a single winner', () => {
    expect(lines({ bob: -20, carl: 50, nick: -20, ron: -10 })).toEqual(['bob pays carl 20', 'nick pays carl 20', 'ron pays carl 10'])
  })

  it('pairs up matching amounts first', () => {
    expect(lines({ bob: -5, carl: 15, nick: 5, ron: -15 })).toEqual(['bob pays nick 5', 'ron pays carl 15'])
  })

  it('splits a debt when it has to', () => {
    expect(lines({ bob: 10, carl: -30, nick: 20, ron: 0 })).toEqual(['carl pays nick 20', 'carl pays bob 10'])
  })

  it('asks nobody for loose change', () => {
    // A $5 pot split three ways, twice, as close_round() rounds it
    expect(lines({ bob: 5.01, carl: -5, nick: 4.99, ron: -5 })).toEqual(['carl pays bob 5', 'ron pays nick 4.99'])
    expect(lines({ bob: 0.01, carl: -0.01, nick: 0, ron: 0 })).toEqual([])
  })

  it('has nothing to do when everyone is even', () => {
    expect(lines({})).toEqual([])
  })

  it('leaves everyone settled within loose change, whoever wins what', () => {
    const picks = [['bob'], ['carl', 'ron'], ['nick', 'bob', 'ron'], [], IDS, ['ron']]
    for (const front of picks) for (const back of picks) for (const net_overall of picks) for (const teams of picks) {
      const totals = payoutPreview(IDS, { front, back, net_overall, teams })
      const payments = settlePayments(IDS, totals)
      const left = { ...totals }
      for (const { from, to, amount } of payments) {
        expect(amount).toBeGreaterThan(0.09)
        left[from] += amount
        left[to] -= amount
      }
      for (const id of IDS) expect(Math.abs(left[id])).toBeLessThan(0.12)
      expect(payments.length).toBeLessThan(IDS.length)
    }
  })
})

describe('roundOutcomes', () => {
  const entry = (round_id, player_id, points) => ({ round_id, player_id, points, profiles: { display_name: player_id.toUpperCase() } })
  const ledger = [
    entry('r1', 'carl', 15), entry('r1', 'nick', '-5'), entry('r1', 'bob', -5), entry('r1', 'nick', -5),
    entry('r2', 'carl', 5), entry('r2', 'nick', 5), entry('r2', 'bob', -10)
  ]
  const scores = Array.from({ length: 18 }, (_, i) => ({ round_id: 'r1', player_id: 'nick', hole: i + 1, strokes: 5 }))
  const outcomes = roundOutcomes(['r1', 'r2', 'r3'], ledger, scores, 'nick')

  it('adds up the bets', () => {
    expect(ledgerTotals([entry('r', 'a', '1.67'), entry('r', 'a', '1.66')])).toEqual({ a: 3.33 })
    expect(outcomes.r1).toEqual({ winners: ['CARL'], best: 15, mine: -10, score: 90, holes: 18 })
  })

  it('names everyone who shares the top', () => {
    expect(outcomes.r2).toEqual({ winners: ['CARL', 'You'], best: 5, mine: 5, score: null, holes: 0 })
  })

  it('has no winner when no bet paid out', () => {
    expect(outcomes.r3).toEqual({ winners: [], best: 0, mine: null, score: null, holes: 0 })
  })
})

describe('listNames', () => {
  it('joins names the way people say them', () => {
    expect([[], ['Bob'], ['Bob', 'Carl'], ['Bob', 'Carl', 'Ron']].map(listNames)).toEqual(['', 'Bob', 'Bob and Carl', 'Bob, Carl and Ron'])
  })
})
