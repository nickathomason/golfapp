import { describe, expect, it } from 'vitest'
import { fromLocal, yardsToMeters } from './geo'
import { fetchAllRows } from './seasonStats'
import { STARTER_CLUBS, bagProblem, bestReading, clubDistances, measureHole, percentile } from './shots'

const origin = { lat: 34, lng: -84 }
let nextId = 0
const mark = (yards, second, over = {}) => ({
  id: String(nextId += 1),
  round_id: 'r1',
  hole: 1,
  club: '7 iron',
  ...fromLocal(origin, { x: 0, y: yardsToMeters(yards) }),
  accuracy_m: '4.00',
  swing: 'full',
  mishit: false,
  after_drop: false,
  marked_at: new Date(Date.UTC(2026, 4, 1, 12, 0, second)).toISOString(),
  ...over
})
const yards = (shots) => measureHole(shots).map((shot) => (shot.yards == null ? null : Math.round(shot.yards)))

describe('shots on a hole', () => {
  it('orders marks by time and measures to the next one', () => {
    const shots = measureHole([mark(350, 3), mark(0, 1), mark(230, 2)])
    expect(shots.map((shot) => shot.number)).toEqual([1, 2, 3])
    expect(shots.map((shot) => shot.yards && Math.round(shot.yards))).toEqual([230, 120, null])
  })

  it('gives no distance to a shot followed by a drop', () => {
    expect(yards([mark(0, 1), mark(200, 2, { after_drop: true }), mark(340, 3)])).toEqual([null, 140, null])
  })

  it('closes the approach at the putter and does not measure putts', () => {
    expect(yards([mark(200, 1), mark(350, 2, { club: 'Putter' }), mark(352, 3, { club: 'putter' })])).toEqual([150, null, null])
  })

  it('flags a weak mark', () => {
    expect(measureHole([mark(0, 1), mark(100, 2, { accuracy_m: '10.10' })]).map((shot) => shot.weak)).toEqual([false, true])
  })
})

describe('club distances', () => {
  // One hole per shot, each going the given distance
  const played = (distances, over = {}, next = {}) => distances.flatMap((distance, i) => [
    mark(0, 1, { hole: i + 1, ...over }), mark(distance, 2, { hole: i + 1, club: null, ...next })
  ])

  it('waits for five shots', () => {
    expect(clubDistances([])).toEqual({})
    expect(clubDistances(played([150, 151, 152, 153]))).toEqual({ '7 iron': { count: 4, middle: null, low: null, high: null } })
    expect(clubDistances(played([150, 140, 170, 160, 130]))['7 iron']).toEqual({ count: 5, middle: 150, low: 140, high: 160 })
    expect(clubDistances(played([130, 140, 150, 160, 170, 180]))['7 iron']).toEqual({ count: 6, middle: 155, low: 143, high: 168 })
  })

  it.each([
    ['partial swings', { swing: 'partial' }, {}],
    ['mishits', { mishit: true }, {}],
    ['shots with no club', { club: null }, {}],
    ['putts', { club: 'Putter' }, {}],
    ['a weak start', { accuracy_m: '15.10' }, {}],
    ['a weak finish', {}, { accuracy_m: '15.10' }],
    ['shots before a drop', {}, { after_drop: true }]
  ])('leaves out %s', (_, over, next) => {
    expect(clubDistances(played([150, 150, 150, 150, 150], over, next))).toEqual({})
  })

  it('keeps 15 m readings and never joins two rounds or holes', () => {
    expect(clubDistances(played([150], {}, { accuracy_m: '15.00' }))['7 iron'].count).toBe(1)
    expect(clubDistances([mark(0, 1), mark(150, 2, { round_id: 'r2' }), mark(300, 3, { hole: 2 })])).toEqual({})
  })

  it('reads past 1,000 rows', async () => {
    const all = Array.from({ length: 600 }, (_, i) => played([150], { round_id: `r${i}` }, { round_id: `r${i}` })).flat()
    const { data } = await fetchAllRows(async (from, to) => ({ data: all.slice(from, to + 1), error: null }))
    expect(clubDistances(data)['7 iron']).toEqual({ count: 600, middle: 150, low: 150, high: 150 })
  })

  it('works out percentiles', () => {
    expect(percentile([], 0.5)).toBe(null)
    expect(percentile([3], 0.25)).toBe(3)
    expect(percentile([4, 1, 3, 2], 0.5)).toBe(2.5)
  })
})

describe('marking', () => {
  const reading = (at, accuracy) => ({ at, accuracy })

  it('takes the best reading of the last three seconds', () => {
    const readings = [reading(6900, 2), reading(7000, 8), reading(8000, 5), reading(9000, 12)]
    expect(bestReading(readings, 10000)).toBe(readings[2])
    expect(bestReading([reading(9000, 40)], 10000).accuracy).toBe(40)
    expect(bestReading([reading(9000, 101)], 10000)).toBe(null)
    expect(bestReading([], 10000)).toBe(null)
  })
})

describe('bag', () => {
  const row = (club, original = club, carry = '') => ({ club, original, carry })

  it('starts with 14 clubs', () => {
    expect(STARTER_CLUBS).toHaveLength(14)
    expect(bagProblem(STARTER_CLUBS.map((club) => row(club, null)), [])).toBe(null)
  })

  it('refuses a fifteenth club, blanks, repeats and odd carries', () => {
    expect(bagProblem([...STARTER_CLUBS, '2 iron'].map((club) => row(club, null)), [])).toMatch(/up to 14/)
    expect(bagProblem([row(' ', null)], [])).toMatch(/needs a name/)
    expect(bagProblem([row('PW'), row('pw ', null)], ['PW'])).toMatch(/twice/)
    expect(bagProblem([row('PW', 'PW', '0')], ['PW'])).toMatch(/1 to 400/)
    expect(bagProblem([row('PW', 'PW', '118')], ['PW'])).toBe(null)
  })

  it('does not let a rename take over another club’s shots', () => {
    expect(bagProblem([row('5w', '5 wood')], ['5 wood'])).toBe(null)
    expect(bagProblem([row('PW', 'GW'), row('GW', 'PW')], ['PW', 'GW'])).toMatch(/already in the bag/)
    expect(bagProblem([row('PW', 'GW')], ['PW', 'GW'])).toMatch(/already in the bag/)
  })
})
