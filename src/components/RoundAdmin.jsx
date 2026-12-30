import { useState, useEffect } from 'react'
import { supabase } from '../supabaseClient'
import { betAmountOf } from '../bets'
import { CATEGORY_ORDER, getCategoryLabel } from '../categories'
import { courseHandicap } from '../handicap'
import { formatBet } from '../money'
import { COURSE_NAMES, courseCard, guestTee, teeOptionsForCourse } from '../courses'
import AdviceSwitch from './AdviceSwitch'
import HandicapHint from './HandicapHint'

const inputClass = 'mt-1 w-full border rounded-lg px-3 py-2 min-h-[44px] text-base'
const cardClass = 'rounded-2xl border p-3 space-y-3'

export default function RoundAdmin({ round, onRoundUpdated }) {
  const [allGolfers, setAllGolfers] = useState([])
  const [players, setPlayers] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState(null)
  const [removing, setRemoving] = useState(null)
  const [details, setDetails] = useState({
    course: round.course || '',
    tee_set: round.tee_set || '',
    played_on: round.played_on
  })
  const detailsChanged = details.course !== (round.course || '')
    || details.tee_set !== (round.tee_set || '')
    || details.played_on !== round.played_on

  const fail = (what, error) => setMessage({ error: true, text: `${what}: ${error.message}` })

  const loadPlayers = async () => {
    const { data, error } = await supabase
      .from('round_players')
      .select('player_id, team, tee_set, playing_handicap, ghin_index, profiles(display_name)')
      .eq('round_id', round.id)
    if (error) return fail('The players did not load', error)
    const sorted = (data || []).slice().sort((a, b) =>
      (a.profiles?.display_name || '').localeCompare(b.profiles?.display_name || ''))
    setPlayers(sorted.map((row) => ({ ...row, handicapText: row.playing_handicap == null ? '' : String(row.playing_handicap) })))
    return undefined
  }

  const loadCategories = async () => {
    const { data, error } = await supabase
      .from('round_categories')
      .select('*')
      .eq('round_id', round.id)
    if (error) return fail('The bets did not load', error)
    const position = (row) => CATEGORY_ORDER.indexOf(row.category)
    setCategories((data || []).slice().sort((a, b) => position(a) - position(b)))
    return undefined
  }

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      const { data, error } = await supabase.rpc('list_players')
      if (cancelled) return
      if (error) fail('The player list did not load', error)
      else setAllGolfers(data || [])
      await Promise.all([loadPlayers(), loadCategories()])
      if (!cancelled) setLoading(false)
    }
    load()
    return () => {
      cancelled = true
    }
  }, [round.id])

  const toggleCategory = async (category, currentActive) => {
    setMessage(null)
    const { error } = await supabase
      .from('round_categories')
      .update({ active: !currentActive })
      .eq('round_id', round.id)
      .eq('category', category)
    if (error) return fail('The bet was not changed', error)
    return loadCategories()
  }

  const addPlayer = async (golferId) => {
    const golfer = allGolfers.find((row) => row.id === golferId)
    if (!golfer) return undefined
    setMessage(null)
    const { error } = await supabase.from('round_players').insert({
      round_id: round.id,
      player_id: golferId,
      tee_set: guestTee(round.course),
      ghin_index: golfer.handicap_index ?? null,
      playing_handicap: courseHandicap(golfer.handicap_index, guestTee(round.course), round.course),
      score_confirmed: false
    })
    if (error) return fail(`${golfer.display_name} was not added`, error)
    return loadPlayers()
  }

  const removePlayer = async (player) => {
    setMessage(null)
    setRemoving(null)
    const { error } = await supabase
      .from('round_players')
      .delete()
      .eq('round_id', round.id)
      .eq('player_id', player.player_id)
    if (error) return fail(`${player.profiles?.display_name || 'The player'} was not removed`, error)
    return loadPlayers()
  }

  const updatePlayer = async (player, updates) => {
    setMessage(null)
    setPlayers((current) => current.map((row) => (row.player_id === player.player_id ? { ...row, ...updates } : row)))
    const { error } = await supabase
      .from('round_players')
      .update(updates)
      .eq('round_id', round.id)
      .eq('player_id', player.player_id)
    if (error) {
      fail(`${player.profiles?.display_name || 'The player'} was not changed`, error)
      await loadPlayers()
    }
  }

  const saveHandicap = (player) => {
    const text = player.handicapText.trim()
    const value = text === '' ? null : Number(text)
    if (Number.isNaN(value)) {
      setMessage({ error: true, text: 'A handicap must be a number.' })
      return
    }
    if (value !== player.playing_handicap) updatePlayer(player, { playing_handicap: value })
  }

  const setAdvice = async (allowed) => {
    setMessage(null)
    const updates = { advice_allowed: allowed }
    const { error } = await supabase.from('rounds').update(updates).eq('id', round.id)
    if (error) return fail('The advice setting was not changed', error)
    if (onRoundUpdated) onRoundUpdated(updates)
    return undefined
  }

  const saveDetails = async () => {
    setSaving(true)
    setMessage(null)
    const { error } = await supabase.from('rounds').update(details).eq('id', round.id)
    setSaving(false)
    if (error) return fail('The round was not changed', error)
    if (onRoundUpdated) onRoundUpdated(details)
    setMessage({ error: false, text: 'Saved.' })
    return undefined
  }

  if (loading) {
    return <p className="text-sm text-gray-600">Loading the round…</p>
  }

  const teeOptions = teeOptionsForCourse(details.course)
  const playerIds = players.map((player) => player.player_id)
  const available = allGolfers.filter((golfer) => !playerIds.includes(golfer.id))
  const usesTeams = categories.find((cat) => cat.category === 'teams')?.active !== false
  const activeBets = categories.filter((cat) => cat.active).length

  return (
    <div className="space-y-3">
      {message && (
        <p className={`text-sm ${message.error ? 'text-red-700' : 'text-emerald-800'}`} role={message.error ? 'alert' : 'status'}>
          {message.text}
        </p>
      )}

      <section className={cardClass}>
        <h3 className="font-bold">Players</h3>
        <ul className="space-y-3">
          {players.map((player) => {
            const name = player.profiles?.display_name || 'Player'
            return (
              <li key={player.player_id} className="space-y-2 border-b pb-3 last:border-b-0 last:pb-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold min-w-0 truncate">{name}</p>
                  {usesTeams && <div className="flex gap-1 shrink-0" role="group" aria-label={`${name} team`}>
                    {[1, 2].map((team) => (
                      <button
                        key={team}
                        type="button"
                        aria-pressed={player.team === team}
                        aria-label={`${name} on Team ${team}`}
                        onClick={() => player.team !== team && updatePlayer(player, { team })}
                        className={`min-h-[44px] rounded-lg border px-3 text-base ${player.team === team ? 'bg-emerald-800 text-white border-emerald-800' : 'bg-white'}`}
                      >
                        Team {team}
                      </button>
                    ))}
                  </div>}
                </div>
                {usesTeams && player.team == null && <p className="text-sm text-amber-800">Pick a team for {name}.</p>}
                {removing === player.player_id && (
                  <p className="text-sm text-red-700" role="alert">Removing {name} also deletes any shots they tracked in this round.</p>
                )}
                <div className="grid grid-cols-[1fr_1fr_auto] gap-2 items-end">
                  <label className="block text-sm font-medium">
                    Tee
                    <select className={inputClass} value={player.tee_set || ''} onChange={(e) => updatePlayer(player, { tee_set: e.target.value })}>
                      {!teeOptions.includes(player.tee_set || '') && <option value={player.tee_set || ''}>{player.tee_set || 'Choose…'}</option>}
                      {teeOptions.map((tee) => <option key={tee} value={tee}>{tee}</option>)}
                    </select>
                  </label>
                  <label className="block text-sm font-medium">
                    Round HCP
                    <input
                      className={inputClass}
                      inputMode="decimal"
                      value={player.handicapText}
                      onChange={(e) => setPlayers((current) => current.map((row) => (row.player_id === player.player_id ? { ...row, handicapText: e.target.value } : row)))}
                      onBlur={() => saveHandicap(player)}
                    />
                  </label>
                  {removing === player.player_id ? (
                    <div className="flex gap-1">
                      <button type="button" className="min-h-[44px] px-3 rounded-lg bg-red-700 text-white text-base" onClick={() => removePlayer(player)}>
                        Remove
                      </button>
                      <button type="button" className="min-h-[44px] px-3 rounded-lg border text-base" onClick={() => setRemoving(null)}>
                        Keep
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Remove ${name} from the round`}
                      className="min-h-[44px] px-2 text-base text-red-700"
                      onClick={() => setRemoving(player.player_id)}
                    >
                      Remove
                    </button>
                  )}
                </div>
                <HandicapHint
                  index={player.ghin_index}
                  tee={player.tee_set}
                  course={round.course}
                  value={player.handicapText}
                  onlyIfDifferent
                  onUse={(strokes) => {
                    setPlayers((current) => current.map((row) => (row.player_id === player.player_id ? { ...row, handicapText: String(strokes) } : row)))
                    updatePlayer(player, { playing_handicap: strokes })
                  }}
                />
              </li>
            )
          })}
        </ul>
        {players.length === 0 && <p className="text-sm text-gray-600">Nobody is in this round yet.</p>}
        {available.length > 0 && (
          <label className="block text-sm font-medium">
            Add a player
            <select className={inputClass} value="" onChange={(e) => addPlayer(e.target.value)}>
              <option value="">Choose a player…</option>
              {available.map((golfer) => <option key={golfer.id} value={golfer.id}>{golfer.display_name}</option>)}
            </select>
          </label>
        )}
      </section>

      <section className={cardClass}>
        <div>
          <h3 className="font-bold">Bets</h3>
          <p className="text-sm text-gray-600">
            {activeBets} on. Each loser pays {formatBet(betAmountOf(round))} a bet. Tap a bet to turn it off or on.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {categories.map((cat) => (
            <button
              key={cat.category}
              type="button"
              aria-pressed={cat.active}
              onClick={() => toggleCategory(cat.category, cat.active)}
              className={`min-h-[44px] rounded-lg border px-2 py-2 text-base ${
                cat.active ? 'bg-emerald-100 border-emerald-300 text-emerald-900' : 'bg-white text-gray-500 line-through'
              }`}
            >
              {getCategoryLabel(cat.category)}
            </button>
          ))}
        </div>
      </section>

      {round.advice_allowed != null && (
        <section className={cardClass}>
          <AdviceSwitch on={round.advice_allowed} onChange={setAdvice} />
        </section>
      )}

      <section className={cardClass}>
        <h3 className="font-bold">Date and course</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <label className="block text-sm font-medium">
            Date
            <input
              type="date"
              className={inputClass}
              value={details.played_on}
              onChange={(e) => setDetails({ ...details, played_on: e.target.value })}
            />
          </label>
          <label className="block text-sm font-medium">
            Course
            <input
              type="text"
              list="known-courses"
              className={inputClass}
              value={details.course}
              onChange={(e) => setDetails({ ...details, course: e.target.value })}
            />
            <datalist id="known-courses">
              {COURSE_NAMES.map((name) => <option key={name} value={name} />)}
            </datalist>
          </label>
          {!courseCard(details.course) && (
            <label className="block text-sm font-medium">
              Tee set
              <input
                type="text"
                className={inputClass}
                value={details.tee_set}
                onChange={(e) => setDetails({ ...details, tee_set: e.target.value })}
              />
            </label>
          )}
        </div>
        {detailsChanged && (
          <button
            type="button"
            onClick={saveDetails}
            disabled={saving || !details.played_on}
            className="w-full min-h-[44px] rounded-lg bg-emerald-800 text-white text-base font-semibold disabled:opacity-50"
          >
            {saving ? 'Saving…' : 'Save date and course'}
          </button>
        )}
      </section>
    </div>
  )
}
