import { toLocal } from '../geo'
import { featureName } from '../courseMap'

const FILL = { fairway: '#bbf7d0', green: '#22c55e', bunker: '#fcd34d', water: '#60a5fa' }
const DRAW_ORDER = ['fairway', 'water', 'bunker', 'green', 'out_of_bounds']
const LETTERS = { green_front: 'F', green_middle: 'M', green_back: 'B', tee: 'T', aim_point: 'A', bunker: 'S', water: 'W' }
const SIZE = 100

// A plain drawing of what is saved on a hole, with north at the top
export default function HoleSketch({ features, hole }) {
  const shapes = features.filter((feature) => feature.hole === hole)
  if (!shapes.length) return null
  const origin = shapes[0].points[0]
  const local = shapes.map((feature) => ({ feature, points: feature.points.map((point) => toLocal(origin, point)) }))
  const all = local.flatMap((entry) => entry.points)
  const left = Math.min(...all.map((point) => point.x))
  const right = Math.max(...all.map((point) => point.x))
  const bottom = Math.min(...all.map((point) => point.y))
  const top = Math.max(...all.map((point) => point.y))
  const scale = SIZE / Math.max(right - left, top - bottom, 20)
  const width = (right - left) * scale
  const height = (top - bottom) * scale
  const at = (point) => [(point.x - left) * scale, (top - point.y) * scale]
  const path = (points) => points.map((point) => at(point).map((value) => value.toFixed(1)).join(',')).join(' ')

  const areas = local.filter(({ feature }) => feature.shape !== 'Point')
    .sort((a, b) => DRAW_ORDER.indexOf(a.feature.kind) - DRAW_ORDER.indexOf(b.feature.kind))
  const spots = local.filter(({ feature }) => feature.shape === 'Point')

  return (
    <figure>
      <svg
        viewBox={`-8 -8 ${width + 16} ${height + 16}`}
        className="mx-auto block max-h-72 w-full rounded-lg bg-gray-50"
        role="img"
        aria-label={`Drawing of hole ${hole}: ${shapes.map(featureName).join(', ')}`}
      >
        {areas.map(({ feature, points }) => (feature.shape === 'Polygon' ? (
          <polygon key={feature.id} points={path(points)} fill={FILL[feature.kind]} stroke="#374151" strokeWidth="0.4" />
        ) : (
          <polyline key={feature.id} points={path(points)} fill="none" stroke="#b91c1c" strokeWidth="1" strokeDasharray="2 1.5" />
        )))}
        {spots.map(({ feature, points }) => {
          const [x, y] = at(points[0])
          return (
            <g key={feature.id}>
              <circle cx={x} cy={y} r="3" fill={FILL[feature.kind] || '#064e3b'} stroke="white" strokeWidth="0.5" />
              <text x={x} y={y + 1.3} textAnchor="middle" fontSize="3.8" fontWeight="700" fill={FILL[feature.kind] ? '#111827' : 'white'}>
                {LETTERS[feature.kind]}
              </text>
            </g>
          )
        })}
      </svg>
      <figcaption className="mt-1 text-sm text-gray-600">North is up. Letters: T tee, F front, M middle, B back, A aim point, S sand, W water.</figcaption>
    </figure>
  )
}
