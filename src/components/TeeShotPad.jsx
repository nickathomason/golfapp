// A dial seen from the tee, drawn around 0,0: Hit in the middle, a ring of near misses,
// and the far misses outside it. Angles run clockwise from the right.
const HIT_RADIUS = 42
const RING = { inner: 48, outer: 106 }
const FAR = { inner: 112, outer: 163 }
const EDGE = 176

const point = (radius, degrees) => {
  const angle = (degrees * Math.PI) / 180
  return `${(radius * Math.cos(angle)).toFixed(1)} ${(radius * Math.sin(angle)).toFixed(1)}`
}

// Part of a ring. Its ends stay the same distance from the diagonals all the way out.
function arc({ inner, outer }, middle, gap) {
  const spread = (radius) => 45 - (Math.asin(gap / radius) * 180) / Math.PI
  const near = spread(inner)
  const far = spread(outer)
  return [
    `M ${point(outer, middle - far)}`,
    `A ${outer} ${outer} 0 0 1 ${point(outer, middle + far)}`,
    `L ${point(inner, middle + near)}`,
    `A ${inner} ${inner} 0 0 0 ${point(inner, middle - near)}`,
    'Z'
  ].join(' ')
}

const DIRECTIONS = [
  { result: 'Long', angle: 270, ring: RING, arrows: [77] },
  { result: 'Far left', angle: 180, ring: FAR, arrows: [129, 146] },
  { result: 'Left', angle: 180, ring: RING, arrows: [77] },
  { result: 'Right', angle: 0, ring: RING, arrows: [77] },
  { result: 'Far right', angle: 0, ring: FAR, arrows: [129, 146] },
  { result: 'Short', angle: 90, ring: RING, arrows: [77] }
].map((item) => {
  const far = item.ring === FAR
  const gap = far ? 14 : 6
  return {
    ...item,
    far,
    path: arc(item.ring, item.angle, gap),
    // Far misses can be tapped right out to the rim
    target: far ? arc({ inner: FAR.inner - 3, outer: EDGE }, item.angle, 8) : null
  }
})

// Only as tall as the ring, so the pad takes up less of the card
const HOUSING = [
  'M -108 -116 Q 0 -122 108 -116 Q 126 -115 136 -102',
  'A 170 170 0 0 1 136 102 Q 126 115 108 116 L 94 117 Q 82 118 82 130',
  'L 82 160 Q 82 178 64 178 L -64 178 Q -82 178 -82 160 L -82 130 Q -82 118 -94 117',
  'L -108 116 Q -126 115 -136 102 A 170 170 0 0 1 -136 -102 Q -126 -115 -108 -116 Z'
].join(' ')

// The same colors as the counters below it. face is the button, mark is what is drawn on it.
const TONES = {
  hud: {
    housing: 'fill-black/20 stroke-white/20',
    idle: { face: 'fill-white/10 stroke-white/20', mark: 'fill-white' },
    hit: { face: 'fill-white/10 stroke-lime-400/70', mark: 'fill-lime-200', target: 'stroke-lime-400/50' },
    miss: { face: 'fill-white/10 stroke-red-300/50', mark: 'fill-red-200' },
    on: { face: 'fill-lime-400 stroke-lime-400', mark: 'fill-emerald-950', target: 'stroke-emerald-950/50' },
    focus: 'group-focus-visible:stroke-white'
  },
  light: {
    housing: 'fill-gray-100 stroke-gray-300',
    idle: { face: 'fill-white stroke-gray-300', mark: 'fill-slate-700' },
    hit: { face: 'fill-white stroke-emerald-700', mark: 'fill-emerald-800', target: 'stroke-emerald-700/50' },
    miss: { face: 'fill-white stroke-red-300', mark: 'fill-red-700' },
    on: { face: 'fill-emerald-800 stroke-emerald-800', mark: 'fill-white', target: 'stroke-white/60' },
    focus: 'group-focus-visible:stroke-slate-900'
  }
}
const MISS_ON = { face: 'fill-red-600 stroke-red-600', mark: 'fill-white' }

function DialButton({ label, on, onSelect, children }) {
  return (
    <g
      role="button"
      tabIndex={0}
      aria-pressed={on}
      aria-label={label}
      className="group cursor-pointer touch-manipulation outline-none"
      onClick={onSelect}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return
        event.preventDefault()
        if (!event.repeat) onSelect()
      }}
    >
      {children}
    </g>
  )
}

export default function TeeShotPad({ playerName, value, onChange, tone = 'light' }) {
  const colors = TONES[tone]
  const faceClass = (look) => `${look.face} ${colors.focus} group-focus-visible:[stroke-width:4] group-active:opacity-70`
  const button = (result) => ({
    label: `${playerName} tee shot ${result}`,
    on: value === result,
    onSelect: () => onChange(value === result ? null : result)
  })
  const hit = value === 'Hit' ? colors.on : colors.hit
  const miss = value === 'Miss-hit' ? MISS_ON : colors.miss

  return (
    <fieldset>
      <legend className="sr-only">{playerName} tee shot</legend>
      <p className="flex items-baseline justify-between text-sm font-medium" aria-hidden="true">
        <span>Tee shot</span>
        <span className={value ? 'font-semibold' : 'opacity-70'}>{value || 'Not set'}</span>
      </p>
      <svg viewBox="-174 -122 348 302" className="mx-auto mt-2 block w-full max-w-[264px] select-none">
        <path d={HOUSING} className={colors.housing} strokeWidth="1.5" />

        {DIRECTIONS.map((item) => {
          const state = button(item.result)
          const look = state.on ? colors.on : colors.idle
          return (
            <DialButton key={item.result} {...state}>
              {item.target && <path d={item.target} fill="transparent" />}
              <path d={item.path} className={faceClass(look)} strokeWidth="1.5" strokeLinejoin="round" />
              <g transform={`rotate(${item.angle})`} className={look.mark}>
                {item.arrows.map((x) => (
                  <polygon key={x} points={item.far ? `${x + 7},0 ${x - 7},-10 ${x - 7},10` : `${x + 10},0 ${x - 10},-13 ${x - 10},13`} />
                ))}
              </g>
            </DialButton>
          )
        })}

        <DialButton {...button('Hit')}>
          <circle r={HIT_RADIUS} className={faceClass(hit)} strokeWidth="2" />
          <circle r="35" className={hit.target} fill="none" strokeWidth="2" strokeDasharray="7 4" />
          <text x=".5" y="7.5" textAnchor="middle" fontSize="21" fontWeight="800" letterSpacing="1" className={hit.mark}>HIT</text>
        </DialButton>

        <DialButton {...button('Miss-hit')}>
          <rect x="-74" y="114" width="148" height="56" rx="14" className={faceClass(miss)} strokeWidth="1.5" />
          <text y="148" textAnchor="middle" fontSize="17" fontWeight="800" letterSpacing="1" className={miss.mark}>MISS-HIT</text>
        </DialButton>
      </svg>
    </fieldset>
  )
}
