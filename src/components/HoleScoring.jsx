import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../supabaseClient'
import { greenieCategoryByHole, holeResult, strokesGiven, strokesOnHole } from '../bets'
import { HERITAGE_HOLES, isHeritageCourse } from '../heritage'
import { loadHeritageHoles } from '../loadHeritageHoles'
import { firstOpenHole } from '../rounds'
import { playerProgress, scoreKey } from '../scoring'
import { isNetworkError } from '../scoreSync'
import { useGreenies } from '../useGreenies'
import { useRoundScores } from '../useRoundScores'
import PlayerHoleRow from './PlayerHoleRow'

const STATS_OPEN_KEY = 'golf.statsOpen'
const NO_SCORE = { strokes: null, putts: null, drive_result: null, first_putt_feet: null, note: '' }

// Whoever tracks putts and tee shots wants that panel open on every hole, so remember it.
function readStatsOpen() {
  try {
    const saved = JSON.parse(localStorage.getItem(STATS_OPEN_KEY))
    return Array.isArray(saved) ? saved : []
  } catch {
    return []
  }
}

export default function HoleScoring({ round, me, canManage, onPhaseChange }) {
  const [players, setPlayers] = useState([])
  const [holes, setHoles] = useState(HERITAGE_HOLES)
  const [holeNumber, setHoleNumber] = useState(null)
  const [message, setMessage] = useState(null)
  const [statsOpen, setStatsOpen] = useState(readStatsOpen)
  const [confirmingFinish, setConfirmingFinish] = useState(false)
  const [finishing, setFinishing] = useState(false)
  const scores = useRoundScores(round.id)
  const greenies = useGreenies(round.id)
  const topRef = useRef(null)
  const holeButtons = useRef({})

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      const [{ data, error }, liveHoles] = await Promise.all([
        supabase
          .from('round_players')
          .select('player_id, team, tee_set, playing_handicap, profiles(display_name)')
          .eq('round_id', round.id),
        isHeritageCourse(round.course) ? loadHeritageHoles() : HERITAGE_HOLES
      ])
      if (cancelled) return
      if (error) {
        setMessage(error.message)
        return
      }
      setPlayers((data || [])
        .map((row) => ({
          player_id: row.player_id,
          name: row.profiles?.display_name || 'Player',
          team: row.team,
          tee: row.tee_set || round.tee_set,
          playingHandicap: row.playing_handicap
        }))
        .sort((a, b) => a.name.localeCompare(b.name)))
      setHoles(liveHoles)
    }
    load()
    return () => {
      cancelled = true
    }
  }, [round.id, round.course, round.tee_set])

  // Reopening mid-round should land where scoring stopped, not back on hole 1.
  // A player who is not the manager can only fill in their own card, so theirs decides.
  const playersLoaded = players.length > 0
  useEffect(() => {
    if (holeNumber !== null || !playersLoaded || !scores.loaded) return
    const everyone = players.map((player) => player.player_id)
    const mine = canManage || !everyone.includes(me?.id) ? everyone : [me.id]
    setHoleNumber(firstOpenHole(scores.rows, mine, holes.length))
  }, [holeNumber, playersLoaded, scores.loaded])

  useEffect(() => {
    holeButtons.current[holeNumber]?.scrollIntoView({ block: 'nearest', inline: 'center' })
  }, [holeNumber])

  const hole = holes.find((row) => row.hole === holeNumber) || holes[0]
  const strokes = useMemo(() => strokesGiven(players), [players])
  const strokesHere = (player) => strokesOnHole(strokes[player.player_id], hole.strokeIndex)
  const result = holeResult(players, scores.rows, hole, strokes)
  const greenieCategory = greenieCategoryByHole(holes)[hole.hole]
  const greenieWinner = greenieCategory ? greenies.winners[greenieCategory] : null

  const holesDone = useMemo(() => {
    const done = new Set()
    for (const row of holes) {
      if (players.length && players.every((player) => scores.rows[scoreKey(player.player_id, row.hole)]?.strokes != null)) {
        done.add(row.hole)
      }
    }
    return done
  }, [holes, players, scores.rows])

  const holesMissing = holes.filter((row) => !holesDone.has(row.hole)).map((row) => row.hole)

  const goToHole = (nextHole) => {
    scores.flush()
    setConfirmingFinish(false)
    setMessage(null)
    setHoleNumber(nextHole)
    topRef.current?.scrollIntoView({ block: 'start' })
  }

  const toggleStats = (playerId) => {
    setStatsOpen((current) => {
      const next = current.includes(playerId) ? current.filter((id) => id !== playerId) : [...current, playerId]
      try {
        localStorage.setItem(STATS_OPEN_KEY, JSON.stringify(next))
      } catch {
        // Private browsing can refuse storage. The panel still opens for this visit.
      }
      return next
    })
  }

  const finishRound = async () => {
    setFinishing(true)
    setMessage(null)
    await scores.flush()
    if (scores.unsentCount() > 0) {
      setFinishing(false)
      setConfirmingFinish(false)
      setMessage('Some scores have not been sent yet. Finish the round once they are.')
      return
    }
    const { error } = await supabase.from('rounds').update({ phase: 'confirm' }).eq('id', round.id)
    setFinishing(false)
    if (error) {
      setMessage(error.message)
      return
    }
    onPhaseChange('confirm')
  }

  const askToFinish = () => {
    if (holesMissing.length === 0) finishRound()
    else setConfirmingFinish(true)
  }

  if (scores.loadError && !scores.loaded) {
    return (
      <p className="text-sm text-red-700" role="alert">
        {isNetworkError(scores.loadError)
          ? 'Could not load the scores. They will load when the signal is back.'
          : scores.loadError}
      </p>
    )
  }
  if (!players.length || !scores.loaded || holeNumber === null) {
    return message
      ? <p className="text-sm text-red-700" role="alert">{message}</p>
      : <p className="text-sm text-gray-600">Loading hole scoring…</p>
  }

  const arrowClass = 'min-h-[44px] min-w-[44px] rounded-lg text-3xl leading-none disabled:opacity-30'

  return (
    <section className="space-y-3 scroll-mt-2" ref={topRef} aria-label={`Hole ${holeNumber} scoring`}>
      <div className="rounded-2xl bg-emerald-900 text-white p-3">
        <div className="flex items-center justify-between gap-2">
          <button type="button" className={arrowClass} disabled={holeNumber === 1} onClick={() => goToHole(holeNumber - 1)} aria-label="Previous hole">‹</button>
          <div className="text-center">
            <h3 className="text-2xl font-bold">Hole {holeNumber}</h3>
            <p className="text-sm">Par {hole.par} · Handicap {hole.strokeIndex}</p>
          </div>
          <button type="button" className={arrowClass} disabled={holeNumber === holes.length} onClick={() => goToHole(holeNumber + 1)} aria-label="Next hole">›</button>
        </div>
        <p className="mt-1 text-center text-sm" role="status">
          {scores.saveState.failed > 0
            ? `${scores.saveState.failed} ${scores.saveState.waitingForSignal ? 'waiting to send' : 'not saved'}`
            : scores.saveState.saving > 0 ? 'Saving…' : 'Scores save as you tap'}
        </p>
      </div>

      <nav className="flex gap-1 overflow-x-auto pb-1" aria-label="Jump to a hole">
        {holes.map((row) => {
          const current = row.hole === holeNumber
          const done = holesDone.has(row.hole)
          return (
            <button
              key={row.hole}
              type="button"
              ref={(element) => { holeButtons.current[row.hole] = element }}
              onClick={() => goToHole(row.hole)}
              aria-current={current ? 'step' : undefined}
              aria-label={`Hole ${row.hole}${done ? ', scored' : ''}`}
              className={`min-h-[44px] min-w-[44px] shrink-0 rounded-lg border text-base font-medium ${
                current
                  ? 'bg-emerald-900 text-white border-emerald-900'
                  : done ? 'bg-emerald-100 text-emerald-900 border-emerald-200' : 'bg-white text-gray-700'
              }`}
            >
              {row.hole}
            </button>
          )
        })}
      </nav>

      {scores.saveState.failed > 0 && (scores.saveState.waitingForSignal ? (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 flex flex-wrap items-center justify-between gap-2" role="status">
          <p className="text-sm text-amber-900">
            {scores.saveState.failed === 1 ? 'One score is' : `${scores.saveState.failed} scores are`} kept on this phone
            and will be sent when the signal is back. Keep scoring.
          </p>
          <button type="button" className="min-h-[44px] px-4 rounded-lg border border-amber-700 text-amber-900 text-base" onClick={scores.retry}>
            Send now
          </button>
        </div>
      ) : (
        <div className="rounded-lg border border-red-300 bg-red-50 p-3 flex flex-wrap items-center justify-between gap-2" role="alert">
          <p className="text-sm text-red-800">
            {scores.saveState.failed === 1 ? 'One score was' : `${scores.saveState.failed} scores were`} not saved
            {scores.saveState.message ? `: ${scores.saveState.message}` : '.'}
          </p>
          <button type="button" className="min-h-[44px] px-4 rounded-lg bg-red-700 text-white text-base" onClick={scores.retry}>
            Try again
          </button>
        </div>
      ))}
      {message && <p className="text-sm text-red-700" role="alert">{message}</p>}

      <ul className="space-y-2">
        {players.map((player) => (
          <PlayerHoleRow
            key={player.player_id}
            player={player}
            hole={hole}
            strokesHere={strokesHere(player)}
            row={scores.rows[scoreKey(player.player_id, holeNumber)] || NO_SCORE}
            progress={playerProgress(scores.rows, player.player_id, holes)}
            canEdit={Boolean(me && (canManage || player.player_id === me.id))}
            statsOpen={statsOpen.includes(player.player_id)}
            onToggleStats={() => toggleStats(player.player_id)}
            onChange={(changes) => scores.update(player.player_id, holeNumber, changes)}
            onClear={() => scores.clear(player.player_id, holeNumber)}
          />
        ))}
      </ul>

      {(players.some((player) => strokesHere(player) > 0) || result.decided) && (
        <p className="text-sm text-gray-700">
          {players.some((player) => strokesHere(player) > 0) && (
            <><span className="text-emerald-700" aria-hidden="true">●</span> gets a stroke on this hole. </>
          )}
          {result.decided && (result.winner
            ? `${players.find((player) => player.player_id === result.winner).name} wins the hole with a net ${result.net}.`
            : `Hole tied at net ${result.net}.`)}
        </p>
      )}

      {greenieCategory && greenies.active.includes(greenieCategory) && (canManage ? (
        <fieldset className="rounded-2xl border bg-white p-3">
          <legend className="px-1 text-sm font-medium">Greenie</legend>
          <div className="grid grid-cols-2 gap-2">
            {players.map((player) => {
              const selected = greenieWinner === player.player_id
              return (
                <button
                  key={player.player_id}
                  type="button"
                  aria-pressed={selected}
                  aria-label={`${player.name} wins the greenie`}
                  onClick={() => greenies.choose(greenieCategory, selected ? null : player.player_id)}
                  className={`min-h-[44px] rounded-lg border px-2 py-2 text-base ${selected ? 'bg-emerald-800 text-white border-emerald-800' : 'bg-white'}`}
                >
                  {player.name}
                </button>
              )
            })}
          </div>
          {greenies.error && <p className="mt-2 text-sm text-red-700" role="alert">{greenies.error}</p>}
        </fieldset>
      ) : greenieWinner && (
        <p className="text-sm text-gray-700">
          Greenie: {players.find((player) => player.player_id === greenieWinner)?.name}
        </p>
      ))}

      {!canManage && (
        <p className="text-sm text-gray-600">You can enter your own score. The round manager can enter anyone’s.</p>
      )}

      {confirmingFinish ? (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 space-y-3">
          <p className="text-base">
            {holesMissing.length === 1 ? 'Hole' : 'Holes'} {holesMissing.join(', ')} {holesMissing.length === 1 ? 'is' : 'are'} missing a score. Finish anyway?
          </p>
          <div className="flex gap-2">
            <button type="button" className="flex-1 min-h-[44px] border rounded-lg bg-white px-3 py-2 text-base" onClick={() => goToHole(holesMissing[0])}>
              Go to hole {holesMissing[0]}
            </button>
            <button type="button" className="flex-1 min-h-[44px] bg-emerald-800 text-white rounded-lg px-3 py-2 text-base disabled:opacity-50" disabled={finishing} onClick={finishRound}>
              {finishing ? 'Finishing…' : 'Finish anyway'}
            </button>
          </div>
        </div>
      ) : holeNumber < holes.length ? (
        <button type="button" className="w-full min-h-[52px] bg-emerald-800 text-white rounded-xl px-3 py-3 text-lg font-semibold" onClick={() => goToHole(holeNumber + 1)}>
          Next: hole {holeNumber + 1}
        </button>
      ) : canManage ? (
        <button type="button" className="w-full min-h-[52px] bg-emerald-800 text-white rounded-xl px-3 py-3 text-lg font-semibold disabled:opacity-50" disabled={finishing} onClick={askToFinish}>
          {finishing ? 'Finishing…' : 'Finish round'}
        </button>
      ) : (
        <p className="text-base text-center text-gray-700">That’s 18. The round manager finishes the round.</p>
      )}
    </section>
  )
}
