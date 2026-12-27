import { describe, expect, it } from 'vitest'
import { dayPhrase, finishedInYear, greeting, lastRoundLine, moneyStandings } from './home'
import { formatMoneyShort } from './money'

const today = new Date(2026, 11, 28, 9) // a Monday
const round = { played_on: '2026-12-26' }
const line = (outcome, when = round) => lastRoundLine(when, outcome, 18, today, 'en-US')

describe('greeting', () => {
  it('follows the clock and uses the first name', () => {
    const at = (hour) => greeting('Nick Thomason', new Date(2026, 0, 1, hour))
    expect([0, 11, 12, 16, 17, 23].map(at).map((text) => text.split(' ')[1])).toEqual(['morning,', 'morning,', 'afternoon,', 'afternoon,', 'evening,', 'evening,'])
    expect(at(9)).toBe('Good morning, Nick')
    expect(greeting('', new Date(2026, 0, 1, 9))).toBe('Good morning')
  })
})

describe('dayPhrase', () => {
  it('names the day the way people do', () => {
    const say = (date) => dayPhrase(date, today, 'en-US')
    expect(['2026-12-28', '2026-12-27', '2026-12-26', '2026-12-22'].map(say)).toEqual(['today', 'yesterday', 'on Saturday', 'on Tuesday'])
    expect(say('2026-12-21')).toBe('on Mon, Dec 21')
    expect(say('2025-12-21')).toBe('on Sun, Dec 21, 2025')
  })
})

describe('lastRoundLine', () => {
  it('tells the score and the money', () => {
    expect(line({ score: 84, holes: 18, mine: 15 })).toBe('You shot 84 on Saturday and won $15.')
    expect(line({ score: 90, holes: 18, mine: -16.67 })).toBe('You shot 90 on Saturday and lost $16.67.')
    expect(line({ score: 90, holes: 18, mine: 0.001 })).toBe('You shot 90 on Saturday and broke even.')
  })

  it('leaves out what it does not know', () => {
    expect(line({ score: 40, holes: 9, mine: null })).toBe('You shot 40 through 9 holes on Saturday.')
    expect(line({ score: null, holes: 0, mine: -5 })).toBe('You lost $5 on Saturday.')
    expect(line({ score: null, holes: 0, mine: null })).toBeNull()
    expect(line(undefined)).toBeNull()
  })
})

describe('the year in money', () => {
  it('counts finished rounds in that calendar year only', () => {
    const rounds = [
      { id: 'a', played_on: '2026-01-01', phase: 'closed' }, { id: 'b', played_on: '2026-12-31', phase: null },
      { id: 'c', played_on: '2025-12-31', phase: 'closed' }, { id: 'd', played_on: '2026-06-01', phase: 'scoring' }
    ]
    expect(finishedInYear(rounds, 2026).map((row) => row.id)).toEqual(['a', 'b'])
    expect(finishedInYear(rounds, 2027)).toEqual([])
  })

  it('adds up each player, most first', () => {
    const row = (player_id, points, display_name) => ({ player_id, points, profiles: { display_name } })
    expect(moneyStandings([row('r', '10', 'Ron Ferriero'), row('n', -5, 'Nick Thomason'), row('r', 5, 'Ron Ferriero'), row('b', -10, 'Bob Gansel')], 'n'))
      .toEqual([{ id: 'r', name: 'Ron', total: 15 }, { id: 'n', name: 'You', total: -5 }, { id: 'b', name: 'Bob', total: -10 }])
    expect(moneyStandings([], 'n')).toEqual([])
  })

  it('writes whole dollars without cents', () => {
    expect([15, -5, 0, 16.67, 100].map(formatMoneyShort)).toEqual(['+$15', '−$5', '$0', '+$16.67', '+$100'])
  })
})
