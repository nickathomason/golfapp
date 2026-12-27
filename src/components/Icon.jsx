// One set of line icons for scoring, drawn on a 24 by 24 grid. Each is a list of paths.
const ICONS = {
  plus: ['M12 5v14', 'M5 12h14'],
  minus: ['M5 12h14'],
  check: ['M5 12.5l4.5 4.5L19 7.5'],
  cross: ['M7 7l10 10', 'M17 7L7 17'],
  up: ['M12 20V4', 'M6 10l6-6 6 6'],
  down: ['M12 4v16', 'M6 14l6 6 6-6'],
  left: ['M20 12H4', 'M10 6l-6 6 6 6'],
  right: ['M4 12h16', 'M14 6l6 6-6 6'],
  farLeft: ['M21 12H3', 'M9 6l-6 6 6 6', 'M16 6l-6 6 6 6'],
  farRight: ['M3 12h18', 'M15 6l6 6-6 6', 'M8 6l6 6-6 6'],
  // A bunker from above, with sand in it
  fairway_bunker: [
    'M2.5 13.5C2.5 9 6 6.5 10 7c2 .3 3.3 1 5.3.8C19 7.5 21.5 9.8 21.5 13c0 3.8-4 5.5-9 5.5s-10-1-10-5Z',
    'M7.5 12.5h.01', 'M12 11.5h.01', 'M16.5 12h.01', 'M10 15.2h.01', 'M14.5 15.2h.01'
  ],
  // A smaller one, beside the flag
  greenside_bunker: [
    'M5 21V3l8 3.5L5 10',
    'M9.5 17.3c0-2.5 2.3-3.7 5-3.5 3 .2 7 .8 7 3.7 0 2.4-2.8 3.5-6 3.5s-6-1.1-6-3.7Z',
    'M13.5 17.3h.01', 'M17.5 17.6h.01'
  ],
  hazard_water: [
    'M3 7.5c1.5-1.7 3-1.7 4.5 0s3 1.7 4.5 0 3-1.7 4.5 0 3 1.7 4.5 0',
    'M3 12.5c1.5-1.7 3-1.7 4.5 0s3 1.7 4.5 0 3-1.7 4.5 0 3 1.7 4.5 0',
    'M3 17.5c1.5-1.7 3-1.7 4.5 0s3 1.7 4.5 0 3-1.7 4.5 0 3 1.7 4.5 0'
  ],
  // A ball let go above the ground
  drop_shots: ['M12 7.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5', 'M12 10.5V17', 'M9 14.5l3 3 3-3', 'M4 21h16'],
  // Two boundary stakes with a cross between them
  out_of_bounds: ['M4 21V4', 'M20 21V4', 'M9 9.5l6 6', 'M15 9.5l-6 6', 'M2 21h20']
}

export default function Icon({ name, className = 'h-6 w-6', strokeWidth = 2 }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICONS[name].map((path) => <path key={path} d={path} />)}
    </svg>
  )
}
