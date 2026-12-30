import { describe, expect, it } from 'vitest'
import { greenieCategoryByHole } from './bets'
import {
  CHATEAU_COURSE_NAME,
  CHATEAU_HOLES,
  CHATEAU_TEE_OPTIONS,
  WOODLANDS_COURSE_NAME,
  WOODLANDS_HOLES,
  WOODLANDS_TEE_OPTIONS
} from './chateauElan'
import { courseCard, guestTee, matchingTee } from './courses'
import { courseHandicap } from './handicap'
import { HERITAGE_COURSE_NAME } from './heritage'
import { slotForPlayer } from './roundDefaults'

const nines = (holes, valueOf) => [holes.slice(0, 9), holes.slice(9)]
  .map((nine) => nine.reduce((sum, hole) => sum + valueOf(hole), 0))
const yardsByTee = (holes, tees) => Object.fromEntries(tees.map((tee) => [tee, nines(holes, (hole) => hole.yards[tee])]))

describe('the Chateau Elan cards', () => {
  it('add up to the Out and In yardages printed on them', () => {
    expect(yardsByTee(CHATEAU_HOLES, CHATEAU_TEE_OPTIONS)).toEqual({
      Silver: [3583, 3447], Green: [3339, 3145], Gold: [3063, 2837], Blue: [2810, 2563], Black: [2680, 2412]
    })
    // Green Out is printed as 3,235, which its holes do not add up to
    expect(yardsByTee(WOODLANDS_HOLES, WOODLANDS_TEE_OPTIONS)).toEqual({
      Gold: [3431, 3304], Green: [3244, 3120], White: [3023, 2904], Burgundy: [2503, 2347]
    })
  })

  it('have the printed pars, every stroke index once, and a par 3 for each greenie bet', () => {
    expect(nines(CHATEAU_HOLES, (hole) => hole.par)).toEqual([36, 35])
    expect(nines(WOODLANDS_HOLES, (hole) => hole.par)).toEqual([36, 36])
    for (const holes of [CHATEAU_HOLES, WOODLANDS_HOLES]) {
      expect(holes.map((hole) => hole.strokeIndex).sort((a, b) => a - b)).toEqual(Array.from({ length: 18 }, (_, i) => i + 1))
    }
    expect(Object.keys(greenieCategoryByHole(CHATEAU_HOLES))).toEqual(['6', '8', '12', '16'])
    expect(Object.keys(greenieCategoryByHole(WOODLANDS_HOLES))).toEqual(['2', '6', '13', '17'])
  })

  it("give strokes from the men's ratings, and none from the women's tees", () => {
    const strokes = (tees, course) => tees.map((tee) => courseHandicap('16.1', tee, course))
    expect(strokes(CHATEAU_TEE_OPTIONS, CHATEAU_COURSE_NAME)).toEqual([22, 19, 16, 13, null])
    expect(strokes(WOODLANDS_TEE_OPTIONS, WOODLANDS_COURSE_NAME)).toEqual([20, 18, 14, null])
  })

  it('are found with or without accents, but not when the course is left out', () => {
    expect(courseCard('Château Élan Woodlands')?.name).toBe(WOODLANDS_COURSE_NAME)
    expect(courseCard('Chateau Elan Chateau Course')?.name).toBe(CHATEAU_COURSE_NAME)
    expect(courseCard('Chateau Elan')).toBeNull()
  })
})

describe('tees at Chateau Elan', () => {
  it('go by length when the same color is a much longer or shorter tee', () => {
    const from = (course) => ['Black', 'Blue', 'Member', 'White', 'Red'].map((tee) => matchingTee(tee, HERITAGE_COURSE_NAME, course))
    expect(from(CHATEAU_COURSE_NAME)).toEqual(['Silver', 'Green', 'Green', 'Gold', 'Black'])
    expect(from(WOODLANDS_COURSE_NAME)).toEqual(['Gold', 'Green', 'Green', 'White', 'Burgundy'])
  })

  it('start a guest from a tee the course has', () => {
    expect(guestTee(CHATEAU_COURSE_NAME)).toBe('Gold')
    expect(matchingTee('White', 'Pine Hills', CHATEAU_COURSE_NAME)).toBe('Gold')
    expect(slotForPlayer({ id: 'dave', display_name: 'Dave' }, {}, CHATEAU_COURSE_NAME).tee).toBe('Gold')
    expect(guestTee('Pine Hills')).toBe('White')
  })
})
