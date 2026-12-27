import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'

const CHECK_EVERY_MS = 30000

// Whether this round allows plays-like yardages and caddy advice: true, false, or null when
// the database does not have the switch yet. A change by the manager shows within a minute.
export function useAdvice(round) {
  const [allowed, setAllowed] = useState(round.advice_allowed ?? null)
  useEffect(() => {
    let cancelled = false
    const load = async () => {
      if (document.visibilityState !== 'visible') return
      const { data, error } = await supabase.from('rounds').select('advice_allowed').eq('id', round.id).maybeSingle()
      if (!cancelled && !error && data) setAllowed(data.advice_allowed)
    }
    load()
    const timer = setInterval(load, CHECK_EVERY_MS)
    document.addEventListener('visibilitychange', load)
    return () => {
      cancelled = true
      clearInterval(timer)
      document.removeEventListener('visibilitychange', load)
    }
  }, [round.id])
  return allowed
}
