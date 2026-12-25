const SIZES = {
  large: { button: 'h-12 w-12 text-2xl', value: 'w-12 text-3xl' },
  small: { button: 'h-11 w-11 text-xl', value: 'w-10 text-xl' }
}

export default function Stepper({ label, value, onStep, size = 'large' }) {
  const styles = SIZES[size]
  const buttonClass = `${styles.button} shrink-0 rounded-full border border-gray-300 bg-white font-semibold leading-none active:bg-gray-200`
  return (
    <div role="group" aria-label={label} className="flex items-center gap-1">
      <button type="button" className={buttonClass} onClick={() => onStep(-1)} aria-label={`${label}: one fewer`}>
        <span aria-hidden="true">−</span>
      </button>
      <output className={`${styles.value} text-center font-bold tabular-nums ${value == null ? 'text-gray-300' : ''}`} aria-live="polite">
        {value ?? '·'}
      </output>
      <button type="button" className={buttonClass} onClick={() => onStep(1)} aria-label={`${label}: one more`}>
        <span aria-hidden="true">+</span>
      </button>
    </div>
  )
}
