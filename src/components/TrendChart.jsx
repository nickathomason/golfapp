import { useState } from 'react'
import { formatStat } from '../seasonStats'

const WIDTH = 320
const HEIGHT = 132
const LEFT = 44
const RIGHT = 16
const TOP = 14
const BOTTOM = 24

export function shortDate(isoDate) {
  return new Date(`${isoDate}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

// One stat over a player's latest rounds, oldest on the left. Tap or hover to read a round.
export default function TrendChart({ stat }) {
  const { recent, average, format, label } = stat
  const [picked, setPicked] = useState(null)
  const index = picked ?? recent.length - 1

  const values = recent.map((entry) => entry.value)
  const low = Math.min(...values, average)
  const high = Math.max(...values, average)
  const flat = low === high
  const x = (i) => LEFT + (i * (WIDTH - LEFT - RIGHT)) / (recent.length - 1)
  const y = (value) => (flat ? (TOP + HEIGHT - BOTTOM) / 2 : TOP + ((high - value) * (HEIGHT - TOP - BOTTOM)) / (high - low))
  const show = (value) => formatStat(format, value)

  const pick = (event) => {
    const box = event.currentTarget.getBoundingClientRect()
    const at = ((event.clientX - box.left) / box.width) * WIDTH
    const nearest = Math.round(((at - LEFT) / (WIDTH - LEFT - RIGHT)) * (recent.length - 1))
    setPicked(Math.min(recent.length - 1, Math.max(0, nearest)))
  }

  const first = recent[0]
  const last = recent[recent.length - 1]
  const summary = `Last ${recent.length} rounds with this stat: ${show(first.value)} on ${shortDate(first.playedOn)}, `
    + `${show(last.value)} on ${shortDate(last.playedOn)}. Average of all rounds: ${show(average)}.`

  return (
    <div className="max-w-md space-y-2">
      <p className="text-base">
        <span className="font-semibold">{show(recent[index].value)}</span>{' '}
        <span className="text-sm text-gray-600">on {shortDate(recent[index].playedOn)}</span>
      </p>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`${label}. ${summary}`}
        className="w-full touch-pan-y text-emerald-800"
        onPointerDown={pick}
        onPointerMove={pick}
        onPointerLeave={() => setPicked(null)}
      >
        {!flat && [high, low].map((value) => (
          <g key={value}>
            <line x1={LEFT} x2={WIDTH - RIGHT} y1={y(value)} y2={y(value)} stroke="#e5e7eb" />
            <text x={LEFT - 10} y={y(value) + 4} textAnchor="end" fontSize="11" fill="#4b5563">{show(value)}</text>
          </g>
        ))}
        <line x1={LEFT} x2={WIDTH - RIGHT} y1={y(average)} y2={y(average)} stroke="#6b7280" strokeDasharray="4 4" />
        <polyline
          points={recent.map((entry, i) => `${x(i)},${y(entry.value)}`).join(' ')}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {recent.map((entry, i) => (
          <circle key={entry.roundId} cx={x(i)} cy={y(entry.value)} r={i === index ? 6 : 4} fill="currentColor" stroke="white" strokeWidth="2" />
        ))}
        <text x={x(0)} y={HEIGHT - 6} fontSize="11" fill="#4b5563">{shortDate(first.playedOn)}</text>
        <text x={x(recent.length - 1)} y={HEIGHT - 6} textAnchor="end" fontSize="11" fill="#4b5563">{shortDate(last.playedOn)}</text>
      </svg>
      <p className="text-sm text-gray-600">{summary} The dashed line is that average.</p>
      <details>
        <summary className="min-h-[44px] flex items-center cursor-pointer text-sm text-blue-700">Show each round</summary>
        <ul className="grid grid-cols-2 gap-x-6 text-sm">
          {recent.slice().reverse().map((entry) => (
            <li key={entry.roundId} className="flex justify-between border-t py-1">
              <span className="text-gray-600">{shortDate(entry.playedOn)}</span>
              <span className="font-medium tabular-nums">{show(entry.value)}</span>
            </li>
          ))}
        </ul>
      </details>
    </div>
  )
}
