import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from './supabaseClient'
import { createScoreSaver } from './scoreSaver'
import { scoreKey, splitScoreKey } from './scoring'
import { applyRemoteChange, createPendingStore, isNetworkError, mergeServerScores, rowFromDb } from './scoreSync'

const EMPTY_ROW = {
  strokes: null,
  putts: null,
  drive_result: null,
  first_putt_feet: null,
  fairway_bunker: null,
  greenside_bunker: null,
  hazard_water: null,
  drop_shots: null,
  out_of_bounds: null,
  note: ''
}

// Covers a phone that misses live updates, and retries scores that could not be sent.
const CHECK_EVERY_MS = 15000

// Holds every score of a round. Changes are saved in the background and kept on the
// phone until Supabase has them; scores entered on other phones show up as they happen.
export function useRoundScores(roundId) {
  const [rows, setRows] = useState({})
  const [loaded, setLoaded] = useState(false)
  const [loadError, setLoadError] = useState(null)
  const [unsaved, setUnsaved] = useState({})
  const rowsRef = useRef({})
  const saverRef = useRef(null)
  const pendingRef = useRef(null)
  const localVersionRef = useRef(0)

  useEffect(() => {
    let cancelled = false
    let refreshing = false
    let refreshAgain = false
    const pending = createPendingStore(window.localStorage, roundId)
    pendingRef.current = pending

    setLoaded(false)
    setLoadError(null)
    setUnsaved({})

    const showRows = (next) => {
      if (next === rowsRef.current) return
      rowsRef.current = next
      setRows(next)
    }

    const saver = createScoreSaver({
      write: async (key, row) => {
        const { playerId, hole } = splitScoreKey(key)
        if (row === null) {
          const { error } = await supabase
            .from('scores')
            .delete()
            .eq('round_id', roundId)
            .eq('player_id', playerId)
            .eq('hole', hole)
          return error?.message || null
        }
        const { error } = await supabase.from('scores').upsert({
          round_id: roundId,
          player_id: playerId,
          hole,
          strokes: row.strokes,
          putts: row.putts,
          drive_result: row.drive_result,
          first_putt_feet: row.first_putt_feet,
          fairway_bunker: row.fairway_bunker,
          greenside_bunker: row.greenside_bunker,
          hazard_water: row.hazard_water,
          drop_shots: row.drop_shots,
          out_of_bounds: row.out_of_bounds,
          note: row.note.trim() || null
        }, { onConflict: 'round_id,player_id,hole' })
        return error?.message || null
      },
      onStatus: (key, status, message) => {
        if (status === 'saved') {
          pending.remove(key)
          localVersionRef.current += 1
        }
        if (cancelled) return
        setUnsaved((current) => {
          const next = { ...current }
          if (status === 'saved') delete next[key]
          else next[key] = { status, message }
          return next
        })
      }
    })
    saverRef.current = saver

    // Scores left unsent the last time the app was open go back on screen and out again.
    const waiting = pending.all()
    const restored = {}
    for (const [key, row] of Object.entries(waiting)) {
      if (row) restored[key] = { ...EMPTY_ROW, ...row }
    }
    rowsRef.current = restored
    setRows(restored)
    for (const [key, row] of Object.entries(waiting)) saver.queue(key, row ? restored[key] : null)
    saver.flush()

    const refresh = async () => {
      if (refreshing) {
        refreshAgain = true
        return
      }
      refreshing = true
      const versionAtStart = localVersionRef.current
      const { data, error } = await supabase
        .from('scores')
        .select('player_id, hole, strokes, putts, drive_result, first_putt_feet, fairway_bunker, greenside_bunker, hazard_water, drop_shots, out_of_bounds, note')
        .eq('round_id', roundId)
      refreshing = false
      if (cancelled) return
      // A score saved while this was on its way would be missing from the answer.
      const stale = versionAtStart !== localVersionRef.current
      if (error) {
        setLoadError(error.message)
      } else if (!stale) {
        const fromServer = {}
        for (const row of data || []) fromServer[scoreKey(row.player_id, row.hole)] = rowFromDb(row)
        showRows(mergeServerScores(rowsRef.current, fromServer, saver.isUnsaved))
        setLoadError(null)
        setLoaded(true)
      }
      if (stale || refreshAgain) {
        refreshAgain = false
        refresh()
      }
    }

    const catchUp = () => {
      if (saver.failedCount() > 0) saver.retry()
      refresh()
    }

    const onRemoteChange = (change) => {
      if (cancelled) return
      showRows(applyRemoteChange(rowsRef.current, change, roundId, saver.isUnsaved))
    }
    let live = false
    const thisRound = { schema: 'public', table: 'scores', filter: `round_id=eq.${roundId}` }
    const channel = supabase
      .channel(`scores:${roundId}`)
      .on('postgres_changes', { ...thisRound, event: 'INSERT' }, onRemoteChange)
      .on('postgres_changes', { ...thisRound, event: 'UPDATE' }, onRemoteChange)
      // Supabase cannot filter deletes by round, so onRemoteChange checks the round itself.
      .on('postgres_changes', { schema: 'public', table: 'scores', event: 'DELETE' }, onRemoteChange)
      // Anything that changed before the connection was up, or while it was down, is fetched here.
      .subscribe((status) => {
        live = status === 'SUBSCRIBED'
        if (live) refresh()
      })

    refresh()

    const onVisibility = () => {
      // A phone can be locked or the app closed right after a tap. Send what is waiting first.
      if (document.visibilityState === 'hidden') saver.flush()
      else catchUp()
    }
    const timer = setInterval(() => {
      if (document.visibilityState !== 'visible') return
      if (saver.failedCount() > 0) saver.retry()
      // Live updates already carry new scores. The timer is only a backstop when that channel is down.
      if (!live) refresh()
    }, CHECK_EVERY_MS)
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('online', catchUp)

    return () => {
      cancelled = true
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('online', catchUp)
      supabase.removeChannel(channel)
      saver.flush()
      saver.dispose()
    }
  }, [roundId])

  const update = useCallback((playerId, hole, changes) => {
    const key = scoreKey(playerId, hole)
    const next = { ...EMPTY_ROW, ...rowsRef.current[key], ...changes }
    rowsRef.current = { ...rowsRef.current, [key]: next }
    setRows(rowsRef.current)
    localVersionRef.current += 1
    // Putts or a note entered before the score wait here until the score is in.
    if (next.strokes == null) return
    pendingRef.current?.set(key, next)
    saverRef.current?.queue(key, next)
  }, [])

  const clear = useCallback((playerId, hole) => {
    const key = scoreKey(playerId, hole)
    const next = { ...rowsRef.current }
    delete next[key]
    rowsRef.current = next
    setRows(next)
    localVersionRef.current += 1
    pendingRef.current?.set(key, null)
    saverRef.current?.queue(key, null)
  }, [])

  const flush = useCallback(() => saverRef.current?.flush() ?? Promise.resolve(), [])
  const retry = useCallback(() => saverRef.current?.retry() ?? Promise.resolve(), [])
  const unsentCount = useCallback(() => saverRef.current?.unsavedCount() ?? 0, [])

  const saveState = useMemo(() => {
    const entries = Object.values(unsaved)
    const failed = entries.filter((entry) => entry.status === 'error')
    const refused = failed.find((entry) => !isNetworkError(entry.message))
    return {
      saving: entries.length - failed.length,
      failed: failed.length,
      // True when the only thing in the way is the connection.
      waitingForSignal: failed.length > 0 && !refused,
      message: refused?.message || failed[0]?.message || null
    }
  }, [unsaved])

  return { rows, loaded, loadError, update, clear, flush, retry, unsentCount, saveState }
}
