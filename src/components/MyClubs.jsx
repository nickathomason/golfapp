import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { supabase } from '../supabaseClient'
import { withUnsent } from '../offlineQueue'
import { fetchAllRows } from '../seasonStats'
import { MAX_CLUBS, MIN_SHOTS, STARTER_CLUBS, bagProblem, clubDistances, isPutter } from '../shots'
import { useBag } from '../useShots'

const plain = 'min-h-[44px] rounded-lg border px-4 text-base disabled:opacity-40'
const small = 'min-h-[44px] min-w-[44px] rounded-lg border text-lg disabled:opacity-30'
let nextKey = 0
const editRow = (club = '', carry = '', original = null) => ({ key: (nextKey += 1), club, carry, original })

function useMyShots(playerId, queue) {
  const [loaded, setLoaded] = useState([])
  const [failed, setFailed] = useState(false)
  const [version, setVersion] = useState(0)
  const unsent = useSyncExternalStore(queue.subscribe, queue.getSnapshot)
  useEffect(() => {
    let cancelled = false
    fetchAllRows((from, to) => supabase.from('shots').select('*').eq('player_id', playerId).order('id').range(from, to))
      .then(({ data, error }) => {
        if (cancelled) return
        setFailed(Boolean(error))
        if (data) setLoaded(data)
      })
    return () => {
      cancelled = true
    }
  }, [playerId, version])
  const shots = useMemo(() => withUnsent(loaded, unsent.rows), [loaded, unsent.rows])
  return { shots, failed, unsent: unsent.rows, reload: () => setVersion((count) => count + 1) }
}

function Measured({ club, distance }) {
  if (isPutter(club)) return null
  if (!distance || distance.middle == null) {
    return <p className="text-sm text-gray-600">Measured: {distance?.count || 0} of {MIN_SHOTS} shots</p>
  }
  return (
    <p className="text-base">
      <span className="font-semibold">{distance.middle} yds total</span>
      <span className="text-sm text-gray-600">, usually {distance.low} to {distance.high} ({distance.count} shots)</span>
    </p>
  )
}

// The player's own bag: what they type as carry, beside what their marked shots measured as total
export default function MyClubs({ playerId, queue }) {
  const { clubs, error, load } = useBag(playerId)
  const { shots, failed, unsent, reload } = useMyShots(playerId, queue)
  const distances = useMemo(() => clubDistances(shots), [shots])
  const [rows, setRows] = useState(null) // the bag while it is being edited
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState(null)

  // Without a list to show, there is nothing to offer yet: no signal, or no tables
  if (!clubs) return null

  const names = clubs.map((row) => row.club)
  const others = Object.keys(distances).filter((club) => !names.includes(club))
  const change = (key, updates) => setRows((current) => current.map((row) => (row.key === key ? { ...row, ...updates } : row)))
  const swap = (index, by) => setRows((current) => {
    const next = [...current]
    ;[next[index], next[index + by]] = [next[index + by], next[index]]
    return next
  })

  const save = async () => {
    const problem = bagProblem(rows, names)
    if (problem) return setMessage({ error: true, text: problem })
    setSaving(true)
    setMessage(null)
    const bag = rows.map((row, sort) => ({
      player_id: playerId, club: row.club.trim(), sort, carry_yards: row.carry === '' ? null : Number(row.carry)
    }))
    const kept = bag.map((row) => row.club)
    const renamed = rows.filter((row) => row.original && row.original !== row.club.trim())
    const steps = [
      // New names go in before old ones come out, so a dropped connection cannot empty the bag
      () => bag.length && supabase.from('player_clubs').upsert(bag, { onConflict: 'player_id,club' }),
      ...renamed.map((row) => () => (
        supabase.from('shots').update({ club: row.club.trim() }).eq('player_id', playerId).eq('club', row.original)
      )),
      ...names.filter((club) => !kept.includes(club)).map((club) => () => (
        supabase.from('player_clubs').delete().eq('player_id', playerId).eq('club', club)
      ))
    ]
    for (const step of steps) {
      const result = await step()
      if (result?.error) {
        setSaving(false)
        return setMessage({ error: true, text: `Your clubs were not saved: ${result.error.message}. Try again.` })
      }
    }
    for (const row of renamed) {
      for (const [id, shot] of Object.entries(unsent)) {
        if (shot?.club === row.original) queue.put(id, { ...shot, club: row.club.trim() })
      }
    }
    await load()
    reload()
    setSaving(false)
    setRows(null)
    return setMessage({ text: 'Clubs saved.' })
  }

  const edit = (next) => {
    setMessage(null)
    setRows(next)
  }

  return (
    <div className="mt-4 space-y-3 rounded-2xl bg-white p-4 shadow">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl font-bold">My clubs</h2>
        {!rows && clubs.length > 0 && (
          <button type="button" className="min-h-[44px] px-2 text-base text-blue-700" onClick={() => edit(clubs.map((row) => editRow(row.club, String(row.carry_yards ?? ''), row.club)))}>
            Edit
          </button>
        )}
      </div>
      {message && <p className={`text-base ${message.error ? 'text-red-700' : 'text-emerald-800'}`} role={message.error ? 'alert' : 'status'}>{message.text}</p>}
      {(error || failed) && !rows && <p className="text-sm text-amber-800" role="status">Your latest clubs and shots could not be loaded.</p>}

      {rows ? (
        <>
          <p className="text-sm text-gray-600">Carry is optional: how far you think the ball flies, in yards.</p>
          <ul className="space-y-3">
            {rows.map((row, index) => {
              const name = row.club || 'new club'
              return (
                <li key={row.key} className="space-y-1 border-b pb-3">
                  <div className="flex gap-2">
                    <input
                      className="min-h-[44px] min-w-0 flex-1 rounded-lg border px-3 text-base read-only:bg-gray-100"
                      aria-label={`Club ${index + 1} name`}
                      maxLength={20}
                      autoComplete="off"
                      readOnly={isPutter(row.original)}
                      value={row.club}
                      onChange={(event) => change(row.key, { club: event.target.value })}
                    />
                    {!isPutter(row.club) && (
                      <input
                        className="min-h-[44px] w-24 rounded-lg border px-3 text-base"
                        aria-label={`${name} carry in yards`}
                        placeholder="Carry"
                        inputMode="numeric"
                        autoComplete="off"
                        value={row.carry}
                        onChange={(event) => change(row.key, { carry: event.target.value.trim() })}
                      />
                    )}
                  </div>
                  <div className="flex gap-2">
                    <button type="button" className={small} aria-label={`Move ${name} up`} disabled={index === 0} onClick={() => swap(index, -1)}>↑</button>
                    <button type="button" className={small} aria-label={`Move ${name} down`} disabled={index === rows.length - 1} onClick={() => swap(index, 1)}>↓</button>
                    <button type="button" className="min-h-[44px] px-3 text-base text-red-700" aria-label={`Remove ${name}`} onClick={() => setRows(rows.filter((entry) => entry.key !== row.key))}>Remove</button>
                  </div>
                </li>
              )
            })}
          </ul>
          <button type="button" className={plain} disabled={rows.length >= MAX_CLUBS} onClick={() => setRows([...rows, editRow()])}>Add a club</button>
          <div className="flex gap-2">
            <button type="button" className="min-h-[44px] flex-1 rounded-lg bg-emerald-800 px-4 text-base font-semibold text-white disabled:opacity-50" disabled={saving} onClick={save}>
              {saving ? 'Saving…' : 'Save clubs'}
            </button>
            <button type="button" className={plain} disabled={saving} onClick={() => edit(null)}>Cancel</button>
          </div>
        </>
      ) : clubs.length === 0 ? (
        <>
          <p className="text-base text-gray-700">List your clubs to pick from when you mark a shot, and to see how far each one goes.</p>
          <button type="button" className={plain} onClick={() => edit(STARTER_CLUBS.map((club) => editRow(club)))}>Start with a standard set</button>
        </>
      ) : (
        <>
          <ul className="divide-y">
            {clubs.map((row) => (
              <li key={row.club} className="py-2">
                <p className="flex justify-between gap-2 text-base">
                  <span className="font-medium">{row.club}</span>
                  {row.carry_yards != null && <span className="text-gray-700">{row.carry_yards} yds carry, typed in</span>}
                </p>
                <Measured club={row.club} distance={distances[row.club]} />
              </li>
            ))}
            {others.map((club) => (
              <li key={club} className="py-2">
                <p className="text-base font-medium">{club} <span className="font-normal text-gray-600">(not in your bag)</span></p>
                <Measured club={club} distance={distances[club]} />
              </li>
            ))}
          </ul>
          <p className="text-sm text-gray-600">
            Total is where the ball finished, roll included, from full shots you marked with good GPS. Phone GPS can be 5 to 10 yards off at each end. Only you can see this.
          </p>
        </>
      )}
    </div>
  )
}
