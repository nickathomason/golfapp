import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import { GREENIE_CATEGORIES } from './categories'

// Greenies are picked on the par 3 as it is played and stored as that bet's winner,
// so settle-up already has them.
export function useGreenies(roundId) {
  const [winners, setWinners] = useState({})
  const [active, setActive] = useState([])
  const [error, setError] = useState(null)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      const [results, categories] = await Promise.all([
        supabase.from('round_results').select('category, player_id').eq('round_id', roundId).in('category', GREENIE_CATEGORIES),
        supabase.from('round_categories').select('category, active').eq('round_id', roundId).in('category', GREENIE_CATEGORIES)
      ])
      if (cancelled || results.error || categories.error) return
      const next = {}
      for (const row of results.data || []) next[row.category] = row.player_id
      setWinners(next)
      setActive((categories.data || []).filter((row) => row.active).map((row) => row.category))
    }
    load()
    return () => {
      cancelled = true
    }
  }, [roundId])

  const choose = useCallback(async (category, playerId) => {
    const previous = winners[category]
    setWinners((current) => ({ ...current, [category]: playerId }))
    setError(null)
    let { error: failure } = await supabase.from('round_results').delete().eq('round_id', roundId).eq('category', category)
    if (!failure && playerId) {
      ({ error: failure } = await supabase.from('round_results').insert({ round_id: roundId, category, player_id: playerId }))
    }
    if (failure) {
      setWinners((current) => ({ ...current, [category]: previous }))
      setError(`The greenie was not saved: ${failure.message}`)
    }
  }, [roundId, winners])

  return { winners, active, choose, error }
}
