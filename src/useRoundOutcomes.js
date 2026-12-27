import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabaseClient'
import { roundOutcomes } from './payouts'
import { fetchAllRows } from './seasonStats'

// Scores and payouts for the finished rounds on screen. More are fetched as the list grows, and
// if they can't be loaded the list still shows its dates and courses.
export function useRoundOutcomes(roundIds, playerId) {
  const [outcomes, setOutcomes] = useState({})
  const asked = useRef(new Set())
  const mounted = useRef(true)
  const wanted = roundIds.join()

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  useEffect(() => {
    const ids = wanted.split(',').filter((id) => id && !asked.current.has(id))
    if (!playerId || ids.length === 0) return
    for (const id of ids) asked.current.add(id)
    Promise.all([
      fetchAllRows((from, to) => supabase
        .from('points_ledger')
        .select('round_id, player_id, points, profiles(display_name)')
        .in('round_id', ids)
        .order('round_id').order('player_id').order('reason')
        .range(from, to)),
      fetchAllRows((from, to) => supabase
        .from('scores')
        .select('round_id, player_id, hole, strokes')
        .in('round_id', ids)
        .eq('player_id', playerId)
        .order('round_id').order('hole')
        .range(from, to))
    ]).then(([ledger, scores]) => {
      if (ledger.error || scores.error) {
        for (const id of ids) asked.current.delete(id)
        return
      }
      if (mounted.current) setOutcomes((current) => ({ ...current, ...roundOutcomes(ids, ledger.data, scores.data, playerId) }))
    })
  }, [wanted, playerId])

  return outcomes
}
