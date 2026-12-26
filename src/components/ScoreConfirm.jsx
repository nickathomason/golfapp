import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { sumHoleScores } from '../heritage'

const primaryClass = 'w-full min-h-[52px] bg-emerald-800 text-white rounded-xl px-3 py-3 text-lg font-semibold disabled:opacity-50'

export default function ScoreConfirm({ round, me, canManage, onPhaseChange }) {
  const [players, setPlayers] = useState(null)
  const [scores, setScores] = useState([])
  const [message, setMessage] = useState(null)
  const [working, setWorking] = useState(false)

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

  const setPhase = async (phase) => {
    const { error } = await supabase.from('rounds').update({ phase }).eq('id', round.id)
    if (error) {
      setMessage(error.message)
      return
    }
    onPhaseChange(phase)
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

  return (
    <section className="space-y-3">
      <div>
        <h3 className="text-lg font-bold">Confirm scores</h3>
        <p className="text-sm text-gray-600">
          {canManage
            ? 'Read the totals back to the group. One tap confirms everyone and opens settle-up.'
            : 'Check your total. The round manager opens settle-up.'}
        </p>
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
            <li key={player.player_id} className="rounded-2xl border p-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold leading-tight">{player.profiles?.display_name || 'Player'}</p>
                <p className="text-sm text-gray-600">
                  Front {front.filled ? front.total : '—'} · Back {back.filled ? back.total : '—'}
                </p>
                {filled < 18 && <p className="text-sm text-amber-800">{filled} of 18 holes scored</p>}
                {player.score_confirmed && <p className="text-sm text-emerald-800">Confirmed</p>}
              </div>
              <p className="shrink-0 text-3xl font-bold tabular-nums">{filled ? front.total + back.total : '—'}</p>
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
