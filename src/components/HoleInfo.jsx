import { useState } from 'react'
import { leaderText } from '../leaderboard'

const PINS = [['front', 'Front'], ['middle', 'Middle'], ['back', 'Back']]

// One row above the holes, so the score buttons stay close: who leads, the hole's note and today's pin
export default function HoleInfo({ board, hole, note, pins, onPin, refused, tone = 'light' }) {
  const [open, setOpen] = useState(null) // 'notes' or 'pin'
  const hud = tone === 'hud'
  const hasNotes = Boolean(note?.notes)
  const leader = leaderText(board)
  const pin = pins?.[hole]
  const toggle = (panel) => setOpen((current) => (current === panel ? null : panel))
  const button = `min-h-[44px] shrink-0 text-base font-medium ${hud ? 'text-lime-200' : 'text-blue-700'}`
  const panel = hud ? 'hole-hud-glass rounded-2xl p-3 text-white' : 'rounded-2xl border bg-white p-3'

  return (
    <div className="space-y-2">
      <div className={`flex min-h-[46px] flex-wrap items-center justify-end gap-x-5 px-3 ${hud ? 'hole-hud-glass rounded-2xl text-white' : 'rounded-2xl border bg-white'}`}>
        <p className="min-w-0 flex-auto py-1.5 text-base leading-tight">
          <strong className="font-bold">{leader.who}</strong>{leader.detail && `, ${leader.detail}`}
        </p>
        {hasNotes && <button type="button" className={button} aria-expanded={open === 'notes'} onClick={() => toggle('notes')}>Notes</button>}
        {pins && (
          <button type="button" className={button} aria-expanded={open === 'pin'} onClick={() => toggle('pin')}>
            {pin ? `Pin: ${pin}` : 'Set pin'}
          </button>
        )}
      </div>
      {open === 'notes' && hasNotes && (
        <div className={panel}>
          <p className="max-h-[45vh] overflow-y-auto whitespace-pre-wrap text-base">{note.notes}</p>
        </div>
      )}
      {open === 'pin' && pins && (
        <div className={`grid grid-cols-3 gap-2 ${panel}`} role="group" aria-label={`Pin on hole ${hole}`}>
          {PINS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={pin === value}
              className={`min-h-[44px] rounded-lg border text-base ${
                pin === value
                  ? hud ? 'border-lime-400 bg-lime-400 text-emerald-950' : 'border-emerald-800 bg-emerald-800 text-white'
                  : hud ? 'border-white/20 bg-white/10' : 'bg-white'
              }`}
              onClick={() => {
                onPin(hole, value)
                setOpen(null)
              }}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {refused && <p className={`text-sm ${hud ? 'hole-hud-glass rounded-2xl px-3 py-2 text-red-200' : 'text-red-700'}`} role="alert">The pin was not saved: {refused}</p>}
    </div>
  )
}
