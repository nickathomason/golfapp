import { distanceMeters, fromLocal, toLocal } from './geo'

export const CAPTURE_SECONDS = 5
const MIN_READINGS = 3
const MAX_READING_AGE_MS = 2000
const MAX_READING_ACCURACY_M = 20
const MOVED_M = 10

export function median(values) {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

// Readings that arrived since the tap, were fresh when they arrived, and are accurate enough.
export function usableReadings(readings, startedAt) {
  return readings.filter((reading) => reading.receivedAt >= startedAt
    && reading.receivedAt - reading.at <= MAX_READING_AGE_MS
    && reading.accuracy <= MAX_READING_ACCURACY_M)
}

// One position from several readings: { point, accuracy }, or { problem } to show the player.
// Averaging removes jitter, not GPS bias, so the accuracy kept is the median the phone reported.
export function averageReadings(readings) {
  if (readings.length < MIN_READINGS) {
    return { problem: 'Not enough good GPS readings. Stand in the open and try again.' }
  }
  const origin = readings[0]
  let x = 0
  let y = 0
  let total = 0
  for (const reading of readings) {
    const weight = 1 / Math.max(reading.accuracy, 1) ** 2
    const local = toLocal(origin, reading)
    x += local.x * weight
    y += local.y * weight
    total += weight
  }
  const point = fromLocal(origin, { x: x / total, y: y / total })
  if (readings.some((reading) => distanceMeters(point, reading) > MOVED_M)) {
    return { problem: 'You moved. Try again.' }
  }
  return { point, accuracy: median(readings.map((reading) => reading.accuracy)) }
}
