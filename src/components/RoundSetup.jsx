import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../supabaseClient'
import { HERITAGE_COURSE_NAME, isHeritageCourse, teeOptionsForCourse } from '../heritage'
import { defaultSetupPlayers } from '../roundDefaults'

const todayLocal = () => {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export default function RoundSetup({ me, onCreated, onCancel }) {
  const [step, setStep] = useState(1)
  const [playedOn, setPlayedOn] = useState(todayLocal)
  const [course, setCourse] = useState(HERITAGE_COURSE_NAME)
  const [courses, setCourses] = useState([])
  const [players, setPlayers] = useState([])
  const [slots, setSlots] = useState([])
  const [message, setMessage] = useState(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const load = async () => {
      const [{ data: courseRows }, { data: playerRows, error }] = await Promise.all([
        supabase.from('courses').select('id, name').order('name'),
        supabase.rpc('list_players')
      ])
      if (error) {
        setMessage(error.message)
        return
      }
      const nextCourses = courseRows || []
      setCourses(nextCourses)
      if (!nextCourses.some((row) => isHeritageCourse(row.name))) {
        setCourse(nextCourses[0]?.name || HERITAGE_COURSE_NAME)
      }
      setPlayers(playerRows || [])
      setSlots(defaultSetupPlayers(playerRows || []))
    }
    load()
  }, [])

  const teeOptions = teeOptionsForCourse(course)
  const selectedSlots = slots.filter((slot) => slot.playerId)
  const missingDefaults = slots.filter((slot) => slot.missing)

  const updateSlot = (key, updates) => {
    setSlots((current) => current.map((slot) => (slot.key === key ? { ...slot, ...updates } : slot)))
  }

  const teamsReady = useMemo(() => {
    if (selectedSlots.length < 2) return false
    const teams = new Set(selectedSlots.map((slot) => slot.team))
    return selectedSlots.every((slot) => slot.team === '1' || slot.team === '2') && teams.size === 2
  }, [selectedSlots])

  const startRound = async () => {
    setMessage(null)
    if (!playedOn || !course) return setMessage('Choose a date and course.')
    if (selectedSlots.length < 2) return setMessage('Add at least two players.')
    if (!teamsReady) return setMessage('Put every player on team 1 or team 2.')
    if (selectedSlots.some((slot) => !slot.tee)) return setMessage('Choose a tee for every player.')

    setSaving(true)
    const teeSet = new Set(selectedSlots.map((slot) => slot.tee)).size === 1 ? selectedSlots[0].tee : 'Mixed'
    const { data: round, error } = await supabase
      .from('rounds')
      .insert({
        played_on: playedOn,
        course,
        tee_set: teeSet,
        created_by: me.id,
        phase: 'scoring'
      })
      .select('*')
      .single()

    if (error) {
      setSaving(false)
      setMessage(error.message)
      return
    }

    const { error: playerError } = await supabase.from('round_players').insert(
      selectedSlots.map((slot) => ({
        round_id: round.id,
        player_id: slot.playerId,
        team: Number(slot.team),
        tee_set: slot.tee,
        playing_handicap: slot.playingHandicap === '' ? null : Number(slot.playingHandicap),
        ghin_index: slot.ghinIndex === '' ? null : Number(slot.ghinIndex),
        score_confirmed: false
      }))
    )

    setSaving(false)
    if (playerError) {
      setMessage(playerError.message)
      return
    }
    onCreated(round)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-bold">Round setup</h3>
        <button type="button" onClick={onCancel} className="min-h-[44px] px-3 text-base text-gray-700">Cancel</button>
      </div>
      <p className="text-sm text-gray-600">Step {step} of 3</p>
      {message && <p className="text-sm text-red-700" role="alert">{message}</p>}

      {step === 1 && (
        <div className="space-y-3">
          <label className="block text-sm font-medium">
            Date
            <input className="mt-1 w-full border rounded-lg px-3 py-2 min-h-[44px] text-base" type="date" value={playedOn} onChange={(e) => setPlayedOn(e.target.value)} />
          </label>
          <label className="block text-sm font-medium">
            Course
            <select className="mt-1 w-full border rounded-lg px-3 py-2 min-h-[44px] text-base" value={course} onChange={(e) => setCourse(e.target.value)}>
              {!courses.some((row) => row.name === course) && <option value={course}>{course}</option>}
              {courses.map((row) => <option key={row.id} value={row.name}>{row.name}</option>)}
            </select>
          </label>
          <button type="button" onClick={() => setStep(2)} className="w-full min-h-[44px] bg-black text-white rounded-lg px-3 py-2 text-base">Next: players</button>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-3">
          {missingDefaults.length > 0 && (
            <p className="text-sm text-gray-700">
              These regular players were not found: {missingDefaults.map((slot) => slot.name).join(', ')}. Choose the matching profile, or leave that spot empty.
            </p>
          )}
          {slots.map((slot) => (
            <div key={slot.key} className="border rounded-lg p-3 space-y-2">
              <label className="block text-sm font-medium">
                {slot.name}
                <select
                  className="mt-1 w-full border rounded-lg px-3 py-2 min-h-[44px] text-base"
                  value={slot.playerId}
                  onChange={(e) => updateSlot(slot.key, { playerId: e.target.value, missing: false })}
                >
                  <option value="">Not playing</option>
                  {players.map((player) => (
                    <option key={player.id} value={player.id}>{player.display_name}</option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-3 gap-2">
                <label className="block text-sm">
                  Tee
                  <select className="mt-1 w-full border rounded-lg px-2 py-2 min-h-[44px] text-base" value={slot.tee} onChange={(e) => updateSlot(slot.key, { tee: e.target.value })}>
                    {teeOptions.map((tee) => <option key={tee} value={tee}>{tee}</option>)}
                  </select>
                </label>
                <label className="block text-sm">
                  Round HCP
                  <input className="mt-1 w-full border rounded-lg px-2 py-2 min-h-[44px] text-base" inputMode="decimal" value={slot.playingHandicap} onChange={(e) => updateSlot(slot.key, { playingHandicap: e.target.value })} />
                </label>
                <label className="block text-sm">
                  GHIN
                  <input className="mt-1 w-full border rounded-lg px-2 py-2 min-h-[44px] text-base" inputMode="decimal" value={slot.ghinIndex} onChange={(e) => updateSlot(slot.key, { ghinIndex: e.target.value })} />
                </label>
              </div>
            </div>
          ))}
          <div className="flex gap-2">
            <button type="button" onClick={() => setStep(1)} className="flex-1 min-h-[44px] border rounded-lg px-3 py-2 text-base">Back</button>
            <button type="button" onClick={() => setStep(3)} className="flex-1 min-h-[44px] bg-black text-white rounded-lg px-3 py-2 text-base">Next: teams</button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-3">
          <p className="text-sm text-gray-600">Assign teams after the tee flip. There is no default pairing.</p>
          {selectedSlots.map((slot) => (
            <label key={slot.key} className="flex items-center justify-between gap-2 border rounded-lg p-3">
              <span className="font-medium">{players.find((player) => player.id === slot.playerId)?.display_name || slot.name}</span>
              <select className="border rounded-lg px-3 py-2 min-h-[44px] text-base" value={slot.team} onChange={(e) => updateSlot(slot.key, { team: e.target.value })}>
                <option value="">Team</option>
                <option value="1">Team 1</option>
                <option value="2">Team 2</option>
              </select>
            </label>
          ))}
          <div className="flex gap-2">
            <button type="button" onClick={() => setStep(2)} className="flex-1 min-h-[44px] border rounded-lg px-3 py-2 text-base">Back</button>
            <button type="button" onClick={startRound} disabled={saving} className="flex-1 min-h-[44px] bg-black text-white rounded-lg px-3 py-2 text-base disabled:opacity-50">
              {saving ? 'Starting…' : 'Start scoring'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
