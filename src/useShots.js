import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { supabase } from './supabaseClient'
import { createOfflineQueue, withUnsent } from './offlineQueue'

async function writeShot(id, row) {
  const { error } = row === null
    ? await supabase.from('shots').delete().eq('id', id)
    : await supabase.from('shots').upsert(row, { onConflict: 'id' })
  // The round was deleted, or this player was taken out of it, so the shot has nowhere to go
  if (error?.code === '23503') return null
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

const TRACKING_KEY = 'golf.trackShots'

// How this phone tracks its player's shots: 'off', 'clubs', or 'gps' to mark each ball as well
export function useTracking() {
  const [mode, setMode] = useState(() => {
    try {
      const saved = localStorage.getItem(TRACKING_KEY)
      return saved === 'on' ? 'gps' : saved === 'clubs' ? 'clubs' : 'off'
    } catch {
      return 'off'
    }
  })
  const choose = (next) => {
    setMode(next)
    try {
      localStorage.setItem(TRACKING_KEY, next === 'gps' ? 'on' : next)
    } catch {
      // Private browsing can refuse storage. The choice still holds for this visit.
    }
  }
  return [mode, choose]
}

const NOTHING_UNSENT = { rows: {}, waiting: 0, refused: null, kept: true }
const NO_QUEUE = { subscribe: () => () => {}, getSnapshot: () => NOTHING_UNSENT }

// This player's shots in one round. ready is false until they load, which also covers a
// database that does not have shots yet. clubsAlone says whether it takes a shot with no position.
// Without a queue there is no player to load shots for.
export function useRoundShots(queue, roundId, playerId) {
  const [loaded, setLoaded] = useState([])
  const [ready, setReady] = useState(false)
  const [clubsAlone, setClubsAlone] = useState(false)
  const { subscribe, getSnapshot } = queue || NO_QUEUE
  const unsent = useSyncExternalStore(subscribe, getSnapshot)

  useEffect(() => {
    if (!queue) return undefined
    let cancelled = false
    let done = false
    const load = async () => {
      if (done) return
      const [{ data, error }, applied] = await Promise.all([
        supabase.from('shots').select('*').eq('round_id', roundId).eq('player_id', playerId),
        supabase.from('schema_migrations').select('filename').eq('filename', '29_club_logging.sql')
      ])
      if (cancelled || done || error) return
      done = true
      setClubsAlone(Boolean(applied.data?.length))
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
  return { shots, ready, clubsAlone, save, remove, waiting: unsent.waiting, refused: unsent.refused, kept: unsent.kept }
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
