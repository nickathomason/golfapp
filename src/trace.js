import { areaSquareMeters, distanceMeters, ringCrossesItself, simplifyLine, simplifyRing } from './geo'
import { GPS_LIMITS } from './gpsPosition'
import { median } from './pointCapture'

const STORAGE_KEY = 'golf.unfinishedTrace'
const MIN_STEP_M = 1
const MIN_POLYGON_POINTS = 6
const MIN_AREA_M2 = 5
const SIMPLIFY_M = 0.5

// Adds a reading to a trace. Gives back the same list when the reading is not worth keeping.
export function addTracePoint(points, reading) {
  if (reading.accuracy > GPS_LIMITS.fair) return points
  const last = points[points.length - 1]
  if (last && distanceMeters(last, reading) < MIN_STEP_M) return points
  return [...points, { lat: reading.lat, lng: reading.lng, accuracy: reading.accuracy }]
}

export function traceLengthMeters(points) {
  return points.slice(1).reduce((sum, point, i) => sum + distanceMeters(points[i], point), 0)
}

// People finish an outline by walking a little past where they began. If the last part of the
// walk crosses the first part, the overlap at each end is cut off.
function trimOverlap(points) {
  const reach = Math.min(30, Math.floor(points.length / 5))
  for (let cut = 1; cut <= reach; cut += 1) {
    for (let start = 0; start <= cut; start += 1) {
      const ring = points.slice(start, points.length - (cut - start))
      if (ring.length >= MIN_POLYGON_POINTS && !ringCrossesItself(simplifyRing(ring, SIMPLIFY_M))) return ring
    }
  }
  return points
}

// The finished shape as { points, accuracy }, or { problem } to show the player.
export function finishTrace(points, closed) {
  const plain = (list) => list.map(({ lat, lng }) => ({ lat, lng }))
  const accuracy = points.length ? median(points.map((point) => point.accuracy)) : null
  if (!closed) {
    if (points.length < 2) return { problem: 'That line is too short. Walk further along it.' }
    return { points: plain(simplifyLine(points, SIMPLIFY_M)), accuracy }
  }
  if (points.length < MIN_POLYGON_POINTS) return { problem: 'That outline has too few points. Keep walking around the edge.' }
  let ring = simplifyRing(points, SIMPLIFY_M)
  if (ringCrossesItself(ring)) ring = simplifyRing(trimOverlap(points), SIMPLIFY_M)
  if (ringCrossesItself(ring)) return { problem: 'The outline crosses itself. Start over and walk around the edge once.' }
  if (areaSquareMeters(ring) < MIN_AREA_M2) return { problem: 'That outline is too small. Keep walking around the edge.' }
  return { points: plain(ring), accuracy }
}

// The trace being walked, kept on the phone in case the app closes. Says whether it was kept.
export function saveUnfinishedTrace(storage, trace) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(trace))
    return true
  } catch {
    return false
  }
}

export function readUnfinishedTrace(storage, courseId) {
  try {
    const trace = JSON.parse(storage.getItem(STORAGE_KEY))
    const usable = trace && trace.courseId === courseId && Array.isArray(trace.points) && trace.points.length > 0
    return usable ? trace : null
  } catch {
    return null
  }
}

export function clearUnfinishedTrace(storage) {
  try {
    storage.removeItem(STORAGE_KEY)
  } catch {
    // Nothing was kept, so there is nothing to clear
  }
}
