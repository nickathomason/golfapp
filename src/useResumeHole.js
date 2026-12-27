import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import { firstOpenHole } from './rounds'
import { scoreKey } from './scoring'

const HOLE_COUNT = 18

// Which hole the resume button should name. Null until it is known.
export function useResumeHole(round, me) {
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

export function resumeLabel(round, hole) {
  if (round.phase === 'confirm') return 'Confirm scores'
  if (round.phase === 'settle') return 'Settle up'
  return hole ? `Resume at hole ${hole}` : 'Resume round'
}
