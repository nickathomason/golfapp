import { describe, expect, it } from 'vitest'
import { heritageNineLabel, holeImageUrl, nearbyHoleNumbers } from './holeImages'

describe('holeImageUrl', () => {
  it('maps Heritage Golf Links holes 1 through 18 to the flyover photos', () => {
    expect(holeImageUrl('Heritage Golf Links', 1)).toBe('/courses/heritage/hole-01.jpg')
    expect(holeImageUrl('  heritage golf links  ', 4)).toBe('/courses/heritage/hole-04.jpg')
    expect(holeImageUrl('Heritage Golf Links', 18)).toBe('/courses/heritage/hole-18.jpg')
  })

  it('returns nothing for other courses or holes outside 1 to 18', () => {
    expect(holeImageUrl('Local Municipal', 4)).toBeNull()
    expect(holeImageUrl('Heritage Golf Links', 0)).toBeNull()
    expect(holeImageUrl('Heritage Golf Links', 19)).toBeNull()
    expect(holeImageUrl('Heritage Golf Links', null)).toBeNull()
  })
})

describe('heritageNineLabel', () => {
  it('names the Legacy nine and the Heritage nine', () => {
    expect(heritageNineLabel(1)).toBe('Legacy Nine')
    expect(heritageNineLabel(9)).toBe('Legacy Nine')
    expect(heritageNineLabel(10)).toBe('Heritage Nine')
    expect(heritageNineLabel(18)).toBe('Heritage Nine')
  })
})

describe('nearbyHoleNumbers', () => {
  it('returns the previous and next holes, staying inside the round', () => {
    expect(nearbyHoleNumbers(1)).toEqual([2])
    expect(nearbyHoleNumbers(4)).toEqual([3, 5])
    expect(nearbyHoleNumbers(18)).toEqual([17])
  })
})
