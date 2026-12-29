import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { courseCard } from '../courses'
import { sumHoleScores } from '../heritage'
import { loadCourseHoles } from '../loadCourseHoles'
import { isUnusualScore, scoreName } from '../scoring'

const primaryClass = 'w-full min-h-[52px] bg-emerald-800 text-white rounded-xl px-3 py-3 text-lg font-semibold disabled:opacity-50'

// One player's nine, so a wrong hole shows up before the total is agreed
function Nine({ name, from, scoresByHole, pars, picked, onPick }) {
  const holes = Array.from({ length: 9 }, (_, index) => from + index)
  return (
    <ul className="grid grid-cols-9 gap-0.5">
      {holes.map((hole) => {
        const strokes = scoresByHole[hole]
        const unusual = strokes == null || isUnusualScore(strokes, pars[hole])
        const look = picked === hole
          ? 'border-emerald-800 bg-emerald-800 text-white'
          : unusual ? 'border-amber-400 bg-amber-100 text-amber-950' : 'border-transparent bg-gray-100'
        const words = strokes == null ? 'no score' : [strokes, pars[hole] && scoreName(strokes, pars[hole])].filter(Boolean).join(', ')
        const body = (
          <>
            <span className="block text-[11px] leading-tight opacity-80">{hole}</span>
            <span className="block text-base font-semibold leading-tight tabular-nums">{strokes ?? '–'}</span>
          </>
        )
        const cell = `flex min-h-[44px] w-full flex-col items-center justify-center rounded-md border ${look}`
        return (
          <li key={hole}>
            {onPick
              ? <button type="button" className={cell} aria-pressed={picked === hole} aria-label={`${name}, hole ${hole}: ${words}`} onClick={() => onPick(hole)}>{body}</button>
              : <div className={cell} role="img" aria-label={`Hole ${hole}: ${words}`}>{body}</div>}
          </li>
        )
      })}
    </ul>
  )
}

export default function ScoreConfirm({ round, me, canManage, onPhaseChange, onFix }) {
  const [players, setPlayers] = useState(null)
  const [scores, setScores] = useState([])
  const [message, setMessage] = useState(null)
  const [working, setWorking] = useState(false)
  const [pars, setPars] = useState({}) // known only for courses with a card
  const [picked, setPicked] = useState(null) // { playerId, hole }

  const load = async () => {
    const [{ data: playerRows, error: playerError }, { data: scoreRows, error: scoreError }] = await Promise.all([
      supabase
        .from('round_players')
        .select('player_id, score_confirmed, profiles(display_name)')
        .eq('round_id', round.id),
      supabase.from('scores').select('player_id, hole, strokes').eq('round_id', round.id)
    ])
    if (playerError || scoreError) {
      setMessage(playerError?.message || scoreError?.message)
      return
    }
    const sorted = (playerRows || []).slice().sort((a, b) =>
      (a.profiles?.display_name || '').localeCompare(b.profiles?.display_name || ''))
    setPlayers(sorted)
    setScores(scoreRows || [])
  }

  useEffect(() => {
    load()
  }, [round.id])
  useEffect(() => {
    if (!courseCard(round.course)) return undefined
    let cancelled = false
    loadCourseHoles(round.course).then((holes) => {
      if (!cancelled) setPars(Object.fromEntries(holes.map((hole) => [hole.hole, hole.par])))
    })
    return () => {
      cancelled = true
    }
  }, [round.course])

  if (!players) {
    return message
      ? <p className="text-sm text-red-700" role="alert">{message}</p>
      : <p className="text-sm text-gray-600">Loading scores…</p>
  }

  const mine = players.find((player) => player.player_id === me?.id)
  const waiting = players.filter((player) => !player.score_confirmed)

  const confirm = async (playerIds) => {
    if (playerIds.length === 0) return true
    const { error } = await supabase
      .from('round_players')
      .update({ score_confirmed: true })
      .eq('round_id', round.id)
      .in('player_id', playerIds)
    if (error) {
      setMessage(error.message)
      return false
    }
    return true
  }

  const confirmMine = async () => {
    setWorking(true)
    setMessage(null)
    if (await confirm([me.id])) await load()
    setWorking(false)
  }

  const setPhase = async (phase, onDone = onPhaseChange) => {
    // Scores can change once scoring is open again, so nobody's earlier yes still counts. This
    // phone may not have heard about every yes, so it clears them all.
    if (phase === 'scoring') {
      const { error } = await supabase.from('round_players').update({ score_confirmed: false }).eq('round_id', round.id)
      if (error) {
        setMessage(error.message)
        return
      }
    }
    const { error } = await supabase.from('rounds').update({ phase }).eq('id', round.id)
    if (error) {
      setMessage(error.message)
      return
    }
    onDone(phase)
  }

  const confirmAllAndSettle = async () => {
    setWorking(true)
    setMessage(null)
    const waitingIds = waiting.map((player) => player.player_id)
    if (await confirm(waitingIds)) await setPhase('settle')
    setWorking(false)
  }

  const backToScoring = async () => {
    setWorking(true)
    setMessage(null)
    await setPhase('scoring')
    setWorking(false)
  }

  const fixHole = async (hole) => {
    setWorking(true)
    setMessage(null)
    await setPhase('scoring', () => onFix(hole))
    setWorking(false)
  }
  const anyUnusual = scores.some((row) => isUnusualScore(row.strokes, pars[row.hole]))

  return (
    <section className="space-y-3">
      <div>
        <h3 className="text-lg font-bold">Confirm scores</h3>
        <p className="text-sm text-gray-600">
          {canManage
            ? 'Read the scores back to the group. Tap a hole to fix it. One tap confirms everyone and opens settle-up.'
            : 'Check your holes and your total. The round manager fixes scores and opens settle-up.'}
        </p>
        {anyUnusual && <p className="mt-1 text-sm text-amber-900">Shaded holes are far from par. Give them a second look.</p>}
      </div>

      <ul className="space-y-2">
        {players.map((player) => {
          const scoresByHole = {}
          for (const row of scores.filter((score) => score.player_id === player.player_id)) {
            scoresByHole[row.hole] = row.strokes
          }
          const front = sumHoleScores(scoresByHole, 1, 9)
          const back = sumHoleScores(scoresByHole, 10, 18)
          const filled = front.filled + back.filled
          return (
            <li key={player.player_id} className="space-y-2 rounded-2xl border p-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold leading-tight">{player.profiles?.display_name || 'Player'}</p>
                  <p className="text-sm text-gray-600">
                    Front {front.filled ? front.total : '—'} · Back {back.filled ? back.total : '—'}
                  </p>
                  {filled < 18 && <p className="text-sm text-amber-800">{filled} of 18 holes scored</p>}
                  {player.score_confirmed && <p className="text-sm text-emerald-800">Confirmed</p>}
                </div>
                <p className="shrink-0 text-3xl font-bold tabular-nums">{filled ? front.total + back.total : '—'}</p>
              </div>
              <div className="space-y-0.5">
                {[1, 10].map((from) => (
                  <Nine
                    key={from}
                    name={player.profiles?.display_name || 'Player'}
                    from={from}
                    scoresByHole={scoresByHole}
                    pars={pars}
                    picked={picked?.playerId === player.player_id ? picked.hole : null}
                    onPick={canManage ? (hole) => setPicked((current) => (
                      current?.playerId === player.player_id && current.hole === hole ? null : { playerId: player.player_id, hole }
                    )) : null}
                  />
                ))}
              </div>
              {picked?.playerId === player.player_id && (
                <button type="button" className="min-h-[44px] w-full rounded-lg border border-emerald-800 px-3 text-base font-medium text-emerald-900 disabled:opacity-50" disabled={working} onClick={() => fixHole(picked.hole)}>
                  Go to hole {picked.hole} to fix it
                </button>
              )}
            </li>
          )
        })}
      </ul>

      {message && <p className="text-sm text-red-700" role="alert">{message}</p>}

      {canManage ? (
        <>
          {waiting.length > 0 && (
            <p className="text-sm text-amber-800">
              Still waiting on {waiting.map((player) => player.profiles?.display_name || 'a player').join(', ')}.
            </p>
          )}
          <button type="button" className={primaryClass} disabled={working} onClick={confirmAllAndSettle}>
            Confirm all and settle up
          </button>
          <button type="button" className="w-full min-h-[44px] text-base text-blue-700" disabled={working} onClick={backToScoring}>
            Back to scoring to fix a score
          </button>
        </>
      ) : mine && !mine.score_confirmed ? (
        <button type="button" className={primaryClass} disabled={working} onClick={confirmMine}>
          Confirm my score
        </button>
      ) : null}
    </section>
  )
}
