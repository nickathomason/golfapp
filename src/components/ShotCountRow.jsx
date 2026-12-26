import { SHOT_COUNTS } from '../roundDefaults'

const ICONS = {
  fairway_bunker: 'M8 22c2-7 6-12 8-16 1 3 2 6 2 8',
  greenside_bunker: 'M10 8c6 0 10 4 10 9 0 6-5 9-10 9',
  hazard_water: 'M16 7a6 6 0 1 1 0 12 6 6 0 0 1 0-12',
  drop_shots: 'M20 8a8 8 0 1 0 2 12',
  out_of_bounds: 'M16 7a9 9 0 1 1 0 18 9 9 0 0 1 0-18'
}

function stepCount(current, delta) {
  const next = (current || 0) + delta
  if (next <= 0) return null
  return Math.min(10, next)
}

export default function ShotCountRow({ playerName, row, onChange, tone = 'light' }) {
  const hud = tone === 'hud'
  const bunkers = SHOT_COUNTS.slice(0, 2)
  const penalties = SHOT_COUNTS.slice(2)

  const group = (title, items) => (
    <div>
      <h3 className={`mb-2 text-center text-sm font-semibold ${hud ? 'text-white/80' : 'text-slate-600'}`}>{title}</h3>
      <div className="flex justify-center gap-2">
        {items.map((item) => {
          const count = row[item.key] || 0
          return (
            <div key={item.key} className="w-[68px] text-center">
              <button
                type="button"
                aria-label={`${playerName} add ${item.label}`}
                onClick={() => onChange({ [item.key]: stepCount(row[item.key], 1) })}
                className={`relative mx-auto flex h-[52px] w-[52px] items-center justify-center rounded-full ${
                  count ? (hud ? 'bg-lime-400 text-emerald-950' : 'bg-slate-800 text-white') : (hud ? 'bg-white/10 text-white' : 'bg-slate-200 text-slate-700')
                }`}
              >
                <svg viewBox="0 0 32 32" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <path d={ICONS[item.key]} />
                </svg>
                {count > 0 && (
                  <span className="absolute -right-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-slate-800 px-1 text-[11px] font-bold text-white">
                    {count}
                  </span>
                )}
              </button>
              <p className={`mt-1 text-[11px] font-semibold leading-tight ${hud ? 'text-white/80' : 'text-slate-600'}`}>{item.label}</p>
              {count > 0 && (
                <button
                  type="button"
                  className={`mt-1 min-h-[32px] text-xs ${hud ? 'text-lime-200' : 'text-blue-700'}`}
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
    </div>
  )

  return (
    <div className="grid grid-cols-2 gap-3">
      {group('Bunkers', bunkers)}
      {group('Penalties', penalties)}
    </div>
  )
}
