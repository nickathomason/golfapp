import Icon from './Icon'

const SIZES = {
  large: { button: 'h-12 w-12', icon: 'h-6 w-6', value: 'w-12 text-3xl' },
  small: { button: 'h-11 w-11', icon: 'h-5 w-5', value: 'w-10 text-xl' },
  hud: { button: 'h-[52px] w-[52px]', icon: 'h-7 w-7', value: 'w-11 text-4xl' }
}

export default function Stepper({ label, value, onStep, size = 'large', tone = 'light' }) {
  const styles = SIZES[size] || SIZES.large
  const hud = tone === 'hud'
  const minusClass = hud
    ? `${styles.button} flex shrink-0 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white active:bg-white/20`
    : `${styles.button} flex shrink-0 items-center justify-center rounded-full border border-gray-300 bg-white active:bg-gray-200`
  const plusClass = hud
    ? `${styles.button} flex shrink-0 items-center justify-center rounded-full bg-lime-400 text-emerald-950 active:bg-lime-300`
    : minusClass
  const valueClass = hud
    ? `${size === 'hud' && value > 9 ? 'w-11 text-3xl' : styles.value} text-center font-bold tabular-nums text-white ${value == null ? 'text-white/50' : ''}`
    : `${styles.value} text-center font-bold tabular-nums ${value == null ? 'text-gray-300' : ''}`

  return (
    <div role="group" aria-label={label} className="flex items-center gap-1">
      <button type="button" className={minusClass} onClick={() => onStep(-1)} aria-label={`${label}: one fewer`}>
        <Icon name="minus" className={styles.icon} strokeWidth={2.5} />
      </button>
      <output className={valueClass} aria-live="polite">
        {value ?? '–'}
      </output>
      <button type="button" className={plusClass} onClick={() => onStep(1)} aria-label={`${label}: one more`}>
        <Icon name="plus" className={styles.icon} strokeWidth={2.5} />
      </button>
    </div>
  )
}
