import { useState } from 'react'

const PINS = [['front', 'Front'], ['middle', 'Middle'], ['back', 'Back']]

// One row under the yardages, so the score buttons stay close: the hole's note and today's pin
export default function HoleInfo({ hole, note, pins, onPin, refused, tone = 'light' }) {
  const [open, setOpen] = useState(null) // 'notes' or 'pin'
  const hud = tone === 'hud'
  const hasNotes = Boolean(note?.notes)
  if (!hasNotes && !pins) return null
  const pin = pins?.[hole]
  const toggle = (panel) => setOpen((current) => (current === panel ? null : panel))
  const button = `min-h-[44px] flex-1 rounded-2xl px-3 text-base font-medium ${hud ? 'hole-hud-glass' : 'border bg-white text-blue-700'}`
  const panel = hud ? 'hole-hud-glass rounded-2xl p-3 text-white' : 'rounded-2xl border bg-white p-3'

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        {hasNotes && <button type="button" className={button} aria-expanded={open === 'notes'} onClick={() => toggle('notes')}>Hole notes</button>}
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
      {refused && <p className={`text-sm ${hud ? 'text-red-200' : 'text-red-700'}`} role="alert">The pin was not saved: {refused}</p>}
    </div>
  )
}
