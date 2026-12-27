import { bearing, centroid, distanceYards, localPointInRing, metersToYards, pointInPolygon, toLocal, yardsToMeters } from './geo'
import { featureName } from './courseMap'

const FAR_FROM_HOLE_YARDS = 700
const AIM_MIN_YARDS = 40
const HAZARD_BAND_YARDS = 25
const PAST_TARGET_YARDS = 30
const MAX_HAZARDS = 3

const edges = (ring) => ring.map((point, i) => [point, ring[(i + 1) % ring.length]])

// Turns { x, y } so that "along" runs from the player to the target and "across" is to its right
function facing(target) {
  const length = Math.hypot(target.x, target.y)
  const ux = target.x / length
  const uy = target.y / length
  return ({ x, y }) => ({ along: x * ux + y * uy, across: x * uy - y * ux })
}

// Distances along a line from the player through the middle of the green. They change as the
// player moves around it, the way they would with a rangefinder.
function outlineDistances(player, points, center) {
  const middle = toLocal(player, center)
  const turn = facing(middle)
  const crossings = []
  for (const [a, b] of edges(points.map((point) => turn(toLocal(player, point))))) {
    if ((a.across > 0) === (b.across > 0)) continue
    const along = a.along + ((b.along - a.along) * a.across) / (a.across - b.across)
    if (along > 0) crossings.push(along)
  }
  const distance = Math.hypot(middle.x, middle.y)
  return {
    front: metersToYards(crossings.length ? Math.min(...crossings) : distance),
    middle: metersToYards(distance),
    back: metersToYards(crossings.length ? Math.max(...crossings) : distance)
  }
}

// { front, middle, back } in yards, with null for what is not mapped, or null for no green at all
export function greenDistances(player, features) {
  const outline = features.find((feature) => feature.kind === 'green')
  if (outline) {
    const center = centroid(outline.points)
    if (pointInPolygon(player, outline.points)) return { onGreen: true, center, front: null, middle: null, back: null }
    return { onGreen: false, center, ...outlineDistances(player, outline.points, center) }
  }
  const spot = (kind) => features.find((feature) => feature.kind === kind)?.points[0] || null
  const front = spot('green_front')
  const middle = spot('green_middle')
  const back = spot('green_back')
  const center = middle || (front && back ? centroid([front, back]) : front || back)
  if (!center) return null
  const yards = (point) => (point ? distanceYards(player, point) : null)
  return { onGreen: false, center, front: yards(front), middle: yards(middle), back: yards(back) }
}

// Where to play next: the green, or the nearest aim point that is still well short of it
export function chooseTarget(player, features, greenCenter) {
  const toGreen = distanceYards(player, greenCenter)
  const aims = features
    .filter((feature) => feature.kind === 'aim_point')
    .map((feature) => ({ feature, point: feature.points[0], yards: distanceYards(player, feature.points[0]) }))
    .filter((aim) => aim.yards > AIM_MIN_YARDS && toGreen - distanceYards(aim.point, greenCenter) >= AIM_MIN_YARDS)
    .sort((a, b) => a.yards - b.yards)
  if (aims.length) return { kind: 'aim', name: featureName(aims[0].feature), point: aims[0].point, yards: aims[0].yards }
  return { kind: 'green', name: 'Green', point: greenCenter, yards: toGreen }
}

// The part of a shape where value(point) is zero or more
function clip(points, value) {
  return edges(points).flatMap(([a, b]) => {
    const from = value(a)
    const to = value(b)
    const kept = from >= 0 ? [a] : []
    if ((from >= 0) !== (to >= 0)) {
      const t = from / (from - to)
      kept.push({ along: a.along + (b.along - a.along) * t, across: a.across + (b.across - a.across) * t })
    }
    return kept
  })
}

const segments = (points) => points.slice(1).map((point, i) => [points[i], point])

// Hazards near the line to the target, nearest first. reach and clear are yards along that line.
export function hazardsAhead(player, target, features) {
  const local = toLocal(player, target.point)
  const turn = facing(local)
  const band = yardsToMeters(HAZARD_BAND_YARDS)
  const limit = Math.hypot(local.x, local.y) + yardsToMeters(PAST_TARGET_YARDS)
  const found = []
  for (const feature of features) {
    if (!['bunker', 'water', 'out_of_bounds'].includes(feature.kind)) continue
    const here = feature.points.map((point) => toLocal(player, point))
    if (feature.shape === 'Polygon' && localPointInRing({ x: 0, y: 0 }, here)) continue
    const turned = here.map(turn)
    const pieces = feature.shape === 'LineString' ? segments(turned) : [turned]
    const slice = pieces.flatMap((piece) => [
      (point) => point.along,
      (point) => limit - point.along,
      (point) => band - point.across,
      (point) => band + point.across
    ].reduce(clip, piece))
    if (!slice.length) continue
    const along = slice.map((point) => point.along)
    const across = slice.map((point) => point.across)
    const clear = metersToYards(Math.max(...along))
    if (clear < 1) continue
    const right = Math.max(...across) > 0.01
    const left = Math.min(...across) < -0.01
    found.push({
      id: feature.id,
      kind: feature.kind,
      name: featureName(feature),
      side: left && !right ? 'left' : right && !left ? 'right' : 'across',
      reach: metersToYards(Math.min(...along)),
      clear: feature.shape === 'Polygon' ? clear : null
    })
  }
  return found.sort((a, b) => a.reach - b.reach).slice(0, MAX_HAZARDS)
}

// Everything the scoring screen shows for a hole, or null when its green is not mapped
export function readHole(player, features) {
  const green = greenDistances(player, features)
  if (!green) return null
  if (distanceYards(player, green.center) > FAR_FROM_HOLE_YARDS) return { offHole: true }
  if (green.onGreen) return { onGreen: true }
  const target = chooseTarget(player, features, green.center)
  return {
    front: green.front,
    middle: green.middle,
    back: green.back,
    target: { ...target, bearing: bearing(player, target.point) },
    hazards: hazardsAhead(player, target, features)
  }
}

// Weak GPS is off by more than ten yards, so a number down to the yard would mislead
export const showYards = (yards, weak) => (weak ? Math.round(yards / 10) * 10 : Math.round(yards))

export function hazardText({ kind, name, side, reach, clear }, weak = false) {
  const about = weak ? 'about ' : ''
  if (kind === 'out_of_bounds') return side === 'across' ? `${name} ahead` : `${name} ${side}`
  if (clear == null) return side === 'across' ? `${name} on your line: ${about}${showYards(reach, weak)}` : `${name} ${side}: ${about}${showYards(reach, weak)}`
  const start = reach < 1 ? 'starts beside you' : `${about}${showYards(reach, weak)} to reach`
  return `${name} ${side}: ${start}, ${about}${showYards(clear, weak)} to clear`
}
