const PAD = [
  { result: 'Long', label: 'Long', className: 'col-start-2 row-start-1' },
  { result: 'Far left', label: 'Way left', className: 'col-start-1 row-start-2' },
  { result: 'Left', label: 'Left', className: 'col-start-2 row-start-2' },
  { result: 'Hit', label: 'Hit', className: 'col-start-3 row-start-2' },
  { result: 'Right', label: 'Right', className: 'col-start-4 row-start-2' },
  { result: 'Far right', label: 'Way right', className: 'col-start-5 row-start-2' },
  { result: 'Short', label: 'Short', className: 'col-start-3 row-start-3' }
]

export default function TeeShotPad({ playerName, value, onChange, tone = 'light' }) {
  const hud = tone === 'hud'
  const idle = hud
    ? 'border-white/20 bg-white/10 text-white'
    : 'border-transparent bg-slate-200 text-slate-700'
  const selected = hud
    ? 'border-lime-400 bg-lime-400 text-emerald-950'
    : 'border-transparent bg-slate-800 text-white'

  const choose = (result) => onChange(value === result ? null : result)

  return (
    <fieldset>
      <legend className="sr-only">{playerName} tee shot</legend>
      <div className="grid grid-cols-5 grid-rows-3 gap-1.5 justify-items-center">
        {PAD.map((item) => {
          const on = value === item.result
          const hit = item.result === 'Hit'
          return (
            <button
              key={item.result}
              type="button"
              aria-pressed={on}
              aria-label={`${playerName} tee shot ${item.label}`}
              onClick={() => choose(item.result)}
              className={`${item.className} min-h-[44px] min-w-[44px] rounded-2xl border px-1 text-xs font-bold ${on ? selected : idle} ${hit ? 'h-14 w-14 rounded-full text-sm' : 'w-full'}`}
            >
              {hit ? 'HIT' : item.result === 'Long' ? '↑' : item.result === 'Short' ? '↓' : item.result === 'Left' ? '‹' : item.result === 'Right' ? '›' : item.result === 'Far left' ? '«' : '»'}
            </button>
          )
        })}
      </div>
      <button
        type="button"
        aria-pressed={value === 'Miss-hit'}
        aria-label={`${playerName} tee shot Miss-hit`}
        onClick={() => choose('Miss-hit')}
        className={`mt-2 min-h-[44px] w-full rounded-full px-3 text-sm font-bold ${
          value === 'Miss-hit' ? 'bg-red-600 text-white' : 'bg-red-500 text-white'
        }`}
      >
        × Mis-Hit
      </button>
    </fieldset>
  )
}
