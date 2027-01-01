import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { courseChoices } from '../courses'
import { HERITAGE_COURSE_NAME } from '../heritage'
import { defaultSetupPlayers } from '../roundDefaults'
import { todayLocal } from '../rounds'
import { entriesFromLedger, entryAmounts, entryProblem, lastAmount } from '../settleEntry'

const inputClass = 'mt-1 w-full border rounded-lg px-3 py-2 min-h-[44px] text-base'
const OTHER = 'other'

// What each player won or lost, typed in with no hole scores. With a round, it changes that one.
export default function SettleEntry({ round = null, onSaved, onCancel }) {
  const [roundId] = useState(() => round?.id || crypto.randomUUID()) // kept, so a second try can't save it twice
  const [playedOn, setPlayedOn] = useState(round?.played_on || todayLocal)
  const [course, setCourse] = useState(round ? round.course || '' : HERITAGE_COURSE_NAME)
  const [otherCourse, setOtherCourse] = useState(null) // the name being typed, once Another course is picked
  const [courses, setCourses] = useState([])
  const [players, setPlayers] = useState([])
  const [entries, setEntries] = useState(null)
  const [message, setMessage] = useState(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      const [courseRows, playerRows, ledger] = await Promise.all([
        supabase.from('courses').select('name').order('name'),
        supabase.rpc('list_players'),
        round
          ? supabase.from('points_ledger').select('player_id, points, profiles(display_name)').eq('round_id', round.id)
          : { data: null, error: null }
      ])
      if (cancelled) return
      const error = playerRows.error || ledger.error
      if (error) return setMessage(`The players did not load: ${error.message}`)
      setCourses((courseRows.data || []).map((row) => row.name))
      setPlayers(playerRows.data || [])
      setEntries(round
        ? entriesFromLedger(ledger.data)
        : defaultSetupPlayers(playerRows.data || [])
          .filter((slot) => slot.playerId)
          .map((slot) => ({ playerId: slot.playerId, name: slot.name, side: '', amount: '' })))
      return undefined
    }
    load()
    return () => {
      cancelled = true
    }
  }, [round?.id])

  const title = round ? 'Change settle up' : 'Enter a settle up'
  const heading = (
    <div className="flex items-center justify-between gap-2">
      <h3 className="text-lg font-bold">{title}</h3>
      <button type="button" onClick={onCancel} className="min-h-[44px] px-3 text-base text-blue-700">Cancel</button>
    </div>
  )

  if (!entries) {
    return (
      <div className="space-y-4">
        {heading}
        {message
          ? <p className="text-sm text-red-700" role="alert">{message}</p>
          : <p className="text-sm text-gray-600">Loading players…</p>}
      </div>
    )
  }

  const choices = courseChoices(courses)
  const listed = course === '' || choices.includes(course) ? choices : [course, ...choices]
  const last = lastAmount(entries)
  const available = players.filter((player) => !entries.some((entry) => entry.playerId === player.id))

  const update = (playerId, updates) => {
    setMessage(null)
    setEntries((current) => current.map((entry) => (entry.playerId === playerId ? { ...entry, ...updates } : entry)))
  }

  const save = async (event) => {
    event.preventDefault()
    const courseName = (otherCourse ?? course).trim()
    if (!playedOn) return setMessage('Choose a date.')
    if (!courseName) return setMessage('Choose a course.')
    const problem = entryProblem(entries)
    if (problem) return setMessage(problem)
    setMessage(null)
    setSaving(true)
    const { data, error } = await supabase.rpc('save_settle_up', {
      p_round: roundId,
      p_played_on: playedOn,
      p_course: courseName,
      p_amounts: entryAmounts(entries)
    })
    setSaving(false)
    if (error || !data?.length) return setMessage(`The settle up was not saved: ${error?.message || 'try again.'}`)
    return onSaved(data[0])
  }

  const sideButton = (entry, side, label) => {
    const selected = entry.side === side
    const on = side === 'won' ? 'bg-emerald-800 border-emerald-800 text-white' : 'bg-red-700 border-red-700 text-white'
    return (
      <button
        type="button"
        aria-pressed={selected}
        aria-label={`${entry.name} ${label.toLowerCase()}`}
        onClick={() => update(entry.playerId, { side })}
        className={`min-h-[44px] rounded-lg border px-3 text-base ${selected ? on : 'bg-white'}`}
      >
        {label}
      </button>
    )
  }

  return (
    <form className="space-y-4" onSubmit={save} noValidate>
      {heading}
      <p className="text-sm text-gray-600">Just the money, with no hole scores. It counts in the season totals like any other round.</p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block text-sm font-medium">
          Date
          <input className={inputClass} type="date" value={playedOn} onChange={(e) => setPlayedOn(e.target.value)} />
        </label>
        <label className="block text-sm font-medium">
          Course
          <select
            className={inputClass}
            value={otherCourse === null ? course : OTHER}
            onChange={(e) => {
              setOtherCourse(e.target.value === OTHER ? '' : null)
              if (e.target.value !== OTHER) setCourse(e.target.value)
            }}
          >
            {course === '' && <option value="">Choose…</option>}
            {listed.map((name) => <option key={name} value={name}>{name}</option>)}
            <option value={OTHER}>Another course…</option>
          </select>
        </label>
        {otherCourse !== null && (
          <label className="block text-sm font-medium">
            Course name
            <input className={inputClass} type="text" value={otherCourse} onChange={(e) => setOtherCourse(e.target.value)} />
          </label>
        )}
      </div>

      <ul className="space-y-2">
        {entries.map((entry) => (
          <li key={entry.playerId} className="rounded-2xl border p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="min-w-0 font-semibold leading-tight">{entry.name}</p>
              <button
                type="button"
                aria-label={`Take ${entry.name} off`}
                className="min-h-[44px] shrink-0 px-2 text-sm text-blue-700"
                onClick={() => {
                  setMessage(null)
                  setEntries((current) => current.filter((row) => row.playerId !== entry.playerId))
                }}
              >
                Not playing
              </button>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex shrink-0 gap-1" role="group" aria-label={`${entry.name} won or lost`}>
                {sideButton(entry, 'won', 'Won')}
                {sideButton(entry, 'lost', 'Lost')}
              </div>
              <span className="ml-auto text-base" aria-hidden="true">$</span>
              <input
                className="w-24 min-h-[44px] rounded-lg border px-3 text-base tabular-nums"
                inputMode="decimal"
                autoComplete="off"
                aria-label={`Dollars for ${entry.name}`}
                value={entry.amount}
                onFocus={(e) => e.target.select()}
                onChange={(e) => update(entry.playerId, { amount: e.target.value })}
              />
            </div>
            {last?.playerId === entry.playerId && (
              <button type="button" className="min-h-[44px] text-sm text-blue-700" onClick={() => update(entry.playerId, last)}>
                {last.side ? `Fill in the rest: ${last.side} $${last.amount}` : 'Fill in the rest: broke even'}
              </button>
            )}
          </li>
        ))}
      </ul>

      {available.length > 0 && (
        <label className="block text-sm font-medium">
          Add another player
          <select
            className={inputClass}
            value=""
            onChange={(e) => {
              const player = players.find((row) => row.id === e.target.value)
              setMessage(null)
              if (player) setEntries([...entries, { playerId: player.id, name: player.display_name, side: '', amount: '' }])
            }}
          >
            <option value="">Choose a player…</option>
            {available.map((player) => <option key={player.id} value={player.id}>{player.display_name}</option>)}
          </select>
        </label>
      )}

      {message && <p className="text-base text-red-700" role="alert">{message}</p>}

      <button type="submit" disabled={saving} className="w-full min-h-[52px] bg-emerald-800 text-white rounded-xl px-3 py-3 text-lg font-semibold disabled:opacity-50">
        {saving ? 'Saving…' : 'Save settle up'}
      </button>
    </form>
  )
}
