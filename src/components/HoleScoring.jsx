import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../supabaseClient'
import { HERITAGE_HOLES, isHeritageCourse, yardsForTee } from '../heritage'
import { loadHeritageHoles } from '../loadHeritageHoles'
import { DRIVE_RESULTS } from '../roundDefaults'

function emptyDraft() {
  return { strokes: '', putts: '', drive_result: '', first_putt_feet: '', note: '' }
}

function draftFromRow(row) {
  if (!row) return emptyDraft()
  return {
    strokes: row.strokes == null ? '' : String(row.strokes),
    putts: row.putts == null ? '' : String(row.putts),
    drive_result: row.drive_result || '',
    first_putt_feet: row.first_putt_feet == null ? '' : String(row.first_putt_feet),
    note: row.note || ''
  }
}

export default function HoleScoring({ round, me, canManage, onPhaseChange }) {
  const [players, setPlayers] = useState([])
  const [holes, setHoles] = useState(HERITAGE_HOLES)
  const [scores, setScores] = useState([])
  const [holeNumber, setHoleNumber] = useState(1)
  const [activePlayerId, setActivePlayerId] = useState(me?.id || '')
  const [draft, setDraft] = useState(emptyDraft())
  const [message, setMessage] = useState(null)
  const [saving, setSaving] = useState(false)

  const load = async () => {
    const [{ data: playerRows, error: playerError }, { data: scoreRows, error: scoreError }] = await Promise.all([
      supabase
        .from('round_players')
        .select('player_id, team, tee_set, playing_handicap, ghin_index, profiles(display_name)')
        .eq('round_id', round.id),
      supabase
        .from('scores')
        .select('player_id, hole, strokes, putts, drive_result, first_putt_feet, note')
        .eq('round_id', round.id)
    ])
    if (playerError || scoreError) {
      setMessage(playerError?.message || scoreError?.message)
      return
    }
    const nextPlayers = (playerRows || [])
      .map((row) => ({
        player_id: row.player_id,
        name: row.profiles?.display_name || 'Player',
        team: row.team,
        tee: row.tee_set || round.tee_set,
        playingHandicap: row.playing_handicap,
        ghinIndex: row.ghin_index
      }))
      .sort((a, b) => a.name.localeCompare(b.name))
    setPlayers(nextPlayers)
    setScores(scoreRows || [])
    if (isHeritageCourse(round.course)) setHoles(await loadHeritageHoles())
    const preferred = nextPlayers.find((player) => player.player_id === me?.id) || nextPlayers[0]
    setActivePlayerId((current) => current || preferred?.player_id || '')
  }

  useEffect(() => {
    load()
  }, [round.id])

  const activePlayer = players.find((player) => player.player_id === activePlayerId) || players[0]
  const hole = holes.find((row) => row.hole === holeNumber) || holes[0]
  const canEdit = Boolean(activePlayer && me && (canManage || activePlayer.player_id === me.id))

  useEffect(() => {
    if (!activePlayer) return
    const row = scores.find((score) => score.player_id === activePlayer.player_id && score.hole === holeNumber)
    setDraft(draftFromRow(row))
  }, [activePlayer?.player_id, holeNumber, scores])

  const yards = yardsForTee(hole, activePlayer?.tee)
  const scoredCount = useMemo(() => {
    return players.filter((player) => scores.some((score) => score.player_id === player.player_id && score.hole === holeNumber && score.strokes)).length
  }, [players, scores, holeNumber])

  const saveHole = async () => {
    if (!activePlayer || !canEdit) return false
    const strokes = draft.strokes === '' ? null : Number(draft.strokes)
    if (!Number.isInteger(strokes) || strokes < 1 || strokes > 20) {
      setMessage('Enter a score from 1 to 20.')
      return false
    }
    const putts = draft.putts === '' ? null : Number(draft.putts)
    const firstPutt = draft.first_putt_feet === '' ? null : Number(draft.first_putt_feet)
    if (putts != null && (!Number.isInteger(putts) || putts < 0 || putts > 10)) {
      setMessage('Putts must be a whole number from 0 to 10.')
      return false
    }
    if (firstPutt != null && (!Number.isInteger(firstPutt) || firstPutt < 0 || firstPutt > 150)) {
      setMessage('First putt distance must be a whole number of feet.')
      return false
    }

    setSaving(true)
    setMessage(null)
    const { error } = await supabase.from('scores').upsert({
      round_id: round.id,
      player_id: activePlayer.player_id,
      hole: holeNumber,
      strokes,
      putts,
      drive_result: draft.drive_result || null,
      first_putt_feet: firstPutt,
      note: draft.note.trim() || null
    }, { onConflict: 'round_id,player_id,hole' })
    setSaving(false)
    if (error) {
      setMessage(error.message)
      return false
    }
    await load()
    return true
  }

  const goToHole = async (nextHole) => {
    if (canEdit && draft.strokes !== '') {
      const saved = await saveHole()
      if (!saved) return
    }
    setHoleNumber(nextHole)
  }

  const finishScoring = async () => {
    if (canEdit && draft.strokes !== '') {
      const saved = await saveHole()
      if (!saved) return
    }
    if (!canManage) {
      setMessage('The round manager moves the group to score confirmation.')
      return
    }
    const { error } = await supabase.from('rounds').update({ phase: 'confirm' }).eq('id', round.id)
    if (error) {
      setMessage(error.message)
      return
    }
    onPhaseChange('confirm')
  }

  if (!players.length) {
    return <p className="text-sm text-gray-600">Loading hole scoring…</p>
  }

  return (
    <section className="space-y-4">
      <div className="rounded-2xl bg-emerald-900 text-white p-4">
        <div className="flex items-center justify-between gap-2">
          <button type="button" className="min-h-[44px] min-w-[44px] text-2xl" disabled={holeNumber === 1} onClick={() => goToHole(holeNumber - 1)} aria-label="Previous hole">‹</button>
          <div className="text-center">
            <p className="text-2xl font-bold">Hole {holeNumber}</p>
            <p className="text-sm">Par {hole?.par} · {yards ? `${yards} yds` : 'Yards —'} · Hdcp {hole?.strokeIndex}</p>
          </div>
          <button type="button" className="min-h-[44px] min-w-[44px] text-2xl" disabled={holeNumber === 18} onClick={() => goToHole(holeNumber + 1)} aria-label="Next hole">›</button>
        </div>
        <p className="mt-2 text-center text-sm">{scoredCount} of {players.length} scores entered</p>
      </div>

      {message && <p className="text-sm text-red-700" role="alert">{message}</p>}

      <div className="flex flex-wrap gap-2">
        {players.map((player) => (
          <button
            key={player.player_id}
            type="button"
            onClick={() => setActivePlayerId(player.player_id)}
            className={`min-h-[44px] px-3 py-2 rounded-lg text-base ${activePlayer?.player_id === player.player_id ? 'bg-black text-white' : 'bg-white border'}`}
          >
            {player.name}
          </button>
        ))}
      </div>

      {activePlayer && (
        <div className="space-y-3">
          <p className="text-sm text-gray-600">
            {activePlayer.name} · {activePlayer.tee || 'Tee'} tees
            {activePlayer.playingHandicap != null ? ` · Round HCP ${activePlayer.playingHandicap}` : ''}
            {activePlayer.team ? ` · Team ${activePlayer.team}` : ''}
          </p>

          <label className="block text-sm font-medium">
            Score
            <input className="mt-1 w-full border rounded-lg px-3 py-2 min-h-[44px] text-base" inputMode="numeric" value={draft.strokes} disabled={!canEdit} onChange={(e) => setDraft({ ...draft, strokes: e.target.value })} />
          </label>
          <label className="block text-sm font-medium">
            Putts
            <input className="mt-1 w-full border rounded-lg px-3 py-2 min-h-[44px] text-base" inputMode="numeric" value={draft.putts} disabled={!canEdit} onChange={(e) => setDraft({ ...draft, putts: e.target.value })} />
          </label>

          <fieldset>
            <legend className="text-sm font-medium mb-2">Tee shot</legend>
            <div className="grid grid-cols-3 gap-2">
              {DRIVE_RESULTS.map((result) => (
                <button
                  key={result}
                  type="button"
                  disabled={!canEdit}
                  onClick={() => setDraft({ ...draft, drive_result: result })}
                  className={`min-h-[44px] rounded-lg border px-2 py-2 text-base ${draft.drive_result === result ? 'bg-black text-white' : 'bg-white'}`}
                >
                  {result}
                </button>
              ))}
            </div>
          </fieldset>

          <label className="block text-sm font-medium">
            First putt distance (feet)
            <input className="mt-1 w-full border rounded-lg px-3 py-2 min-h-[44px] text-base" inputMode="numeric" value={draft.first_putt_feet} disabled={!canEdit} onChange={(e) => setDraft({ ...draft, first_putt_feet: e.target.value })} />
          </label>
          <label className="block text-sm font-medium">
            Note
            <textarea className="mt-1 w-full border rounded-lg px-3 py-2 text-base min-h-[88px]" value={draft.note} disabled={!canEdit} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
          </label>

          {!canEdit && <p className="text-sm text-gray-600">You can enter your own hole. The round manager can enter anyone’s.</p>}

          <button type="button" onClick={saveHole} disabled={!canEdit || saving} className="w-full min-h-[44px] bg-black text-white rounded-lg px-3 py-2 text-base disabled:opacity-50">
            {saving ? 'Saving…' : 'Save hole'}
          </button>
        </div>
      )}

      <div className="flex gap-2">
        <button type="button" className="flex-1 min-h-[44px] border rounded-lg px-3 py-2 text-base" disabled={holeNumber === 1} onClick={() => goToHole(holeNumber - 1)}>Previous hole</button>
        {holeNumber < 18 ? (
          <button type="button" className="flex-1 min-h-[44px] bg-blue-600 text-white rounded-lg px-3 py-2 text-base" onClick={() => goToHole(holeNumber + 1)}>Next hole</button>
        ) : (
          <button type="button" className="flex-1 min-h-[44px] bg-blue-600 text-white rounded-lg px-3 py-2 text-base" onClick={finishScoring}>Finish scoring</button>
        )}
      </div>
    </section>
  )
}
