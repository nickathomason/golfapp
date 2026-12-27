// Distances and shapes on the ground. Points are { lat, lng } in degrees. "Local" points are
// { x, y } in meters east and north of an origin, which is accurate over a golf hole.

const EARTH_RADIUS_M = 6371008.8
const METERS_PER_YARD = 0.9144

const radians = (degrees) => (degrees * Math.PI) / 180
const degrees = (value) => (value * 180) / Math.PI

export const metersToYards = (meters) => meters / METERS_PER_YARD
export const yardsToMeters = (yards) => yards * METERS_PER_YARD

export function distanceMeters(from, to) {
  const lat = radians(to.lat - from.lat)
  const lng = radians(to.lng - from.lng)
  const h = Math.sin(lat / 2) ** 2
    + Math.cos(radians(from.lat)) * Math.cos(radians(to.lat)) * Math.sin(lng / 2) ** 2
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h))
}

export const distanceYards = (from, to) => metersToYards(distanceMeters(from, to))

// Compass direction from one point to another: 0 is north, 90 is east.
export function bearing(from, to) {
  const lng = radians(to.lng - from.lng)
  const y = Math.sin(lng) * Math.cos(radians(to.lat))
  const x = Math.cos(radians(from.lat)) * Math.sin(radians(to.lat))
    - Math.sin(radians(from.lat)) * Math.cos(radians(to.lat)) * Math.cos(lng)
  return (degrees(Math.atan2(y, x)) + 360) % 360
}

export function toLocal(origin, point) {
  return {
    x: EARTH_RADIUS_M * radians(point.lng - origin.lng) * Math.cos(radians(origin.lat)),
    y: EARTH_RADIUS_M * radians(point.lat - origin.lat)
  }
}

export function fromLocal(origin, { x, y }) {
  return {
    lat: origin.lat + degrees(y / EARTH_RADIUS_M),
    lng: origin.lng + degrees(x / (EARTH_RADIUS_M * Math.cos(radians(origin.lat))))
  }
}

const edges = (ring) => ring.map((point, i) => [point, ring[(i + 1) % ring.length]])
const signedArea = (ring) => edges(ring).reduce((sum, [a, b]) => sum + a.x * b.y - b.x * a.y, 0) / 2

// A ring is a list of corners without the first repeated at the end.
export function areaSquareMeters(ring) {
  return ring.length < 3 ? 0 : Math.abs(signedArea(ring.map((point) => toLocal(ring[0], point))))
}

export function centroid(ring) {
  const local = ring.map((point) => toLocal(ring[0], point))
  const area = signedArea(local)
  if (Math.abs(area) < 1e-9) {
    const mean = (key) => local.reduce((sum, point) => sum + point[key], 0) / local.length
    return fromLocal(ring[0], { x: mean('x'), y: mean('y') })
  }
  let x = 0
  let y = 0
  for (const [a, b] of edges(local)) {
    const cross = a.x * b.y - b.x * a.y
    x += (a.x + b.x) * cross
    y += (a.y + b.y) * cross
  }
  return fromLocal(ring[0], { x: x / (6 * area), y: y / (6 * area) })
}

export function localPointInRing(point, ring) {
  let inside = false
  for (const [a, b] of edges(ring)) {
    if ((a.y > point.y) !== (b.y > point.y)
      && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) inside = !inside
  }
  return inside
}

export function pointInPolygon(point, ring) {
  return localPointInRing({ x: 0, y: 0 }, ring.map((corner) => toLocal(point, corner)))
}

function distanceToSegment(point, a, b) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const length = dx * dx + dy * dy
  const t = length === 0 ? 0 : Math.min(1, Math.max(0, ((point.x - a.x) * dx + (point.y - a.y) * dy) / length))
  return Math.hypot(point.x - a.x - t * dx, point.y - a.y - t * dy)
}

// Keeps the points that a straight line between their neighbors would miss by more than the tolerance.
export function simplifyLine(points, toleranceMeters) {
  if (points.length < 3) return points.slice()
  const local = points.map((point) => toLocal(points[0], point))
  const keep = new Set([0, points.length - 1])
  const spans = [[0, points.length - 1]]
  while (spans.length) {
    const [start, end] = spans.pop()
    let farthest = 0
    let index = -1
    for (let i = start + 1; i < end; i += 1) {
      const distance = distanceToSegment(local[i], local[start], local[end])
      if (distance > farthest) {
        farthest = distance
        index = i
      }
    }
    if (farthest > toleranceMeters) {
      keep.add(index)
      spans.push([start, index], [index, end])
    }
  }
  return points.filter((_, i) => keep.has(i))
}

export function simplifyRing(ring, toleranceMeters) {
  if (ring.length < 4) return ring.slice()
  // Split at the corner farthest from the start, so neither half begins and ends in one place
  const far = ring.reduce((best, point, i) => (
    distanceMeters(ring[0], point) > distanceMeters(ring[0], ring[best]) ? i : best
  ), 0)
  const out = simplifyLine(ring.slice(0, far + 1), toleranceMeters)
  const back = simplifyLine([...ring.slice(far), ring[0]], toleranceMeters)
  return [...out, ...back.slice(1, -1)]
}

function segmentsCross(a, b, c, d) {
  const side = (p, q, r) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x))
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0
}

export function ringCrossesItself(ring) {
  const list = edges(ring.map((point) => toLocal(ring[0], point)))
  return list.some(([a, b], i) => list.slice(i + 2).some(([c, d]) => segmentsCross(a, b, c, d)))
}
