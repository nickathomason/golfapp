import { describe, expect, it } from 'vitest'
import { BEARS_BEST_COURSE_NAME, BEARS_BEST_HOLES, BEARS_BEST_TEE_OPTIONS } from './bearsBest'
import { greenieCategoryByHole } from './bets'
import { CHATEAU_COURSE_NAME, WOODLANDS_COURSE_NAME } from './chateauElan'
import { COURSE_NAMES, courseCard, courseChoices, matchingTee, teeOptionsForCourse } from './courses'
import { courseHandicap } from './handicap'
import { HERITAGE_COURSE_NAME } from './heritage'

const total = (holes, valueOf) => holes.reduce((sum, hole) => sum + valueOf(hole), 0)

describe("the Bear's Best card", () => {
  it('adds up to the Out and In yardages printed on it', () => {
    const nines = Object.fromEntries(BEARS_BEST_TEE_OPTIONS.map((tee) => [tee, [
      total(BEARS_BEST_HOLES.slice(0, 9), (hole) => hole.yards[tee]),
      total(BEARS_BEST_HOLES.slice(9), (hole) => hole.yards[tee])
    ]]))
    // The card prints no combo total; 5,843 is the published one
    expect(nines).toEqual({
      Gold: [3411, 3413], Nicklaus: [3217, 3296], Blue: [3029, 3109], 'Blue/White': [2961, 2882], White: [2805, 2819], Red: [2252, 2473]
    })
  })

  it('plays the combo from the Blue or White tee on every hole', () => {
    for (const { yards } of BEARS_BEST_HOLES) expect([yards.Blue, yards.White]).toContain(yards['Blue/White'])
  })

  it('is par 36 each way with every stroke index once', () => {
    expect([BEARS_BEST_HOLES.slice(0, 9), BEARS_BEST_HOLES.slice(9)].map((nine) => total(nine, (hole) => hole.par))).toEqual([36, 36])
    expect(BEARS_BEST_HOLES.map((hole) => hole.strokeIndex).sort((a, b) => a - b)).toEqual(Array.from({ length: 18 }, (_, i) => i + 1))
  })

  it('has a par 3 for each greenie bet', () => {
    expect(greenieCategoryByHole(BEARS_BEST_HOLES)).toEqual({ 3: 'greenie_1', 6: 'greenie_2', 11: 'greenie_3', 16: 'greenie_4' })
  })

  it("gives strokes from the men's ratings, and none from Red", () => {
    expect(BEARS_BEST_TEE_OPTIONS.map((tee) => courseHandicap('16.1', tee, BEARS_BEST_COURSE_NAME))).toEqual([22, 20, 18, 16, 14, null])
  })
})

describe('courses', () => {
  it('knows a course however its name is typed', () => {
    for (const name of ["Bear's Best Atlanta", 'bears best', 'Bear’s Best ']) expect(courseCard(name)?.name).toBe(BEARS_BEST_COURSE_NAME)
    for (const name of ["Bear's Best Las Vegas", '', null]) expect(courseCard(name)).toBeNull()
  })

  it('offers the built-in courses once each', () => {
    expect(courseChoices([])).toEqual([...COURSE_NAMES].sort())
    expect(courseChoices(['Bears Best', 'Pine Hills', HERITAGE_COURSE_NAME])).toEqual(['Bears Best', CHATEAU_COURSE_NAME, WOODLANDS_COURSE_NAME, HERITAGE_COURSE_NAME, 'Pine Hills'])
  })

  it('matches a tee by name, then by length', () => {
    const toBears = (tee) => matchingTee(tee, HERITAGE_COURSE_NAME, BEARS_BEST_COURSE_NAME)
    expect(['Black', 'Blue', 'Member', 'White', 'Red'].map(toBears)).toEqual(['Gold', 'Blue', 'Blue', 'White', 'Red'])
    expect(matchingTee('Mixed', 'Pine Hills', BEARS_BEST_COURSE_NAME)).toBe('White')
    expect(teeOptionsForCourse('Pine Hills')).toContain('Gold')
  })
})
