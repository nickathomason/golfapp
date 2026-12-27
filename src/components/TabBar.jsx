const ICONS = {
  rounds: 'M3 11l9-8 9 8M5 9.5V21h5v-6h4v6h5V9.5',
  summary: 'M5 21V11m7 10V4m7 17v-7',
  players: 'M16 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm11.5 9v-1a4 4 0 0 0-3-3.9M15.5 4.2a3.5 3.5 0 0 1 0 6.6'
}

const TABS = [
  { view: 'rounds', label: 'Home' },
  { view: 'summary', label: 'Season' },
  { view: 'players', label: 'Players' }
]

// Sits at the bottom of the screen, within reach of a thumb, and clear of the
// phone's home indicator.
export default function TabBar({ current, onChange, tone = 'light' }) {
  const hud = tone === 'hud'
  return (
    <nav
      aria-label="Sections"
      className={`fixed bottom-0 inset-x-0 z-30 pb-[env(safe-area-inset-bottom)] ${
        hud ? 'border-t border-white/10 bg-emerald-950/80 text-white backdrop-blur-xl' : 'border-t bg-white'
      }`}
    >
      <ul className="mx-auto flex max-w-2xl">
        {TABS.map((tab) => {
          const selected = tab.view === current
          return (
            <li key={tab.view} className="flex-1">
              <button
                type="button"
                aria-current={selected ? 'page' : undefined}
                onClick={() => onChange(tab.view)}
                className={`w-full min-h-[56px] flex flex-col items-center justify-center gap-0.5 text-xs ${
                  hud
                    ? selected ? 'text-lime-300 font-semibold' : 'text-white/70'
                    : selected ? 'text-emerald-800 font-semibold' : 'text-gray-600'
                }`}
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="h-6 w-6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={selected ? 2.2 : 1.8}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d={ICONS[tab.view]} />
                </svg>
                {tab.label}
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
