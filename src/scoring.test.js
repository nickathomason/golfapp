import { describe, expect, it } from 'vitest'
import { HERITAGE_HOLES } from './heritage'
import { formatFirstPutt, playerProgress, scoreKey, scoreName, stepCount, stepStrokes } from './scoring'

describe('stepStrokes', () => {
  it('starts an empty score at par on the first tap, up or down', () => {
    expect(stepStrokes(null, 4, 1)).toBe(4)
    expect(stepStrokes(null, 5, -1)).toBe(5)
  })

  it('moves one stroke at a time after that', () => {
    expect(stepStrokes(4, 4, 1)).toBe(5)
    expect(stepStrokes(4, 4, -1)).toBe(3)
  })

  it('stays between 1 and 20', () => {
    expect(stepStrokes(1, 3, -1)).toBe(1)
    expect(stepStrokes(20, 5, 1)).toBe(20)
  })
})

describe('stepCount', () => {
  it('starts an empty count at the given value', () => {
    expect(stepCount(null, 1, { start: 2, min: 0, max: 10 })).toBe(2)
    expect(stepCount(null, -1, { start: 2, min: 0, max: 10 })).toBe(2)
  })

  it('stays inside its limits', () => {
    expect(stepCount(0, -1, { start: 2, min: 0, max: 10 })).toBe(0)
    expect(stepCount(10, 1, { start: 2, min: 0, max: 10 })).toBe(10)
    expect(stepCount(2, 1, { start: 2, min: 0, max: 10 })).toBe(3)
  })
})

describe('scoreName', () => {
  it('names a score against par', () => {
    expect(scoreName(4, 4)).toBe('Par')
    expect(scoreName(3, 4)).toBe('Birdie')
    expect(scoreName(3, 5)).toBe('Eagle')
    expect(scoreName(5, 4)).toBe('Bogey')
    expect(scoreName(6, 4)).toBe('Double bogey')
    expect(scoreName(8, 4)).toBe('+4')
    expect(scoreName(1, 3)).toBe('Hole in one')
  })

  it('is blank until a score is entered', () => {
    expect(scoreName(null, 4)).toBe('')
  })
})

describe('playerProgress', () => {
  it('adds up the holes a player has scored and compares them to par', () => {
    const rows = {
      [scoreKey('ron', 1)]: { strokes: 6 },
      [scoreKey('ron', 2)]: { strokes: 4 },
      [scoreKey('ron', 3)]: { strokes: 4 },
      [scoreKey('nick', 1)]: { strokes: 9 }
    }
    // Heritage holes 1 to 3 are par 5, 4 and 3
    expect(playerProgress(rows, 'ron', HERITAGE_HOLES)).toEqual({ holes: 3, strokes: 14, toPar: 2 })
  })

  it('ignores holes that have stats but no score yet', () => {
    const rows = { [scoreKey('ron', 1)]: { strokes: null, putts: 2 } }
    expect(playerProgress(rows, 'ron', HERITAGE_HOLES)).toEqual({ holes: 0, strokes: 0, toPar: 0 })
  })
})

describe('formatFirstPutt', () => {
  it('names a gimme and shows feet for the rest', () => {
    expect(formatFirstPutt(0)).toBe('Gimme')
    expect(formatFirstPutt(12)).toBe('12 ft')
  })
})
