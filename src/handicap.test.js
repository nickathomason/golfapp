import { describe, expect, it } from 'vitest'
import { courseHandicap, parseIndex } from './handicap'
import { HERITAGE_COURSE_NAME } from './heritage'
import { DEFAULT_FOURSOME } from './roundDefaults'

const at = (index, tee, course = HERITAGE_COURSE_NAME) => courseHandicap(index, tee, course)

describe('courseHandicap', () => {
  it('matches what the group already plays off', () => {
    for (const { ghinIndex, tee, playingHandicap } of DEFAULT_FOURSOME) expect(at(ghinIndex, tee)).toBe(playingHandicap)
  })

  it('gives more strokes from longer tees', () => {
    expect(['Red', 'White', 'Member', 'Blue'].map((tee) => at('20.9', tee))).toEqual([12, 21, 23, 24])
  })

  it('takes strokes from very good players', () => {
    expect(at('+1.2', 'White')).toBe(-5)
    expect(at('0', 'Red')).toBe(-10)
  })

  it('never says minus zero', () => {
    expect(Object.is(at('9.5', 'Red'), 0)).toBe(true)
  })

  it('leaves it to the player when it cannot know', () => {
    expect(at('20.9', 'Black')).toBeNull()
    expect(at('20.9', 'White', 'Pine Hills')).toBeNull()
    for (const typed of ['', null, undefined, '+', '-', 'abc', '209']) expect(at(typed, 'White')).toBeNull()
  })
})

describe('parseIndex', () => {
  it('reads an index the way GHIN writes it', () => {
    expect([' 20.9 ', '20.', '+1.2', '-1.2', 16.1].map(parseIndex)).toEqual([20.9, 20, -1.2, -1.2, 16.1])
    expect(parseIndex('')).toBeNull()
  })

  it('turns away a missed decimal point', () => {
    expect(parseIndex('209')).toBeNaN()
    expect(parseIndex('54')).toBe(54)
  })
})
