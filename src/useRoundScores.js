import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from './supabaseClient'
import { createScoreSaver } from './scoreSaver'
import { scoreKey, splitScoreKey } from './scoring'

const EMPTY_ROW = { strokes: null, putts: null, drive_result: null, first_putt_feet: null, note: '' }

function rowFromDb(row) {
  return {
    strokes: row.strokes ?? null,
    putts: row.putts ?? null,
    drive_result: row.drive_result || null,
    first_putt_feet: row.first_putt_feet ?? null,
    note: row.note || ''
  }
}

// Holds every score of a round and saves changes in the background.
export function useRoundScores(roundId) {
  const [rows, setRows] = useState({})
  const [loaded, setLoaded] = useState(false)
  const [loadError, setLoadError] = useState(null)
  const [unsaved, setUnsaved] = useState({})
  const rowsRef = useRef({})
  const saverRef = useRef(null)

  useEffect(() => {
    let cancelled = false
    rowsRef.current = {}
    setRows({})
    setLoaded(false)
    setLoadError(null)
    setUnsaved({})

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
          note: row.note.trim() || null
        }, { onConflict: 'round_id,player_id,hole' })
        return error?.message || null
      },
      onStatus: (key, status, message) => {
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

    const load = async () => {
      const { data, error } = await supabase
        .from('scores')
        .select('player_id, hole, strokes, putts, drive_result, first_putt_feet, note')
        .eq('round_id', roundId)
      if (cancelled) return
      if (error) {
        setLoadError(error.message)
        return
      }
      const fromServer = {}
      for (const row of data || []) fromServer[scoreKey(row.player_id, row.hole)] = rowFromDb(row)
      // Anything tapped while the scores were loading is newer than what came back.
      rowsRef.current = { ...fromServer, ...rowsRef.current }
      setRows(rowsRef.current)
      setLoaded(true)
    }
    load()

    // A phone can be locked or the app closed right after a tap. Send what is waiting first.
    const flushWhenHidden = () => {
      if (document.visibilityState === 'hidden') saver.flush()
    }
    document.addEventListener('visibilitychange', flushWhenHidden)

    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', flushWhenHidden)
      saver.flush()
      saver.dispose()
    }
  }, [roundId])

  const update = useCallback((playerId, hole, changes) => {
    const key = scoreKey(playerId, hole)
    const next = { ...EMPTY_ROW, ...rowsRef.current[key], ...changes }
    rowsRef.current = { ...rowsRef.current, [key]: next }
    setRows(rowsRef.current)
    // Putts or a note entered before the score wait here until the score is in.
    if (next.strokes != null) saverRef.current?.queue(key, next)
  }, [])

  const clear = useCallback((playerId, hole) => {
    const key = scoreKey(playerId, hole)
    const next = { ...rowsRef.current }
    delete next[key]
    rowsRef.current = next
    setRows(next)
    saverRef.current?.queue(key, null)
  }, [])

  const flush = useCallback(() => saverRef.current?.flush() ?? Promise.resolve(), [])
  const retry = useCallback(() => saverRef.current?.retry() ?? Promise.resolve(), [])

  const saveState = useMemo(() => {
    const entries = Object.values(unsaved)
    const failed = entries.filter((entry) => entry.status === 'error')
    return {
      saving: entries.length - failed.length,
      failed: failed.length,
      message: failed[0]?.message || null
    }
  }, [unsaved])

  return { rows, loaded, loadError, update, clear, flush, retry, saveState }
}
