import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from './supabaseClient'
import { createScoreSaver } from './scoreSaver'
import { scoreKey, splitScoreKey } from './scoring'
import {
  EMPTY_ROW,
  applyRemoteChange,
  createDraftStore,
  createPendingStore,
  draftChanges,
  hasStats,
  isNetworkError,
  mergeServerScores,
  rowFromDb,
  withDrafts
} from './scoreSync'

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
  const draftsRef = useRef(null)
  const sendDraftsRef = useRef(null)
  const localVersionRef = useRef(0)
  const serverRef = useRef({}) // rows as Supabase has them, without this phone's drafts

  useEffect(() => {
    let cancelled = false
    let refreshing = false
    let refreshAgain = false
    const pending = createPendingStore(window.localStorage, roundId)
    pendingRef.current = pending
    const drafts = createDraftStore(window.localStorage, roundId)
    draftsRef.current = drafts
    const sendingDrafts = new Map()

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

    // Another phone scored a hole this one had stats for. Only the blanks are filled in, and only
    // while they are still blank, so this can never undo a score or stat entered over there.
    const sendDraft = async (key, draft) => {
      const changes = draftChanges(serverRef.current[key], draft)
      if (Object.keys(changes).length === 0) {
        drafts.remove(key)
        return
      }
      if ('note' in changes) changes.note = changes.note.trim()
      const { playerId, hole } = splitScoreKey(key)
      const match = supabase.from('scores').update(changes).eq('round_id', roundId).eq('player_id', playerId).eq('hole', hole)
      const { data, error } = await Object.keys(changes)
        .reduce((query, field) => query.is(field, null), match)
        .select('hole')
      if (error || !data?.length) return
      localVersionRef.current += 1
      if (serverRef.current[key]) serverRef.current = { ...serverRef.current, [key]: { ...serverRef.current[key], ...changes } }
      if (drafts.all()[key] === draft) drafts.remove(key)
    }
    const sendDrafts = () => {
      for (const [key, draft] of Object.entries(drafts.all())) {
        if (sendingDrafts.has(key) || saver.isUnsaved(key) || serverRef.current[key]?.strokes == null) continue
        sendingDrafts.set(key, sendDraft(key, draft).catch(() => {}).finally(() => sendingDrafts.delete(key)))
      }
      return Promise.all(sendingDrafts.values())
    }
    sendDraftsRef.current = sendDrafts

    // Scores left unsent the last time the app was open go back on screen and out again.
    const waiting = pending.all()
    const restored = {}
    for (const [key, row] of Object.entries(waiting)) {
      if (row) restored[key] = { ...EMPTY_ROW, ...row }
    }
    serverRef.current = {}
    rowsRef.current = { ...withDrafts({}, drafts.all()), ...restored }
    setRows(rowsRef.current)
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
        serverRef.current = fromServer
        showRows(withDrafts(mergeServerScores(rowsRef.current, fromServer, saver.isUnsaved), drafts.all()))
        sendDrafts()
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
      serverRef.current = applyRemoteChange(serverRef.current, change, roundId, () => false)
      const next = applyRemoteChange(rowsRef.current, change, roundId, saver.isUnsaved)
      if (next === rowsRef.current) return
      showRows(withDrafts(next, drafts.all()))
      sendDrafts()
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
    // Putts or a tee shot entered before the score are kept on the phone until the score is in.
    if (next.strokes == null) {
      if (hasStats(next)) draftsRef.current?.set(key, next)
      else draftsRef.current?.remove(key)
      return
    }
    pendingRef.current?.set(key, next)
    draftsRef.current?.remove(key)
    saverRef.current?.queue(key, next)
  }, [])

  const clear = useCallback((playerId, hole) => {
    const key = scoreKey(playerId, hole)
    const next = { ...rowsRef.current }
    delete next[key]
    rowsRef.current = next
    setRows(next)
    localVersionRef.current += 1
    draftsRef.current?.remove(key)
    pendingRef.current?.set(key, null)
    saverRef.current?.queue(key, null)
  }, [])

  const flush = useCallback(() => Promise.all([saverRef.current?.flush(), sendDraftsRef.current?.()]), [])
  const retry = useCallback(() => saverRef.current?.retry() ?? Promise.resolve(), [])
  const unsentCount = useCallback(() => {
    const drafts = Object.keys(draftsRef.current?.all() ?? {}).filter((key) => serverRef.current[key]?.strokes != null)
    return (saverRef.current?.unsavedCount() ?? 0) + drafts.length
  }, [])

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
