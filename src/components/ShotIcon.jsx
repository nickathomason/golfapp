import { useId } from 'react'

const BADGE = 'M50 3C78 3 96 13 96 33 96 62 80 90 50 97 20 90 4 62 4 33 4 13 22 3 50 3Z'
const LINE = '#1B4D22'

function Stake({ x, y, height, color }) {
  return (
    <>
      <ellipse cx={x + 5} cy={y + height} rx="8" ry="3" fill="#1B4D22" opacity=".45" />
      <rect x={x - 4} y={y} width="8" height={height} rx="3" fill={color} stroke="#2B2B2B" strokeWidth="2.5" />
    </>
  )
}

function Ball({ x, y, r }) {
  return (
    <>
      <circle cx={x} cy={y} r={r} fill="#FFFFFF" stroke="#2B2B2B" strokeWidth="3" />
      <path d={`M${x - r * 0.5} ${y + r * 0.45}Q${x + r * 0.35} ${y + r * 0.75} ${x + r * 0.6} ${y - r * 0.2}`} fill="none" stroke="#B9C4CC" strokeWidth="2.5" strokeLinecap="round" />
    </>
  )
}

// Each scene is drawn on a 100 by 100 grid and cut to the badge
const SCENES = {
  // A striped fairway with a long bunker beside it and a ball in the sand
  fairway_bunker: (
    <>
      <path d="M0 0h100v100H0z" fill="#4A9447" />
      <path d="M20 0H56C58 18 44 30 45 46 46 62 34 72 42 100H0V60C10 44 20 30 20 0Z" fill="#97CC68" />
      <path d="M20 16 38 0H56L15 40ZM5 64 53 18 45 42 0 86ZM0 100 40 62 37 80 18 100Z" fill="#7FB757" />
      <path d="M66 20C80 14 92 24 88 40 86 49 77 53 78 62 80 78 66 86 55 80 44 73 47 58 57 53 65 48 57 42 57 34 57 27 60 22 66 20Z" fill="#F7DFB5" stroke="#2F7D3A" strokeWidth="4" />
      <path d="M61.5 37C61 30 65 25.5 71 24M53 68C53 63 56 60 61 58" fill="none" stroke="#DDB885" strokeWidth="4" strokeLinecap="round" />
      <Ball x={65} y={67} r={8} />
    </>
  ),
  // The flag on the green, with a bunker cutting into the front
  greenside_bunker: (
    <>
      <path d="M0 0h100v100H0z" fill="#51B858" />
      <path d="M0 40C8 52 14 60 20 63 30 56 40 56 50 57L70 100H0Z" fill="#37873A" />
      <ellipse cx="33" cy="45" rx="9" ry="4" fill="#12301A" />
      <path d="M33 9V45" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
      <path d="M34 10C46 8 58 11 59 17 59 25 46 26 34 21Z" fill="#E53935" stroke="#B71C1C" strokeWidth="2" strokeLinejoin="round" />
      <path d="M93 43C66 43 42 50 32 65 14 82 47 92 66 91 90 88 97 66 93 43Z" fill="#EBC486" stroke="#241204" strokeWidth="4" strokeLinejoin="round" />
      <path d="M40 72C53 60 72 59 84 62M46 81C57 72 70 71 80 74" fill="none" stroke="#C69352" strokeWidth="3.5" strokeLinecap="round" />
    </>
  ),
  // A pond marked by a red stake
  hazard_water: (
    <>
      <path d="M0 0h100v100H0z" fill="#51B858" />
      <path d="M0 52C16 40 30 48 46 42 64 35 80 34 100 44V100H0Z" fill="#2F8FD8" stroke="#1B5E93" strokeWidth="4" />
      <path d="M18 62c6-6 12-6 18 0s12 6 18 0 12-6 18 0 8 5 12 3M30 78c5-5 10-5 15 0s10 5 15 0 8-4 11-2" fill="none" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" />
      <Stake x={32} y={11} height={30} color="#E53935" />
    </>
  ),
  // A ball let go above the grass
  drop_shots: (
    <>
      <path d="M0 0h100v100H0z" fill="#7CC6EE" />
      <path d="M0 72C26 62 70 62 100 72V100H0Z" fill="#51B858" stroke={LINE} strokeWidth="3" />
      <ellipse cx="50" cy="79" rx="14" ry="4" fill="#2C7A35" />
      <Ball x={50} y={25} r={13} />
      <path d="M50 45V67M39 57 50 68 61 57" fill="none" stroke="#FFFFFF" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M50 45V67M39 57 50 68 61 57" fill="none" stroke="#1F3B57" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  // White stakes, with the ball past them
  out_of_bounds: (
    <>
      <path d="M0 0h100v100H0z" fill="#2F7D3A" />
      <path d="M0 66C30 58 70 58 100 66V100H0Z" fill="#97CC68" />
      <path d="M41 28 59 46M59 28 41 46" stroke="#FFFFFF" strokeWidth="13" strokeLinecap="round" />
      <path d="M41 28 59 46M59 28 41 46" stroke="#E53935" strokeWidth="8" strokeLinecap="round" />
      <Stake x={24} y={26} height={42} color="#FFFFFF" />
      <Stake x={76} y={26} height={42} color="#FFFFFF" />
    </>
  )
}

export default function ShotIcon({ name, className = 'h-11 w-11' }) {
  const clip = `badge${useId().replace(/:/g, '')}`
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <clipPath id={clip}><path d={BADGE} /></clipPath>
      <g clipPath={`url(#${clip})`}>{SCENES[name]}</g>
      <path d={BADGE} fill="none" stroke={LINE} strokeWidth="5" />
    </svg>
  )
}
