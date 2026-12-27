import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { supabase } from './supabaseClient'
import { createOfflineQueue, withUnsent } from './offlineQueue'

async function writeShot(id, row) {
  const { error } = row === null
    ? await supabase.from('shots').delete().eq('id', id)
    : await supabase.from('shots').upsert(row, { onConflict: 'id' })
  return error?.message || null
}

// Shots this player has marked that are not in the database yet. It runs for as long as they are
// signed in, so shots from a finished round still go. Each player's queue is their own.
export function useShotQueue(playerId) {
  const queue = useMemo(() => {
    if (!playerId) return null
    const sentListeners = new Set()
    const created = createOfflineQueue({
      storage: window.localStorage,
      storageKey: `golf.unsentShots.${playerId}`,
      write: writeShot,
      onSent: (id, row) => sentListeners.forEach((listener) => listener(id, row))
    })
    return {
      ...created,
      onSent(listener) {
        sentListeners.add(listener)
        return () => sentListeners.delete(listener)
      }
    }
  }, [playerId])

  useEffect(() => {
    if (!queue) return undefined
    queue.start()
    return () => queue.stop()
  }, [queue])
  return queue
}

// This player's shots in one round. ready is false until they load, which also covers a
// database that does not have shots yet.
export function useRoundShots(queue, roundId, playerId) {
  const [loaded, setLoaded] = useState([])
  const [ready, setReady] = useState(false)
  const unsent = useSyncExternalStore(queue.subscribe, queue.getSnapshot)

  useEffect(() => {
    let cancelled = false
    let done = false
    const load = async () => {
      if (done) return
      const { data, error } = await supabase.from('shots').select('*').eq('round_id', roundId).eq('player_id', playerId)
      if (cancelled || error) return
      done = true
      // Anything sent while this was on its way is already in the list
      setLoaded((current) => [...data.filter((row) => !current.some((entry) => entry.id === row.id)), ...current])
      setReady(true)
    }
    const stopListening = queue.onSent((id, row) => setLoaded((current) => withUnsent(current, { [id]: row })))
    load()
    const timer = setInterval(load, 30000)
    return () => {
      cancelled = true
      clearInterval(timer)
      stopListening()
    }
  }, [queue, roundId, playerId])

  const shots = useMemo(
    () => withUnsent(loaded, unsent.rows).filter((shot) => shot.round_id === roundId),
    [loaded, unsent.rows, roundId]
  )
  const save = useCallback((shot) => {
    // Worked out for the screen, and not columns in the database
    const { number, yards, worstAccuracy, weak, ...row } = shot
    queue.put(row.id, { ...row, updated_at: new Date().toISOString() })
  }, [queue])
  const remove = useCallback((id) => queue.put(id, null), [queue])
  return { shots, ready, save, remove, waiting: unsent.waiting, refused: unsent.refused, kept: unsent.kept }
}

const bagKey = (playerId) => `golf.bag.${playerId}`

// The player's clubs in bag order, with the last copy kept on the phone for the club picker
export function useBag(playerId) {
  const [clubs, setClubs] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(bagKey(playerId)))
    } catch {
      return null
    }
  })
  const [error, setError] = useState(null)
  const show = useCallback((rows) => {
    setClubs(rows)
    try {
      localStorage.setItem(bagKey(playerId), JSON.stringify(rows))
    } catch {
      // Only means the picker needs a signal the next time the app opens
    }
  }, [playerId])

  const load = useCallback(async () => {
    const result = await supabase.from('player_clubs').select('club, sort, carry_yards').eq('player_id', playerId).order('sort')
    setError(result.error)
    if (!result.error) show(result.data)
    return result
  }, [playerId, show])
  useEffect(() => {
    load()
  }, [load])
  return { clubs, error, load }
}
