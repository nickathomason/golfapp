import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { featureFromRow, featureName, holeChecklist, replacedFeature, toGeometry } from './courseMap'
import { areaSquareMeters, distanceMeters, fromLocal } from './geo'
import { createOfflineQueue, withUnsent } from './offlineQueue'
import { averageReadings, usableReadings } from './pointCapture'
import { addTracePoint, clearUnfinishedTrace, finishTrace, readUnfinishedTrace, saveUnfinishedTrace } from './trace'

const origin = { lat: 34, lng: -84 }
const at = (x, y) => fromLocal(origin, { x, y })
const reading = (x, y, accuracy, at_ = 0, receivedAt = at_) => ({ ...at(x, y), accuracy, at: at_, receivedAt })

function memoryStorage() {
  const items = new Map()
  return {
    full: false,
    getItem: (key) => items.get(key) ?? null,
    setItem(key, value) {
      if (this.full) throw new Error('QuotaExceededError')
      items.set(key, value)
    },
    removeItem: (key) => items.delete(key)
  }
}

describe('saving a point', () => {
  it('drops readings from before the tap, stale ones, and rough ones', () => {
    const good = reading(0, 0, 20, 8000, 10000)
    const readings = [reading(0, 0, 5, 900), reading(0, 0, 5, 7999, 10000), reading(0, 0, 20.1, 2000), good]
    expect(usableReadings(readings, 1000)).toEqual([good])
  })

  it('needs three readings', () => {
    expect(averageReadings([reading(0, 0, 5), reading(0, 0, 5)]).problem).toMatch(/try again/i)
  })

  it('weights by accuracy squared and keeps the median accuracy', () => {
    // Weights 1/25, 1/25 and 1/100, so the point 9 m away counts for one ninth
    const result = averageReadings([reading(0, 0, 5), reading(0, 0, 5), reading(9, 0, 10)])
    expect(distanceMeters(result.point, at(1, 0))).toBeLessThan(0.01)
    expect(result.accuracy).toBe(5)
  })

  it('notices that the player moved', () => {
    const close = [reading(0, 0, 5), reading(0, 0, 5), reading(0, 0, 5)]
    expect(averageReadings([...close, reading(13, 0, 5)]).problem).toBeUndefined()
    expect(averageReadings([...close, reading(14, 0, 5)]).problem).toBe('You moved. Try again.')
  })
})

describe('tracing', () => {
  const walk = (corners, step = 1) => {
    let points = []
    for (let i = 1; i < corners.length; i += 1) {
      const [ax, ay] = corners[i - 1]
      const [bx, by] = corners[i]
      const count = Math.round(Math.hypot(bx - ax, by - ay) / step)
      for (let n = 0; n < count; n += 1) {
        points = addTracePoint(points, reading(ax + ((bx - ax) * n) / count, ay + ((by - ay) * n) / count, 4))
      }
    }
    return points
  }

  it('adds a point after a meter, when accuracy allows', () => {
    const start = addTracePoint([], reading(0, 0, 4))
    expect(start).toHaveLength(1)
    expect(addTracePoint(start, reading(0.9, 0, 4))).toBe(start)
    expect(addTracePoint(start, reading(5, 0, 10.1))).toBe(start)
    expect(addTracePoint(start, reading(1.1, 0, 10))).toHaveLength(2)
  })

  it('closes and simplifies a walked outline', () => {
    const result = finishTrace(walk([[0, 0], [20, 0], [20, 20], [0, 20], [0, 0]], 1.05), true)
    expect(result.points.length).toBeLessThan(9)
    expect(areaSquareMeters(result.points)).toBeCloseTo(400, -1)
    expect(result.accuracy).toBe(4)
  })

  it('cuts off the overlap when the walk goes past where it began', () => {
    const result = finishTrace(walk([[0, 0], [20, 0], [20, 20], [0, 20], [0.5, -3]], 1.05), true)
    expect(result.problem).toBeUndefined()
    expect(areaSquareMeters(result.points)).toBeGreaterThan(360)
  })

  it('rejects too few points, a tiny area, and crossed edges', () => {
    expect(finishTrace(walk([[0, 0], [5.2, 0]]), true).problem).toMatch(/too few points/)
    expect(finishTrace(walk([[0, 0], [20, 0]], 1.05), true).problem).toMatch(/too small/)
    expect(finishTrace(walk([[0, 0], [30, 30], [30, 0], [0, 30], [0, 0]], 1.05), true).problem).toMatch(/crosses itself/)
  })

  it('leaves an out of bounds line open', () => {
    const line = finishTrace(walk([[0, 0], [30, 0], [30, 10]], 1.05), false)
    expect(line.points.length).toBeLessThan(5)
    expect(finishTrace([], false).problem).toMatch(/too short/)
  })

  it('keeps an unfinished trace for the same course', () => {
    const storage = memoryStorage()
    const trace = { courseId: 'c1', id: 'x', hole: 4, kind: 'green', points: [{ lat: 1, lng: 2, accuracy: 3 }] }
    expect(saveUnfinishedTrace(storage, trace)).toBe(true)
    expect(readUnfinishedTrace(storage, 'c1')).toEqual(trace)
    expect(readUnfinishedTrace(storage, 'c2')).toBe(null)
    clearUnfinishedTrace(storage)
    expect(readUnfinishedTrace(storage, 'c1')).toBe(null)
    storage.full = true
    expect(saveUnfinishedTrace(storage, trace)).toBe(false)
  })
})

describe('course map', () => {
  const ring = [at(0, 0), at(10, 0), at(10, 10)]
  const row = (over) => ({ id: 'a', hole_number: 3, kind: 'green', label: null, accuracy_m: '4.50', geometry: toGeometry('Polygon', ring), ...over })

  it('stores longitude first with a closed ring, and reads it back', () => {
    const { coordinates } = toGeometry('Polygon', ring)
    expect(coordinates[0]).toHaveLength(4)
    expect(coordinates[0][0]).toEqual([ring[0].lng, ring[0].lat])
    expect(coordinates[0][3]).toEqual(coordinates[0][0])
    expect(featureFromRow(row())).toEqual({ id: 'a', hole: 3, kind: 'green', label: '', shape: 'Polygon', points: ring, accuracy: 4.5 })
    expect(featureFromRow(row({ geometry: toGeometry('Point', ring) })).points).toEqual([ring[0]])
    expect(featureFromRow(row({ geometry: toGeometry('LineString', ring) })).points).toEqual(ring)
  })

  it('replaces greens per hole and tees per color, and adds hazards', () => {
    const features = [
      { id: 1, hole: 3, kind: 'tee', label: 'Blue' },
      { id: 2, hole: 3, kind: 'green_middle', label: '' },
      { id: 3, hole: 3, kind: 'bunker', label: '' }
    ]
    expect(replacedFeature(features, 3, 'tee', 'Blue').id).toBe(1)
    expect(replacedFeature(features, 3, 'tee', 'White')).toBe(null)
    expect(replacedFeature(features, 3, 'green_middle', '').id).toBe(2)
    expect(replacedFeature(features, 4, 'green_middle', '')).toBe(null)
    expect(replacedFeature(features, 3, 'bunker', '')).toBe(null)
    expect(features.map(featureName)).toEqual(['Blue tee', 'Middle', 'Bunker'])
  })

  it('counts a hole as mapped with a tee and a green', () => {
    const tee = { hole: 1, kind: 'tee' }
    expect(holeChecklist([tee], 1)).toEqual({ mapped: false, missing: ['a green outline or Middle point'] })
    expect(holeChecklist([tee, { hole: 1, kind: 'green_front' }], 1).mapped).toBe(false)
    expect(holeChecklist([tee, { hole: 1, kind: 'green' }], 1).mapped).toBe(true)
    expect(holeChecklist([tee, { hole: 1, kind: 'green_middle' }], 1).mapped).toBe(true)
    expect(holeChecklist([tee, { hole: 2, kind: 'green' }], 1).mapped).toBe(false)
  })
})

describe('offline queue', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())
  const make = (storage, write, onSent) => createOfflineQueue({ storage, storageKey: 'q', write, onSent })

  it('keeps a row until it is sent, trying again by itself', async () => {
    const storage = memoryStorage()
    const answers = ['Failed to fetch', null]
    const write = vi.fn(async () => answers.shift())
    const onSent = vi.fn()
    const queue = make(storage, write, onSent)
    queue.start()
    queue.put('a', { id: 'a', n: 1 })
    await vi.advanceTimersByTimeAsync(10)
    expect(queue.getSnapshot()).toMatchObject({ waiting: 1, refused: null, rows: { a: { n: 1 } } })
    expect(JSON.parse(storage.getItem('q'))).toEqual({ a: { id: 'a', n: 1 } })
    await vi.advanceTimersByTimeAsync(15000)
    expect(write).toHaveBeenCalledTimes(2)
    expect(onSent).toHaveBeenCalledTimes(1)
    expect(queue.getSnapshot().waiting).toBe(0)
    expect(storage.getItem('q')).toBe(null)
    await vi.advanceTimersByTimeAsync(60000)
    expect(write).toHaveBeenCalledTimes(2)
    queue.stop()
  })

  it('sends what an earlier visit left behind, deletes included', async () => {
    const storage = memoryStorage()
    storage.setItem('q', JSON.stringify({ a: { id: 'a' }, b: null }))
    const write = vi.fn(async () => null)
    const queue = make(storage, write)
    expect(queue.getSnapshot().waiting).toBe(2)
    queue.start()
    await vi.advanceTimersByTimeAsync(10)
    expect(write.mock.calls).toEqual([['a', { id: 'a' }], ['b', null]])
    expect(queue.getSnapshot().waiting).toBe(0)
    queue.stop()
  })

  it('says when a row was refused and when the phone is full', async () => {
    const storage = memoryStorage()
    storage.full = true
    const queue = make(storage, async () => 'permission denied')
    expect(queue.put('a', { id: 'a' })).toBe(false)
    await vi.advanceTimersByTimeAsync(10)
    expect(queue.getSnapshot()).toMatchObject({ kept: false, refused: 'permission denied', waiting: 1 })
    queue.stop()
  })

  it('lays unsent rows over loaded ones', () => {
    const loaded = [{ id: 'a', n: 1 }, { id: 'b', n: 1 }, { id: 'c', n: 1 }]
    expect(withUnsent(loaded, { a: { id: 'a', n: 2 }, b: null, d: { id: 'd', n: 1 } }))
      .toEqual([{ id: 'c', n: 1 }, { id: 'a', n: 2 }, { id: 'd', n: 1 }])
  })
})
