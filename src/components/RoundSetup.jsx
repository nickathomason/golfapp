import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { DEFAULT_BET } from '../bets'
import { courseCard, courseChoices, teeOptionsForCourse } from '../courses'
import { HERITAGE_COURSE_NAME, isHeritageCourse } from '../heritage'
import {
  DEFAULT_FOURSOME,
  assignTeam,
  defaultSetupPlayers,
  lastRoundSettings,
  slotForPlayer,
  slotsForCourse,
  teamBetOptional,
  teamsReady
} from '../roundDefaults'
import { courseHandicap, parseIndex } from '../handicap'
import { parseBetAmount } from '../money'
import { formatRoundDate } from '../rounds'
import { fetchAllRows } from '../seasonStats'
import AdviceSwitch from './AdviceSwitch'
import BetAmount from './BetAmount'
import GamePicker from './GamePicker'
import HandicapHint from './HandicapHint'
import TeamBetSwitch from './TeamBetSwitch'

const todayLocal = () => {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

const REGULAR_KEYS = DEFAULT_FOURSOME.map((slot) => slot.name)
const inputClass = 'mt-1 w-full border rounded-lg px-3 py-2 min-h-[44px] text-base'

export default function RoundSetup({ me, onCreated, onCancel }) {
  const [playedOn, setPlayedOn] = useState(todayLocal)
  const [course, setCourse] = useState(HERITAGE_COURSE_NAME)
  const [courses, setCourses] = useState([])
  const [players, setPlayers] = useState([])
  const [history, setHistory] = useState([])
  const [slots, setSlots] = useState(null)
  const [editing, setEditing] = useState([])
  const [changingDetails, setChangingDetails] = useState(false)
  const [updatingIndexes, setUpdatingIndexes] = useState(false)
  const [message, setMessage] = useState(null)
  const [saving, setSaving] = useState(false)
  const [teamBet, setTeamBet] = useState(false) // only counts while the group is small enough to choose
  const [game, setGame] = useState(null) // null until the database is known to have Quota
  const [betText, setBetText] = useState(null) // null until the database is known to store an amount
  const [advice, setAdvice] = useState(null) // null until the database is known to have the switch

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      const [{ data: courseRows }, { data: playerRows, error }, historyResult] = await Promise.all([
        supabase.from('courses').select('id, name').order('name'),
        supabase.rpc('list_players'),
        fetchAllRows((from, to) => supabase
          .from('round_players')
          .select('player_id, tee_set, playing_handicap, ghin_index, rounds(course, played_on, created_at)')
          .not('tee_set', 'is', null)
          .order('round_id')
          .order('player_id')
          .range(from, to)).catch(() => ({ data: null }))
      ])
      if (cancelled) return
      if (error) {
        setMessage(error.message)
        return
      }
      const nextCourses = courseRows || []
      setCourses(nextCourses)
      // A failed history lookup only costs the remembered tees, so setup carries on without it.
      const rows = historyResult.data || []
      setHistory(rows)
      setPlayers(playerRows || [])
      const initial = defaultSetupPlayers(playerRows || [], lastRoundSettings(rows))
      setSlots(initial)
      setEditing(initial.filter((slot) => slot.missing).map((slot) => slot.key))
    }
    load()
    supabase.from('rounds').select('advice_allowed').limit(1).then(({ error }) => {
      if (!cancelled && !error) setAdvice(false)
    })
    supabase.from('rounds').select('bet_amount').limit(1).then(({ error }) => {
      if (!cancelled && !error) setBetText(String(DEFAULT_BET))
    })
    supabase.from('round_categories').select('category').eq('category', 'quota').limit(1).then(({ error }) => {
      if (!cancelled && !error) setGame('bets')
    })
    return () => {
      cancelled = true
    }
  }, [])

  if (!slots) {
    return message
      ? <p className="text-sm text-red-700" role="alert">{message}</p>
      : <p className="text-sm text-gray-600">Loading players…</p>
  }

  const teeOptions = teeOptionsForCourse(course)
  const lastSettings = lastRoundSettings(history, course)
  const playing = slots.filter((slot) => slot.playerId)
  const canSkipTeams = teamBetOptional(playing.length)
  const bet = betText === null ? null : parseBetAmount(betText)
  const badBet = betText !== null && bet === null
  const quotaOnly = game === 'quota'
  const usesTeams = !quotaOnly && (teamBet || !canSkipTeams)
  const ready = !usesTeams || teamsReady(slots)
  const takenIds = playing.map((slot) => slot.playerId)
  const nameOf = (slot) => players.find((player) => player.id === slot.playerId)?.display_name || slot.name
  const teamNames = (team) => playing.filter((slot) => slot.team === team).map((slot) => nameOf(slot).split(' ')[0]).join(' and ')

  const updateSlot = (key, updates) => {
    setMessage(null)
    setSlots((current) => current.map((slot) => (slot.key === key ? { ...slot, ...updates } : slot)))
  }

  // A new index or tee changes the strokes, so Round HCP follows. It can still be typed over.
  // Moving to a tee with no rating clears it, because the old tee's number would be wrong.
  const updateHandicap = (slot, updates) => {
    const next = { ...slot, ...updates }
    const strokes = courseHandicap(next.ghinIndex, next.tee, course)
    const cleared = strokes === null && updates.tee && courseCard(course) && !courseCard(course).ratings[updates.tee]
    updateSlot(slot.key, {
      ...updates,
      ...(strokes === null ? {} : { playingHandicap: String(strokes) }),
      ...(cleared ? { playingHandicap: '' } : {})
    })
  }

  const changeCourse = (nextCourse) => {
    setMessage(null)
    setCourse(nextCourse)
    setSlots((current) => slotsForCourse(current, players, history, nextCourse))
  }

  const withHandicap = (slot) => {
    if (slot.playingHandicap !== '') return slot
    return { ...slot, playingHandicap: String(courseHandicap(slot.ghinIndex, slot.tee, course) ?? '') }
  }

  const choosePlayer = (slot, playerId) => {
    if (!playerId) {
      // A regular's row stays so they can be put back; a guest's row goes away.
      if (REGULAR_KEYS.includes(slot.key)) updateSlot(slot.key, { playerId: '', team: '' })
      else setSlots((current) => current.filter((row) => row.key !== slot.key))
      return
    }
    const player = players.find((row) => row.id === playerId)
    if (!player) return
    const { tee, playingHandicap, ghinIndex } = withHandicap(slotForPlayer(player, lastSettings, course))
    updateSlot(slot.key, { playerId, missing: false, tee, playingHandicap, ghinIndex })
  }

  const addPlayer = (playerId) => {
    const player = players.find((row) => row.id === playerId)
    if (!player) return
    setSlots((current) => {
      const slot = withHandicap(slotForPlayer(player, lastSettings, course))
      const key = current.some((row) => row.key === slot.key) ? `${slot.key}-${current.length}` : slot.key
      return [...current, { ...slot, key }]
    })
  }

  const toggleEditing = (key) => {
    setEditing((current) => (current.includes(key) ? current.filter((k) => k !== key) : [...current, key]))
  }

  const startRound = async () => {
    setMessage(null)
    if (!playedOn || !course) return setMessage('Choose a date and course.')
    if (badBet) return setMessage('Check the bet amount.')
    if (playing.length < 2) return setMessage('Add at least two players.')
    if (!ready) return setMessage('Put every player on Team 1 or Team 2, with at least one player on each.')
    if (playing.some((slot) => !slot.tee)) return setMessage('Choose a tee for every player.')
    const wrong = playing.find((slot) => Number.isNaN(parseIndex(slot.ghinIndex)))
    if (wrong) return setMessage(`Check the GHIN index for ${nameOf(wrong)}. It should be a number up to 54, such as 20.9.`)
    // A blank counts as zero, which would hand that player's strokes to everyone else
    const unrated = playing.find((slot) => slot.playingHandicap === '' && courseCard(course) && !courseCard(course).ratings[slot.tee])
    if (unrated) return setMessage(`Type a Round HCP for ${nameOf(unrated)}. The scorecard has no men’s rating for the ${unrated.tee} tees.`)
    if (playing.some((slot) => Number.isNaN(Number(slot.playingHandicap)))) return setMessage('Handicaps must be numbers.')

    setSaving(true)
    const teeSet = new Set(playing.map((slot) => slot.tee)).size === 1 ? playing[0].tee : 'Mixed'
    const { data: round, error } = await supabase
      .from('rounds')
      .insert({
        played_on: playedOn,
        course,
        tee_set: teeSet,
        created_by: me.id,
        phase: 'scoring',
        ...(bet === null ? {} : { bet_amount: bet }),
        ...(advice ? { advice_allowed: true } : {})
      })
      .select('*')
      .single()

    if (error) {
      setSaving(false)
      setMessage(error.message)
      return
    }

    const { error: playerError } = await supabase.from('round_players').insert(
      playing.map((slot) => ({
        round_id: round.id,
        player_id: slot.playerId,
        team: usesTeams ? Number(slot.team) : null,
        tee_set: slot.tee,
        playing_handicap: slot.playingHandicap === '' ? null : Number(slot.playingHandicap),
        ghin_index: parseIndex(slot.ghinIndex),
        score_confirmed: false
      }))
    )

    if (playerError) {
      setSaving(false)
      setMessage(playerError.message)
      return
    }

    if (game === 'both' || quotaOnly) {
      const bets = () => supabase.from('round_categories')
      let { error: gameError } = await bets().update({ active: true }).eq('round_id', round.id).eq('category', 'quota')
      if (!gameError && quotaOnly) ({ error: gameError } = await bets().update({ active: false }).eq('round_id', round.id).neq('category', 'quota'))
      if (gameError) {
        // Starting anyway would play for the wrong bets, so take the round back
        await supabase.from('rounds').delete().eq('id', round.id)
        setSaving(false)
        setMessage(`The round was not started: ${gameError.message}`)
        return
      }
    }

    // The database adds the round's bets with its own defaults. If this doesn't get through the
    // round still starts: with nobody on a team no winner is suggested, and Edit has the same bet.
    if (canSkipTeams && !quotaOnly) {
      await supabase.from('round_categories').update({ active: teamBet }).eq('round_id', round.id).eq('category', 'teams')
    }
    setSaving(false)
    onCreated(round)
  }

  const teamButton = (slot, team) => {
    const selected = slot.team === team
    return (
      <button
        type="button"
        aria-pressed={selected}
        aria-label={`${nameOf(slot)} on Team ${team}`}
        onClick={() => {
          setMessage(null)
          setSlots((current) => assignTeam(current, slot.key, team))
        }}
        className={`min-h-[44px] rounded-lg border px-3 text-base ${selected ? 'bg-emerald-800 text-white border-emerald-800' : 'bg-white'}`}
      >
        Team {team}
      </button>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-lg font-bold">Start a round</h3>
        <button type="button" onClick={onCancel} className="min-h-[44px] px-3 text-base text-blue-700">Cancel</button>
      </div>

      <div className="flex items-center justify-between gap-2 rounded-lg bg-gray-50 px-3">
        <p className="text-base">{formatRoundDate(playedOn) || 'No date'} · {course}</p>
        <button
          type="button"
          className="min-h-[44px] shrink-0 text-base text-blue-700"
          aria-expanded={changingDetails}
          onClick={() => setChangingDetails(!changingDetails)}
        >
          {changingDetails ? 'Done' : 'Change'}
        </button>
      </div>
      {changingDetails && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block text-sm font-medium">
            Date
            <input className={inputClass} type="date" value={playedOn} onChange={(e) => setPlayedOn(e.target.value)} />
          </label>
          <label className="block text-sm font-medium">
            Course
            <select className={inputClass} value={course} onChange={(e) => changeCourse(e.target.value)}>
              {courseChoices(courses.map((row) => row.name)).map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
          </label>
        </div>
      )}

      <p className="text-sm text-gray-600">
        {!usesTeams
          ? 'No teams this round.'
          : ready
          ? `Team 1: ${teamNames('1')} · Team 2: ${teamNames('2')}`
          : 'Tap a team for each player after the tee flip.'}
      </p>

      {game && <GamePicker game={game} onChange={(next) => { setMessage(null); setGame(next) }} />}

      {betText !== null && <BetAmount value={betText} invalid={badBet} onChange={(text) => { setMessage(null); setBetText(text) }} />}

      {canSkipTeams && !quotaOnly && <TeamBetSwitch on={teamBet} onChange={(on) => { setMessage(null); setTeamBet(on) }} />}

      {playing.length > 0 && (
        <div className="rounded-lg bg-gray-50 px-3">
          <button
            type="button"
            className="min-h-[44px] text-base text-blue-700"
            aria-expanded={updatingIndexes}
            onClick={() => setUpdatingIndexes(!updatingIndexes)}
          >
            {updatingIndexes ? 'Done' : 'Update GHIN numbers'}
          </button>
          {updatingIndexes && (
            <ul className="space-y-2 pb-3">
              {playing.map((slot) => (
                <li key={slot.key} className="space-y-2">
                  <label className="flex items-center gap-3 text-base">
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium leading-tight">{nameOf(slot)}</span>
                      <span className="block text-sm text-gray-600">{slot.tee} · HCP {slot.playingHandicap === '' ? '—' : slot.playingHandicap}</span>
                    </span>
                    <input
                      className="w-24 min-h-[44px] rounded-lg border px-3 text-base"
                      inputMode="decimal"
                      aria-label={`GHIN index for ${nameOf(slot)}`}
                      value={slot.ghinIndex}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => updateHandicap(slot, { ghinIndex: e.target.value })}
                    />
                  </label>
                  <HandicapHint
                    index={slot.ghinIndex}
                    tee={slot.tee}
                    course={course}
                    value={slot.playingHandicap}
                    onlyIfDifferent
                    onUse={(strokes) => updateSlot(slot.key, { playingHandicap: String(strokes) })}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <ul className="space-y-2">
        {slots.map((slot) => {
          const open = editing.includes(slot.key)
          const isPlaying = Boolean(slot.playerId)
          return (
            <li key={slot.key} className="rounded-2xl border p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className={`font-semibold leading-tight ${isPlaying ? '' : 'text-gray-500'}`}>{nameOf(slot)}</p>
                  <p className="text-sm text-gray-600">
                    {isPlaying
                      ? `${slot.tee} · HCP ${slot.playingHandicap === '' ? '—' : slot.playingHandicap}`
                      : slot.missing ? 'No profile with this name' : 'Not playing'}
                  </p>
                </div>
                {isPlaying && usesTeams && (
                  <div className="flex gap-1 shrink-0" role="group" aria-label={`${nameOf(slot)} team`}>
                    {teamButton(slot, '1')}
                    {teamButton(slot, '2')}
                  </div>
                )}
              </div>

              <button
                type="button"
                className="min-h-[44px] text-sm text-blue-700"
                aria-expanded={open}
                onClick={() => toggleEditing(slot.key)}
              >
                {open ? 'Done' : isPlaying ? 'Change tee, handicap or player' : 'Choose a player'}
              </button>

              {open && (
                <div className="space-y-2">
                  <label className="block text-sm font-medium">
                    Player
                    <select className={inputClass} value={slot.playerId} onChange={(e) => choosePlayer(slot, e.target.value)}>
                      <option value="">Not playing</option>
                      {players
                        .filter((player) => player.id === slot.playerId || !takenIds.includes(player.id))
                        .map((player) => <option key={player.id} value={player.id}>{player.display_name}</option>)}
                    </select>
                  </label>
                  {isPlaying && (
                    <div className="grid grid-cols-3 gap-2">
                      <label className="block text-sm font-medium">
                        Tee
                        <select className={inputClass} value={slot.tee} onChange={(e) => updateHandicap(slot, { tee: e.target.value })}>
                          {!teeOptions.includes(slot.tee) && <option value={slot.tee}>{slot.tee}</option>}
                          {teeOptions.map((tee) => <option key={tee} value={tee}>{tee}</option>)}
                        </select>
                      </label>
                      <label className="block text-sm font-medium">
                        Round HCP
                        <input className={inputClass} inputMode="decimal" value={slot.playingHandicap} onChange={(e) => updateSlot(slot.key, { playingHandicap: e.target.value })} />
                      </label>
                      <label className="block text-sm font-medium">
                        GHIN
                        <input className={inputClass} inputMode="decimal" value={slot.ghinIndex} onChange={(e) => updateHandicap(slot, { ghinIndex: e.target.value })} />
                      </label>
                    </div>
                  )}
                  {isPlaying && (
                    <HandicapHint
                      index={slot.ghinIndex}
                      tee={slot.tee}
                      course={course}
                      value={slot.playingHandicap}
                      onUse={(strokes) => updateSlot(slot.key, { playingHandicap: String(strokes) })}
                    />
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ul>

      {players.some((player) => !takenIds.includes(player.id)) && (
        <label className="block text-sm font-medium">
          Add another player
          <select className={inputClass} value="" onChange={(e) => addPlayer(e.target.value)}>
            <option value="">Choose a player…</option>
            {players
              .filter((player) => !takenIds.includes(player.id))
              .map((player) => <option key={player.id} value={player.id}>{player.display_name}</option>)}
          </select>
        </label>
      )}

      {me && !playing.some((slot) => slot.playerId === me.id) && (
        <p className="text-sm text-gray-600">You are not playing in this round. You can still manage it.</p>
      )}

      {advice !== null && isHeritageCourse(course) && <AdviceSwitch on={advice} onChange={setAdvice} />}

      {message && <p className="text-sm text-red-700" role="alert">{message}</p>}

      <button
        type="button"
        onClick={startRound}
        disabled={saving}
        className="w-full min-h-[52px] bg-emerald-800 text-white rounded-xl px-3 py-3 text-lg font-semibold disabled:opacity-50"
      >
        {saving ? 'Starting…' : 'Start round'}
      </button>
    </div>
  )
}
