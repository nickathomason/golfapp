import { createScoreSaver } from './scoreSaver'
import { createPendingRows, isNetworkError } from './scoreSync'

const RETRY_MS = 15000

// Saves rows on the phone first, then sends them, trying again until they arrive.
// write(key, row) resolves to null or an error message. A row of null is a delete.
// onSent runs once a row has arrived, before it leaves the queue.
export function createOfflineQueue({ storage, storageKey, write, onSent = () => {} }) {
  const pending = createPendingRows(storage, storageKey)
  const errors = new Map()
  const listeners = new Set()
  let kept = true
  let timer = null
  let snapshot = null

  const refresh = () => {
    const rows = pending.all()
    snapshot = {
      rows,
      waiting: Object.keys(rows).length,
      // Set when Supabase refused a row, which waiting for a signal will not fix
      refused: [...errors.values()].find((message) => !isNetworkError(message)) || null,
      kept
    }
  }
  const emit = () => {
    refresh()
    for (const listener of [...listeners]) listener()
  }
  refresh()

  const saver = createScoreSaver({
    delayMs: 0,
    write: async (key, row) => {
      const error = await write(key, row)
      if (!error) onSent(key, row)
      return error
    },
    onStatus: (key, status, message) => {
      if (status === 'error') errors.set(key, message)
      else errors.delete(key)
      if (status === 'saved') pending.remove(key)
      emit()
    }
  })
  const retry = () => (saver.failedCount() ? saver.retry() : Promise.resolve())

  return {
    // Says whether the phone kept a copy. False means it lasts only while the app is open.
    put(key, row) {
      kept = pending.set(key, row)
      saver.queue(key, row)
      return kept
    },
    start() {
      if (timer) return
      for (const [key, row] of Object.entries(pending.all())) saver.queue(key, row)
      timer = setInterval(retry, RETRY_MS)
      globalThis.addEventListener?.('online', retry)
    },
    stop() {
      clearInterval(timer)
      timer = null
      globalThis.removeEventListener?.('online', retry)
      saver.dispose()
    },
    retry,
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    }
  }
}

// Lays unsent rows over the ones already loaded. Rows are matched by keyOf.
export function withUnsent(rows, unsent, keyOf = (row) => row.id) {
  return [
    ...rows.filter((row) => !(String(keyOf(row)) in unsent)),
    ...Object.values(unsent).filter(Boolean)
  ]
}
