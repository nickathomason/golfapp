import Icon from './Icon'
import { SHOT_COUNTS } from '../roundDefaults'

function stepCount(current, delta) {
  const next = (current || 0) + delta
  if (next <= 0) return null
  return Math.min(10, next)
}

// Two bunker counters and three penalty counters, in the same five columns as the tee shot pad
export default function ShotCountRow({ playerName, row, onChange, tone = 'light' }) {
  const hud = tone === 'hud'
  const muted = hud ? 'text-white/80' : 'text-slate-600'
  const heading = `border-b pb-1 text-sm font-medium ${hud ? 'border-white/20' : 'border-gray-300'}`
  const idle = hud ? 'border-white/20 bg-white/10 text-white' : 'border-gray-300 bg-white text-slate-700'
  const counted = hud ? 'border-lime-400 bg-lime-400 text-emerald-950' : 'border-emerald-800 bg-emerald-800 text-white'

  return (
    <div className="grid grid-cols-5 gap-x-1.5 gap-y-2">
      <h3 className={`col-span-2 ${heading}`}>Bunkers</h3>
      <h3 className={`col-span-3 ${heading}`}>Penalties</h3>
      {SHOT_COUNTS.map((item) => {
        const count = row[item.key] || 0
        return (
          <div key={item.key} className="min-w-0 text-center">
            <button
              type="button"
              aria-label={`${playerName} add ${item.label}`}
              onClick={() => onChange({ [item.key]: stepCount(row[item.key], 1) })}
              className={`relative flex h-14 w-full items-center justify-center rounded-xl border ${count ? counted : idle}`}
            >
              <Icon name={item.key} className="h-7 w-7" strokeWidth={1.75} />
              {count > 0 && (
                <span className={`absolute -right-1 -top-1.5 grid h-5 min-w-[20px] place-items-center rounded-full border px-1 text-xs font-bold tabular-nums ${
                  hud ? 'border-lime-400 bg-emerald-950 text-white' : 'border-emerald-800 bg-white text-emerald-900'
                }`}
                >
                  {count}
                </span>
              )}
            </button>
            <p className={`mt-1 min-h-[30px] text-xs font-medium leading-tight ${muted}`}>{item.short}</p>
            {count > 0 && (
              <button
                type="button"
                className={`min-h-[44px] w-full text-sm ${hud ? 'text-lime-200' : 'text-blue-700'}`}
                aria-label={`${playerName} remove one ${item.label}`}
                onClick={() => onChange({ [item.key]: stepCount(row[item.key], -1) })}
              >
                Undo
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}
