import { useId } from 'react'

// A dial seen from the tee, drawn around 0,0: Hit in the middle, a ring of near misses,
// and the far misses outside it. Angles run clockwise from the right.
const HIT_RADIUS = 45
const RING = { inner: 51, outer: 106 }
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
  { result: 'Long', angle: 270, ring: RING, arrows: [79] },
  { result: 'Far left', angle: 180, ring: FAR, arrows: [129, 146] },
  { result: 'Left', angle: 180, ring: RING, arrows: [79] },
  { result: 'Right', angle: 0, ring: RING, arrows: [79] },
  { result: 'Far right', angle: 0, ring: FAR, arrows: [129, 146] },
  { result: 'Short', angle: 90, ring: RING, arrows: [79] }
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

const HOUSING = [
  'M -98 141.4 A 172 172 0 1 1 98 141.4',
  'C 91 146 88 153 88 162 L 88 204 Q 88 224 68 224',
  'L -68 224 Q -88 224 -88 204 L -88 162 C -88 153 -91 146 -98 141.4 Z'
].join(' ')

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

const FACE = 'group-focus-visible:stroke-white group-focus-visible:[stroke-width:4] group-active:brightness-125'

export default function TeeShotPad({ playerName, value, onChange }) {
  const id = useId().replace(/:/g, '')
  const fill = (name) => `url(#${id}-${name})`
  const button = (result) => ({
    label: `${playerName} tee shot ${result}`,
    on: value === result,
    onSelect: () => onChange(value === result ? null : result)
  })
  const hit = value === 'Hit'
  const missHit = value === 'Miss-hit'

  return (
    <fieldset>
      <legend className="sr-only">{playerName} tee shot</legend>
      <p className="flex items-baseline justify-between text-sm font-medium" aria-hidden="true">
        <span>Tee shot</span>
        <span className={value ? 'font-semibold' : 'opacity-70'}>{value || 'Not set'}</span>
      </p>
      <svg viewBox="-178 -178 356 408" className="mx-auto mt-2 block w-full max-w-[312px] select-none drop-shadow-md">
        <defs>
          {[
            ['rim', '#5A738E', '#243342'],
            ['housing', '#3A4F63', '#1B2631'],
            ['button', '#2A3D50', '#15212C'],
            ['hit', '#1D3E56', '#0E2335'],
            ['on', '#8AD4FF', '#46AEEB'],
            ['missOn', '#E53935', '#B71C1C']
          ].map(([name, top, bottom]) => (
            <linearGradient key={name} id={`${id}-${name}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={top} />
              <stop offset="100%" stopColor={bottom} />
            </linearGradient>
          ))}
        </defs>

        <path d={HOUSING} fill={fill('housing')} stroke={fill('rim')} strokeWidth="8" strokeLinejoin="round" />
        <circle r="109" fill="none" stroke="#1D2A38" strokeWidth="3" />

        {DIRECTIONS.map((item) => {
          const state = button(item.result)
          return (
            <DialButton key={item.result} {...state}>
              {item.target && <path d={item.target} fill="transparent" />}
              <path
                d={item.path}
                className={FACE}
                fill={fill(state.on ? 'on' : 'button')}
                stroke={state.on ? '#C6EBFF' : '#16202A'}
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <g transform={`rotate(${item.angle})`} fill={state.on ? '#0E2335' : '#FFFFFF'}>
                {item.arrows.map((x) => (
                  <polygon key={x} points={item.far ? `${x + 7},0 ${x - 7},-10 ${x - 7},10` : `${x + 10},0 ${x - 10},-13 ${x - 10},13`} />
                ))}
              </g>
            </DialButton>
          )
        })}

        <DialButton {...button('Hit')}>
          <circle r={HIT_RADIUS} className={FACE} fill={fill(hit ? 'on' : 'hit')} stroke={hit ? '#C6EBFF' : '#2D6085'} strokeWidth="3" />
          <g fill="none" stroke={hit ? '#0E2335' : '#3A7DAA'} strokeWidth="2.5" strokeLinecap="round">
            <circle r="37" strokeDasharray="11.5 4" strokeLinecap="butt" />
            <path d="M0-43v7M0 43v-7M-43 0h7M43 0h-7" />
          </g>
          <text y="8" textAnchor="middle" fontSize="23" fontWeight="900" letterSpacing="1" fill={hit ? '#0E2335' : '#FFFFFF'}>HIT</text>
        </DialButton>

        <DialButton {...button('Miss-hit')}>
          <rect
            x="-78" y="165" width="156" height="50" rx="12"
            className={FACE}
            fill={fill(missHit ? 'missOn' : 'button')}
            stroke={missHit ? '#FFB4AF' : '#374B5E'}
            strokeWidth="2.5"
          />
          <path d="M-62 190h9" stroke={missHit ? '#FFFFFF' : '#FF5A55'} strokeWidth="4" strokeLinecap="round" />
          <text x="6" y="196" textAnchor="middle" fontSize="17" fontWeight="900" letterSpacing="1.5" fill="#FFFFFF">MISS-HIT</text>
        </DialButton>
      </svg>
    </fieldset>
  )
}
