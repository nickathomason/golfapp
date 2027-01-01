import { describe, expect, it } from 'vitest'
import { canDeleteRound, findActiveRound, firstOpenHole, formatRoundDate, phaseLabel, withRound } from './rounds'
import { scoreKey } from './scoring'

describe('findActiveRound', () => {
  it('returns nothing when every round is closed or predates the round flow', () => {
    expect(findActiveRound([
      { id: 'a', played_on: '2026-12-20', phase: 'closed' },
      { id: 'b', played_on: '2026-12-10', phase: null }
    ])).toBeNull()
  })

  it('returns the round still being scored, confirmed or settled', () => {
    expect(findActiveRound([
      { id: 'a', played_on: '2026-12-25', phase: 'closed' },
      { id: 'b', played_on: '2026-12-24', phase: 'confirm' }
    ]).id).toBe('b')
  })

  it('prefers the most recent one, then the one created last', () => {
    expect(findActiveRound([
      { id: 'old', played_on: '2026-12-01', phase: 'scoring', created_at: '2026-12-01T10:00:00Z' },
      { id: 'morning', played_on: '2026-12-25', phase: 'scoring', created_at: '2026-12-25T08:00:00Z' },
      { id: 'afternoon', played_on: '2026-12-25', phase: 'scoring', created_at: '2026-12-25T13:00:00Z' }
    ]).id).toBe('afternoon')
  })
})

describe('canDeleteRound', () => {
  it('allows a round that is still being scored, confirmed or settled', () => {
    for (const phase of ['scoring', 'confirm', 'settle']) expect(canDeleteRound({ phase }, false)).toBe(true)
  })

  it('refuses a closed round and one from before the round flow', () => {
    expect(canDeleteRound({ phase: 'closed' }, false)).toBe(false)
    expect(canDeleteRound({ phase: null }, false)).toBe(false)
  })

  it('refuses a round that was paid out and reopened', () => {
    expect(canDeleteRound({ phase: 'settle' }, true)).toBe(false)
  })
})

describe('firstOpenHole', () => {
  const rows = {
    [scoreKey('ron', 1)]: { strokes: 5 },
    [scoreKey('nick', 1)]: { strokes: 6 },
    [scoreKey('ron', 2)]: { strokes: 4 },
    [scoreKey('nick', 2)]: { strokes: null, putts: 2 }
  }

  it('is the first hole where one of the players has no score', () => {
    expect(firstOpenHole(rows, ['ron', 'nick'], 18)).toBe(2)
  })

  it('only looks at the players it is given', () => {
    expect(firstOpenHole(rows, ['ron'], 18)).toBe(3)
  })

  it('is the last hole when everything is scored', () => {
    expect(firstOpenHole(rows, ['ron'], 2)).toBe(2)
  })

  it('is hole 1 when there are no players', () => {
    expect(firstOpenHole(rows, [], 18)).toBe(1)
  })
})

describe('phaseLabel', () => {
  it('describes where a round is', () => {
    expect(phaseLabel('scoring')).toBe('In progress')
    expect(phaseLabel('confirm')).toBe('Confirming scores')
    expect(phaseLabel('settle')).toBe('Settling up')
    expect(phaseLabel('closed')).toBe('Closed')
    expect(phaseLabel(null)).toBe('')
  })
})

describe('formatRoundDate', () => {
  const christmas = new Date(2026, 11, 25)

  it('says Today and Yesterday', () => {
    expect(formatRoundDate('2026-12-25', christmas)).toBe('Today')
    expect(formatRoundDate('2026-12-24', christmas)).toBe('Yesterday')
  })

  it('shows the weekday and date otherwise, with the year when it differs', () => {
    expect(formatRoundDate('2026-12-12', christmas, 'en-US')).toBe('Sat, Dec 12')
    expect(formatRoundDate('2025-07-04', christmas, 'en-US')).toBe('Fri, Jul 4, 2025')
  })
})

describe('withRound', () => {
  it('puts a round typed in late where its date belongs, and replaces one already there', () => {
    const rounds = [{ id: 'c', played_on: '2026-12-26' }, { id: 'a', played_on: '2026-12-12' }]
    const added = withRound(rounds, { id: 'b', played_on: '2026-12-19' })
    expect(added.map((round) => round.id)).toEqual(['c', 'b', 'a'])
    expect(withRound(added, { id: 'a', played_on: '2026-12-31' }).map((round) => round.id)).toEqual(['a', 'c', 'b'])
  })
})
