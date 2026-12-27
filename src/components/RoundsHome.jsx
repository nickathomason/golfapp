import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { findActiveRound, firstOpenHole, formatRoundDate, phaseLabel } from '../rounds'
import { scoreKey } from '../scoring'

const HOLE_COUNT = 18

// Which hole the resume button should name. Null until it is known.
function useResumeHole(round, me) {
  const [hole, setHole] = useState(null)
  const roundId = round?.phase === 'scoring' ? round.id : null
  const createdBy = round?.created_by
  const myId = me?.id

  useEffect(() => {
    setHole(null)
    if (!roundId) return undefined
    let cancelled = false
    const load = async () => {
      const [{ data: players }, { data: scores }] = await Promise.all([
        supabase.from('round_players').select('player_id').eq('round_id', roundId),
        supabase.from('scores').select('player_id, hole, strokes').eq('round_id', roundId)
      ])
      if (cancelled || !players || !scores) return
      const rows = {}
      for (const score of scores) rows[scoreKey(score.player_id, score.hole)] = score
      const everyone = players.map((player) => player.player_id)
      const mine = createdBy === myId || !everyone.includes(myId) ? everyone : [myId]
      setHole(firstOpenHole(rows, mine, HOLE_COUNT))
    }
    load()
    return () => {
      cancelled = true
    }
  }, [roundId, createdBy, myId])

  return hole
}

function resumeLabel(round, hole) {
  if (round.phase === 'confirm') return 'Confirm scores'
  if (round.phase === 'settle') return 'Settle up'
  return hole ? `Resume at hole ${hole}` : 'Resume round'
}

export default function RoundsHome({ rounds, me, onOpen, onStart, onMap, installCard }) {
  const active = findActiveRound(rounds)
  const resumeHole = useResumeHole(active, me)
  const primary = 'w-full min-h-[52px] bg-emerald-800 text-white rounded-xl px-3 py-3 text-lg font-semibold'

  return (
    <div className="space-y-4">
      <div className="p-4 bg-white rounded-2xl shadow space-y-3">
        {active ? (
          <>
            <div>
              <p className="text-sm text-gray-600">{phaseLabel(active.phase)}</p>
              <h2 className="text-xl font-bold">{active.course || 'Round'}</h2>
              <p className="text-sm text-gray-600">{formatRoundDate(active.played_on)}</p>
            </div>
            <button type="button" className={primary} onClick={() => onOpen(active)}>
              {resumeLabel(active, resumeHole)}
            </button>
            <button type="button" className="w-full min-h-[44px] text-base text-blue-700" onClick={onStart}>
              Start a different round
            </button>
          </>
        ) : (
          <>
            <h2 className="text-xl font-bold">Ready to play?</h2>
            <button type="button" className={primary} onClick={onStart}>Start a round</button>
          </>
        )}
      </div>

      {onMap && (
        <button type="button" className="w-full min-h-[52px] rounded-2xl bg-white px-4 text-left text-base font-medium text-blue-700 shadow" onClick={onMap}>
          Map the course
        </button>
      )}

      {installCard}

      {rounds.length > 0 && (
        <div className="p-4 bg-white rounded-2xl shadow">
          <h3 className="font-bold mb-2">Rounds</h3>
          <ul className="space-y-2">
            {rounds.map((round) => (
              <li key={round.id}>
                <button
                  type="button"
                  className="w-full text-left border rounded-lg px-3 py-2 min-h-[44px] text-base flex items-center justify-between gap-3"
                  onClick={() => onOpen(round)}
                >
                  <span className="min-w-0">
                    <span className="block font-medium truncate">{round.course || 'Course'}</span>
                    <span className="block text-sm text-gray-600">{formatRoundDate(round.played_on)}</span>
                  </span>
                  <span className="shrink-0 text-sm text-gray-600">{phaseLabel(round.phase)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
