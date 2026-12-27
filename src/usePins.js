import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { supabase } from './supabaseClient'
import { mergePins } from './holeNotes'
import { createOfflineQueue } from './offlineQueue'

const CHECK_EVERY_MS = 15000

async function writePin(_, row) {
  const { error } = await supabase.from('round_pins').upsert(row, { onConflict: 'round_id,hole' })
  return error?.message || null
}

// Where the pin is on each hole of a round: { pins: { [hole]: 'front' }, setPin }. pins is null
// until they load, which also covers a database that does not have them yet.
export function usePins(roundId, myId) {
  const [rows, setRows] = useState(null)
  const queue = useMemo(() => createOfflineQueue({
    storage: window.localStorage,
    storageKey: `golf.unsentPins.${roundId}`,
    write: writePin,
    onSent: (_, row) => setRows((current) => [...(current || []), row])
  }), [roundId])
  const unsent = useSyncExternalStore(queue.subscribe, queue.getSnapshot)

  useEffect(() => {
    let cancelled = false
    let live = false
    const load = async () => {
      if (document.visibilityState !== 'visible') return
      const { data, error } = await supabase.from('round_pins').select('hole, pin, updated_at').eq('round_id', roundId)
      if (!cancelled && !error) setRows(data)
    }
    queue.start()
    load()
    const channel = supabase
      .channel(`pins:${roundId}`)
      .on('postgres_changes', { schema: 'public', table: 'round_pins', event: '*', filter: `round_id=eq.${roundId}` }, load)
      .subscribe((status) => {
        live = status === 'SUBSCRIBED'
        if (live) load()
      })
    const timer = setInterval(() => !live && load(), CHECK_EVERY_MS)
    document.addEventListener('visibilitychange', load)
    return () => {
      cancelled = true
      queue.stop()
      clearInterval(timer)
      document.removeEventListener('visibilitychange', load)
      supabase.removeChannel(channel)
    }
  }, [roundId, queue])

  const setPin = useCallback((hole, pin) => {
    queue.put(String(hole), { round_id: roundId, hole, pin, set_by: myId, updated_at: new Date().toISOString() })
  }, [queue, roundId, myId])

  const pins = useMemo(() => (rows ? mergePins(rows, unsent.rows) : null), [rows, unsent.rows])
  return { pins, setPin, refused: unsent.refused }
}
