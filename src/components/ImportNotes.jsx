import { useMemo, useState } from 'react'
import { MAX_NOTE_LENGTH, parseNotes, previewImport } from '../holeNotes'
import { saveNote } from '../saveNote'

const STATUS = { new: 'New', changed: 'Changed', unchanged: 'Unchanged', none: 'Nothing pasted' }
const CHOICES = [['keep', 'Keep saved'], ['replace', 'Replace'], ['add', 'Add to the end']]

// Pastes notes for the whole course at once. Nothing is saved until the preview is accepted.
export default function ImportNotes({ course, playerId, onDone }) {
  const [text, setText] = useState('')
  // The saved notes as the preview shows them. A reload behind it must not change what is
  // being replaced without the player seeing it.
  const [shown, setShown] = useState(null)
  const [choices, setChoices] = useState({})
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState(null)
  const parsed = useMemo(() => parseNotes(text), [text])
  const rows = useMemo(() => previewImport(parsed, shown || {}, choices), [parsed, shown, choices])
  const toSave = rows.filter((row) => row.save)
  const tooLong = toSave.filter((row) => row.over)

  const save = async () => {
    setSaving(true)
    setMessage(null)
    const results = await Promise.all(toSave.map(async (row) => {
      const saved = shown[row.hole] || null
      const result = await saveNote({
        courseId: course.courseId, hole: row.hole, notes: row.result, elevation: saved?.elevation_change_ft ?? null, basedOn: saved, playerId
      })
      return { hole: row.hole, ...result }
    }))
    const latest = results.map((result) => result.row || result.conflict).filter(Boolean)
    latest.forEach(course.showNote)
    setShown((current) => ({ ...current, ...Object.fromEntries(latest.map((row) => [row.hole_number, row])) }))
    setSaving(false)
    const conflicts = results.filter((result) => result.conflict).map((result) => result.hole)
    const problem = results.find((result) => result.problem)
    const savedCount = results.filter((result) => result.row).length
    if (!conflicts.length && !problem) {
      onDone(`${savedCount} ${savedCount === 1 ? 'note' : 'notes'} saved.`)
      return
    }
    // Someone else's change has to be chosen over on purpose
    setChoices((current) => ({ ...current, ...Object.fromEntries(conflicts.map((hole) => [hole, 'keep'])) }))
    setMessage([
      `${savedCount} of ${results.length} saved.`,
      conflicts.length ? `Someone else changed hole ${conflicts.join(', ')} meanwhile. Choose again below.` : '',
      problem ? problem.problem : ''
    ].filter(Boolean).join(' '))
  }

  if (!shown) {
    return (
      <div className="space-y-3 rounded-2xl bg-white p-4 shadow">
        <h2 className="text-xl font-bold">Import notes</h2>
        <p className="text-base text-gray-700">
          Paste notes for as many holes as you like. Start each one with a line such as “Hole 1” or “1.”, in order. Nothing is saved until you have seen it hole by hole. Saving needs a connection.
        </p>
        <textarea
          className="min-h-[220px] w-full rounded-lg border px-3 py-2 text-base"
          aria-label="Your notes"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <button
          type="button"
          className="min-h-[52px] w-full rounded-xl bg-emerald-800 px-3 text-lg font-semibold text-white disabled:opacity-50"
          disabled={!text.trim()}
          onClick={() => setShown(course.notes)}
        >
          Preview
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-4 rounded-2xl bg-white p-4 shadow">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl font-bold">Check your notes</h2>
        <button type="button" className="min-h-[44px] px-2 text-base text-blue-700" disabled={saving} onClick={() => setShown(null)}>Edit text</button>
      </div>
      {message && <p className="text-base text-red-700" role="alert">{message}</p>}
      {parsed.unmatched.length > 0 && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-900">
          <h3 className="font-semibold">Not on any hole</h3>
          <p className="text-sm">This came before the first hole, so it will not be saved.</p>
          <p className="mt-1 whitespace-pre-wrap text-base">{parsed.unmatched.join('\n')}</p>
        </div>
      )}
      {parsed.flagged.length > 0 && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-900">
          <h3 className="font-semibold">Kept as text</h3>
          <p className="text-sm">These lines look like a new hole but are out of order or part of a list. If one is a hole, put it in order and preview again.</p>
          <ul className="mt-1 list-disc pl-5 text-base">
            {parsed.flagged.map((entry, index) => <li key={index}>{entry.line} {entry.hole ? `(in hole ${entry.hole})` : ''}</li>)}
          </ul>
        </div>
      )}
      <ul className="divide-y">
        {rows.map((row) => (
          <li key={row.hole} className="space-y-1 py-3">
            <p className="flex justify-between gap-2 text-base">
              <span className="font-semibold">Hole {row.hole}</span>
              <span className={row.status === 'none' ? 'text-gray-600' : 'font-medium text-emerald-800'}>{STATUS[row.status]}</span>
            </p>
            {row.incoming && <p className="whitespace-pre-wrap text-base">{row.incoming}</p>}
            {row.status === 'changed' && (
              <>
                <p className="text-sm font-medium text-gray-600">Saved now</p>
                <p className="whitespace-pre-wrap text-base text-gray-600">{row.saved}</p>
                <div className="grid grid-cols-3 gap-2" role="group" aria-label={`Hole ${row.hole} note`}>
                  {CHOICES.map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={row.choice === value}
                      className={`min-h-[44px] rounded-lg border px-1 text-sm ${row.choice === value ? 'border-emerald-800 bg-emerald-800 text-white' : 'bg-white'}`}
                      onClick={() => setChoices((current) => ({ ...current, [row.hole]: value }))}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </>
            )}
            {row.save && row.over > 0 && <p className="text-sm text-red-700" role="alert">{row.over} characters over the limit of {MAX_NOTE_LENGTH.toLocaleString()}. Shorten it under Edit text.</p>}
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="min-h-[52px] w-full rounded-xl bg-emerald-800 px-3 text-lg font-semibold text-white disabled:opacity-50"
        disabled={saving || !toSave.length || tooLong.length > 0}
        onClick={save}
      >
        {saving ? 'Saving…' : toSave.length ? `Save ${toSave.length} ${toSave.length === 1 ? 'hole' : 'holes'}` : 'Nothing to save'}
      </button>
    </div>
  )
}
