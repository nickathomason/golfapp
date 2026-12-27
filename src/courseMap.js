// What is mapped on each hole. Rows are as the database keeps them, with GeoJSON geometry.
// Everything else uses features, whose points are { lat, lng }.

export const KIND_LABELS = {
  tee: 'Tee',
  green_front: 'Front',
  green_middle: 'Middle',
  green_back: 'Back',
  aim_point: 'Aim point',
  green: 'Green',
  fairway: 'Fairway',
  bunker: 'Bunker',
  water: 'Water',
  out_of_bounds: 'Out of bounds'
}

export const POINT_KINDS = ['tee', 'green_front', 'green_middle', 'green_back', 'bunker', 'water', 'aim_point']
export const TRACE_KINDS = ['green', 'bunker', 'water', 'fairway', 'out_of_bounds']

// A hole has one of each of these, so saving another replaces it. Tees are one per color.
const ONE_PER_HOLE = ['green_front', 'green_middle', 'green_back', 'green']

export const closesIntoShape = (kind) => kind !== 'out_of_bounds'

const toPosition = ({ lat, lng }) => [lng, lat]
const toPoint = ([lng, lat]) => ({ lat, lng })

export function toGeometry(shape, points) {
  if (shape === 'Point') return { type: 'Point', coordinates: toPosition(points[0]) }
  if (shape === 'LineString') return { type: 'LineString', coordinates: points.map(toPosition) }
  return { type: 'Polygon', coordinates: [[...points, points[0]].map(toPosition)] }
}

export function featureFromRow(row) {
  const { type, coordinates } = row.geometry
  const points = type === 'Point' ? [toPoint(coordinates)]
    : type === 'LineString' ? coordinates.map(toPoint)
      : coordinates[0].slice(0, -1).map(toPoint)
  return {
    id: row.id,
    hole: row.hole_number,
    kind: row.kind,
    label: row.label || '',
    shape: type,
    points,
    accuracy: row.accuracy_m == null ? null : Number(row.accuracy_m)
  }
}

export function featureName(feature) {
  const kind = KIND_LABELS[feature.kind]
  if (!feature.label) return kind
  return feature.kind === 'tee' ? `${feature.label} tee` : feature.label
}

// The saved item that a new one would take the place of, if any
export function replacedFeature(features, hole, kind, label) {
  return features.find((feature) => feature.hole === hole && feature.kind === kind
    && (ONE_PER_HOLE.includes(kind) || (kind === 'tee' && feature.label === label))) || null
}

export function holeChecklist(features, hole) {
  const kinds = new Set(features.filter((feature) => feature.hole === hole).map((feature) => feature.kind))
  const missing = []
  if (!kinds.has('tee')) missing.push('a tee')
  if (!kinds.has('green') && !kinds.has('green_middle')) missing.push('a green outline or Middle point')
  return { mapped: missing.length === 0, missing }
}
