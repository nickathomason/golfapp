import { describe, expect, it } from 'vitest'
import { entriesFromLedger, entryAmounts, entryProblem, lastAmount, outOfBalance, typedCents } from './settleEntry'

const entry = (name, side = '', amount = '') => ({ playerId: name.toLowerCase(), name, side, amount })

describe('typedCents', () => {
  it('reads dollars and cents and nothing else', () => {
    expect(['15', '$12.50', '.5', '0', ' 7. '].map(typedCents)).toEqual([1500, 1250, 50, 0, 700])
    expect(['', '-5', '1.234', 'ten', '10001', null].map(typedCents)).toEqual([null, null, null, null, null, null])
  })
})

describe('lastAmount', () => {
  it('works out the one player left', () => {
    expect(lastAmount([entry('Ron', 'won', '20.10'), entry('Bob', 'lost', '5'), entry('Nick')]))
      .toEqual({ playerId: 'nick', side: 'lost', amount: '15.10' })
    expect(lastAmount([entry('Ron', 'lost', '20'), entry('Nick')])).toEqual({ playerId: 'nick', side: 'won', amount: '20' })
  })

  it('says nothing while it would be a guess', () => {
    expect(lastAmount([entry('Ron', 'won', '20'), entry('Bob'), entry('Nick')])).toBeNull()
    expect(lastAmount([entry('Ron', '', '20'), entry('Nick')])).toBeNull()
    expect(lastAmount([entry('Nick')])).toBeNull()
  })
})

describe('entryProblem', () => {
  it('asks for what is missing', () => {
    expect(entryProblem([entry('Ron', 'won', '5')])).toMatch('two players')
    expect(entryProblem([entry('Ron', 'won', '5'), entry('Nick')])).toMatch('amount for Nick')
    expect(entryProblem([entry('Ron', 'won', '5'), entry('Nick', 'lost', 'x')])).toMatch('Check the amount for Nick')
    expect(entryProblem([entry('Ron', 'won', '5'), entry('Nick', '', '5')])).toMatch('Won or Lost for Nick')
  })

  it('holds back a settle up that does not balance', () => {
    expect(entryProblem([entry('Ron', 'won', '20'), entry('Nick', 'lost', '15')])).toMatch('$5.00 more')
    expect(entryProblem([entry('Ron', 'won', '10'), entry('Nick', 'lost', '15')])).toMatch('$5.00 less')
  })

  it('passes one that does, without cents drifting', () => {
    const entries = [entry('Ron', 'won', '0.30'), entry('Bob', 'lost', '0.10'), entry('Nick', 'lost', '0.20'), entry('Carl', '', '0')]
    expect(outOfBalance(entries)).toBe(0)
    expect(entryProblem(entries)).toBeNull()
    expect(entryAmounts(entries).map((row) => row.amount)).toEqual([0.3, -0.1, -0.2, 0])
  })
})

it('reads a saved settle up back into the form', () => {
  const rows = [
    { player_id: 'r', points: -12.5, profiles: { display_name: 'Ron' } },
    { player_id: 'b', points: '12.50', profiles: { display_name: 'Bob' } },
    { player_id: 'c', points: 0, profiles: { display_name: 'Carl' } }
  ]
  const entries = entriesFromLedger(rows)
  expect(entries.map(({ name, side, amount }) => [name, side, amount])).toEqual([['Bob', 'won', '12.50'], ['Carl', '', '0'], ['Ron', 'lost', '12.50']])
  expect(entryProblem(entries)).toBeNull()
})
