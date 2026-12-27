import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import { finishedInYear, moneyStandings } from './home'
import { fetchAllRows } from './seasonStats'

// Everyone's money for one calendar year, from the rounds this player can see. Null until it is
// known, and it stays null if it can't be loaded.
export function useYearMoney(rounds, myId, year) {
  const [standings, setStandings] = useState(null)
  const wanted = finishedInYear(rounds, year).map((round) => round.id).join()

  useEffect(() => {
    setStandings(wanted ? null : [])
    if (!wanted) return undefined
    let cancelled = false
    fetchAllRows((from, to) => supabase
      .from('points_ledger')
      .select('round_id, player_id, points, profiles(display_name)')
      .in('round_id', wanted.split(','))
      .order('round_id').order('player_id').order('reason')
      .range(from, to)).then(({ data }) => {
      if (!cancelled && data) setStandings(moneyStandings(data, myId))
    })
    return () => {
      cancelled = true
    }
  }, [wanted, myId])

  return standings
}
