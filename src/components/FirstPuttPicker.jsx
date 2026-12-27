import { FIRST_PUTT_FEET, formatFirstPutt } from '../scoring'

export default function FirstPuttPicker({ playerName, value, onChange, tone = 'light' }) {
  const hud = tone === 'hud'
  const idle = hud ? 'border-white/20 bg-white/10 text-white' : 'border-gray-300 bg-white text-slate-700'
  const selected = hud ? 'border-lime-400 bg-lime-400 text-emerald-950' : 'border-emerald-800 bg-emerald-800 text-white'

  return (
    <fieldset>
      <legend className="sr-only">{playerName} first putt</legend>
      <p className="flex items-baseline justify-between text-sm font-medium" aria-hidden="true">
        <span>First putt, in feet</span>
        <span className={value == null ? 'opacity-70' : 'font-semibold'}>{value == null ? 'Not set' : formatFirstPutt(value)}</span>
      </p>
      <div className="mt-2 grid grid-cols-6 gap-1">
        {FIRST_PUTT_FEET.map((feet) => {
          const on = value === feet
          return (
            <button
              key={feet}
              type="button"
              aria-pressed={on}
              aria-label={`${playerName} first putt ${formatFirstPutt(feet)}`}
              onClick={() => onChange(on ? null : feet)}
              className={`h-11 rounded-lg border font-semibold tabular-nums ${feet === 0 ? 'text-[11px]' : 'text-base'} ${on ? selected : idle}`}
            >
              {feet === 0 ? 'Gimme' : feet}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}
