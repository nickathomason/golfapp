import { describe, expect, it } from 'vitest'
import {
  areaSquareMeters,
  bearing,
  centroid,
  distanceMeters,
  distanceYards,
  fromLocal,
  pointInPolygon,
  ringCrossesItself,
  simplifyLine,
  simplifyRing,
  toLocal
} from './geo'

const origin = { lat: 34, lng: -84 }
const at = (x, y) => fromLocal(origin, { x, y })
const square = [at(0, 0), at(20, 0), at(20, 20), at(0, 20)]

describe('distance and bearing', () => {
  it.each([
    [{ lat: 34.001, lng: -84 }, 121.6, 0],
    [{ lat: 34, lng: -83.999 }, 100.8, 90],
    [{ lat: 34.001, lng: -83.999 }, 158, 39.7]
  ])('matches the plan for %o', (to, yards, degrees) => {
    expect(distanceYards(origin, to)).toBeCloseTo(yards, 1)
    expect(bearing(origin, to)).toBeCloseTo(degrees, 1)
  })

  it('gives bearings from 0 up to 360', () => {
    expect(bearing(origin, at(-50, 0))).toBeCloseTo(270, 1)
  })

  it('converts to local meters and back', () => {
    const point = { lat: 34.003, lng: -83.996 }
    const back = fromLocal(origin, toLocal(origin, point))
    expect(distanceMeters(back, point)).toBeLessThan(0.001)
  })
})

describe('shapes', () => {
  it('finds the area and center, whichever way the corners run', () => {
    expect(areaSquareMeters(square)).toBeCloseTo(400, 0)
    for (const ring of [square, [...square].reverse()]) {
      expect(distanceMeters(centroid(ring), at(10, 10))).toBeLessThan(0.01)
    }
  })

  it('knows what is inside, including the notch of an L shape', () => {
    const ell = [at(0, 0), at(20, 0), at(20, 10), at(10, 10), at(10, 20), at(0, 20)]
    expect(pointInPolygon(at(5, 15), ell)).toBe(true)
    expect(pointInPolygon(at(15, 15), ell)).toBe(false)
    expect(pointInPolygon(at(-1, 5), ell)).toBe(false)
  })

  it('drops points on a straight line and keeps corners', () => {
    const line = [at(0, 0), at(5, 0.2), at(10, 0), at(10, 10)]
    expect(simplifyLine(line, 0.5)).toEqual([line[0], line[2], line[3]])
    expect(simplifyLine(line, 0.1)).toEqual(line)
  })

  it('keeps the four corners of a walked square', () => {
    const walked = []
    for (let i = 0; i < 20; i += 1) walked.push(at(i, 0))
    for (let i = 0; i < 20; i += 1) walked.push(at(20, i))
    for (let i = 20; i > 0; i -= 1) walked.push(at(i, 20))
    for (let i = 20; i > 0; i -= 1) walked.push(at(0, i))
    const ring = simplifyRing(walked, 0.5)
    expect(ring).toHaveLength(4)
    expect(areaSquareMeters(ring)).toBeCloseTo(400, 0)
  })

  it('spots edges that cross', () => {
    expect(ringCrossesItself(square)).toBe(false)
    expect(ringCrossesItself([square[0], square[2], square[1], square[3]])).toBe(true)
  })
})
