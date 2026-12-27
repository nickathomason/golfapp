import Icon from './Icon'

// Laid out as the ball finished, seen from the tee. Hit is the middle of five columns.
const PAD = [
  { result: 'Long', label: 'Long', icon: 'up', className: 'col-start-3 row-start-1' },
  { result: 'Far left', label: 'Far left', icon: 'farLeft', className: 'col-start-1 row-start-2' },
  { result: 'Left', label: 'Left', icon: 'left', className: 'col-start-2 row-start-2' },
  { result: 'Hit', label: 'Hit', icon: 'check', className: 'col-start-3 row-start-2' },
  { result: 'Right', label: 'Right', icon: 'right', className: 'col-start-4 row-start-2' },
  { result: 'Far right', label: 'Far right', icon: 'farRight', className: 'col-start-5 row-start-2' },
  { result: 'Short', label: 'Short', icon: 'down', className: 'col-start-3 row-start-3' },
  { result: 'Miss-hit', label: 'Mis-hit', icon: 'cross', className: 'col-span-2 col-start-4 row-start-3' }
]

export default function TeeShotPad({ playerName, value, onChange, tone = 'light' }) {
  const hud = tone === 'hud'
  const idle = hud ? 'border-white/20 bg-white/10 text-white' : 'border-gray-300 bg-white text-slate-700'
  const looks = {
    Hit: hud ? 'border-lime-400/70 bg-white/10 text-lime-200' : 'border-emerald-700 bg-white text-emerald-800',
    'Miss-hit': hud ? 'border-red-300/50 bg-white/10 text-red-200' : 'border-red-300 bg-white text-red-700'
  }
  const selected = hud ? 'border-lime-400 bg-lime-400 text-emerald-950' : 'border-emerald-800 bg-emerald-800 text-white'
  const selectedMisHit = 'border-red-600 bg-red-600 text-white'

  return (
    <fieldset>
      <legend className="sr-only">{playerName} tee shot</legend>
      <div className="grid grid-cols-5 gap-1.5">
        <span className="col-span-2 row-start-1 text-sm font-medium" aria-hidden="true">Tee shot</span>
        {PAD.map((item) => {
          const on = value === item.result
          const look = !on ? looks[item.result] || idle : item.result === 'Miss-hit' ? selectedMisHit : selected
          const wide = item.result === 'Miss-hit'
          return (
            <button
              key={item.result}
              type="button"
              aria-pressed={on}
              aria-label={`${playerName} tee shot ${item.label}`}
              onClick={() => onChange(on ? null : item.result)}
              className={`${item.className} flex min-h-[56px] items-center justify-center rounded-xl border px-0.5 text-xs font-semibold leading-tight ${
                wide ? 'gap-1.5' : 'flex-col gap-0.5'
              } ${look}`}
            >
              <Icon name={item.icon} className="h-5 w-5 shrink-0" strokeWidth={2.25} />
              {item.label}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}
