import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'

// Whether the database can record a settle up with no scores. False until 32_settle_up_only.sql is run.
export function useSettleEntry(signedIn) {
  const [available, setAvailable] = useState(false)
  useEffect(() => {
    if (!signedIn) return undefined
    let cancelled = false
    supabase.from('schema_migrations').select('filename').eq('filename', '32_settle_up_only.sql').then(({ data }) => {
      if (!cancelled) setAvailable(Boolean(data?.length))
    })
    return () => {
      cancelled = true
    }
  }, [signedIn])
  return available
}
