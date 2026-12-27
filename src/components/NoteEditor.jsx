import { useEffect, useState } from 'react'
import { MAX_NOTE_LENGTH } from '../holeNotes'
import { saveNote } from '../saveNote'

const plain = 'min-h-[44px] rounded-lg border px-4 text-base disabled:opacity-50'

function readElevation(text) {
  const trimmed = text.trim().replace('−', '-')
  if (!trimmed) return { value: null }
  const value = Number(trimmed)
  return Number.isInteger(value) && Math.abs(value) <= 300 ? { value } : { problem: 'Elevation is a whole number of feet, from -300 to 300.' }
}

function Version({ title, notes, elevation, action, onClick, disabled }) {
  return (
    <div className="space-y-2 rounded-lg border p-3">
      <h4 className="font-semibold">{title}</h4>
      <p className="max-h-48 overflow-y-auto whitespace-pre-wrap text-base">{notes || 'No text'}</p>
      <p className="text-sm text-gray-600">Elevation: {elevation == null || elevation === '' ? 'not set' : `${elevation} ft`}</p>
      <button type="button" className={plain} onClick={onClick} disabled={disabled}>{action}</button>
    </div>
  )
}

// The lasting note for one hole. If someone else changed it since it was opened, both versions
// are shown and nothing is saved until the player picks one. drafts holds unsaved text by hole,
// so changing holes does not lose it.
export default function NoteEditor({ course, hole, playerId, drafts }) {
  const draft = drafts[hole]
  const saved = draft ? draft.basedOn : course.notes[hole] || null
  const [basedOn, setBasedOn] = useState(saved)
  const [notes, setNotes] = useState(draft?.notes ?? saved?.notes ?? '')
  const [elevation, setElevation] = useState(draft?.elevation ?? String(saved?.elevation_change_ft ?? ''))
  const [conflict, setConflict] = useState(null)
  const [message, setMessage] = useState(null)
  const [saving, setSaving] = useState(false)
  const changed = notes.trim() !== (basedOn?.notes || '') || readElevation(elevation).value !== (basedOn?.elevation_change_ft ?? null)

  useEffect(() => {
    if (changed) drafts[hole] = { notes, elevation, basedOn }
    else delete drafts[hole]
  }, [changed, notes, elevation, basedOn, drafts, hole])

  const show = (row) => {
    setBasedOn(row)
    setNotes(row.notes)
    setElevation(row.elevation_change_ft == null ? '' : String(row.elevation_change_ft))
    setConflict(null)
  }

  const save = async (base) => {
    const { value, problem } = readElevation(elevation)
    if (problem) return setMessage({ error: true, text: problem })
    setSaving(true)
    setMessage(null)
    const result = await saveNote({ courseId: course.courseId, hole, notes: notes.trim(), elevation: value, basedOn: base, playerId })
    setSaving(false)
    if (result.row) {
      course.showNote(result.row)
      show(result.row)
      setMessage({ text: 'Note saved.' })
    } else if (result.conflict) {
      course.showNote(result.conflict)
      setConflict(result.conflict)
    } else {
      if (result.deleted) setBasedOn(null)
      setMessage({ error: true, text: result.problem })
    }
    return undefined
  }

  return (
    <div className="space-y-3 rounded-2xl bg-white p-4 shadow">
      <h3 className="font-bold">Hole notes</h3>
      {message && <p className={`text-base ${message.error ? 'text-red-700' : 'text-emerald-800'}`} role={message.error ? 'alert' : 'status'}>{message.text}</p>}
      {conflict ? (
        <div className="space-y-3">
          <p className="text-base text-amber-800" role="alert">Someone changed this note after you opened it. Which one should stay?</p>
          <Version title="Yours" notes={notes.trim()} elevation={elevation} action="Save mine" disabled={saving} onClick={() => save(conflict)} />
          <Version title="Theirs" notes={conflict.notes} elevation={conflict.elevation_change_ft} action="Keep theirs" disabled={saving} onClick={() => show(conflict)} />
        </div>
      ) : (
        <>
          <label className="block text-sm font-medium">
            How this hole plays
            <textarea
              className="mt-1 min-h-[120px] w-full rounded-lg border px-3 py-2 text-base"
              maxLength={MAX_NOTE_LENGTH}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
          </label>
          {notes.length > MAX_NOTE_LENGTH - 200 && <p className="text-sm text-gray-600">{MAX_NOTE_LENGTH - notes.length} characters left</p>}
          <label className="block text-sm font-medium">
            Feet up from tee to green (use a minus for downhill)
            <input
              className="mt-1 min-h-[44px] w-full rounded-lg border px-3 text-base"
              autoComplete="off"
              value={elevation}
              onChange={(event) => setElevation(event.target.value)}
            />
          </label>
          <button type="button" className={plain} disabled={saving || !changed} onClick={() => save(basedOn)}>
            {saving ? 'Saving…' : 'Save note'}
          </button>
        </>
      )}
    </div>
  )
}
