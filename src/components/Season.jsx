import { useState } from 'react'
import PlayerStats from './PlayerStats'
import Summary from './Summary'

const VIEWS = [
  { view: 'totals', label: 'Totals' },
  { view: 'game', label: 'My game' }
]

export default function Season({ me, initialFilter }) {
  const [current, setCurrent] = useState('totals')
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Season view">
        {VIEWS.map(({ view, label }) => (
          <button
            key={view}
            type="button"
            aria-pressed={view === current}
            onClick={() => setCurrent(view)}
            className={`min-h-[44px] rounded-lg border px-3 text-base font-medium ${
              view === current ? 'bg-emerald-800 text-white border-emerald-800' : 'bg-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {current === 'totals' && <Summary initialFilter={initialFilter} />}
      {current === 'game' && (me ? (
        <PlayerStats key={me.id} playerId={me.id} name={me.display_name} isMe />
      ) : (
        <p className="bg-white p-4 rounded-2xl shadow text-sm text-gray-600">Your profile has not loaded yet. Check the Home tab.</p>
      ))}
    </div>
  )
}
