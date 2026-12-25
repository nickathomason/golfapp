const SIZES = {
  large: { button: 'h-12 w-12 text-2xl', value: 'w-12 text-3xl' },
  small: { button: 'h-11 w-11 text-xl', value: 'w-10 text-xl' },
  hud: { button: 'h-14 w-14 text-3xl', value: 'w-16 text-5xl' }
}

export default function Stepper({ label, value, onStep, size = 'large', tone = 'light' }) {
  const styles = SIZES[size] || SIZES.large
  const hud = tone === 'hud'
  const minusClass = hud
    ? `${styles.button} shrink-0 rounded-full border border-white/25 bg-white/10 font-semibold leading-none text-white active:bg-white/20`
    : `${styles.button} shrink-0 rounded-full border border-gray-300 bg-white font-semibold leading-none active:bg-gray-200`
  const plusClass = hud
    ? `${styles.button} shrink-0 rounded-full bg-lime-400 font-semibold leading-none text-emerald-950 active:bg-lime-300`
    : minusClass
  const valueClass = hud
    ? `${styles.value} text-center font-bold tabular-nums text-white ${value == null ? 'text-white/35' : ''}`
    : `${styles.value} text-center font-bold tabular-nums ${value == null ? 'text-gray-300' : ''}`

  return (
    <div role="group" aria-label={label} className="flex items-center gap-1">
      <button type="button" className={minusClass} onClick={() => onStep(-1)} aria-label={`${label}: one fewer`}>
        <span aria-hidden="true">−</span>
      </button>
      <output className={valueClass} aria-live="polite">
        {value ?? '·'}
      </output>
      <button type="button" className={plusClass} onClick={() => onStep(1)} aria-label={`${label}: one more`}>
        <span aria-hidden="true">+</span>
      </button>
    </div>
  )
}
