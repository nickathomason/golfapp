// Saves scores in the background so nobody has to tap Save. Each player-and-hole
// is written on its own, a short pause after the last tap, and never twice at once:
// a change made while a write is on its way is sent when that write finishes.
//
// write(key, row) resolves to null on success or to an error message. A row of
// null means the score was cleared.
export function createScoreSaver({ write, delayMs = 600, onStatus = () => {} }) {
  const entries = new Map()

  const send = (key) => {
    const entry = entries.get(key)
    if (!entry) return Promise.resolve()
    clearTimeout(entry.timer)
    entry.timer = null
    if (entry.sending) return entry.sending
    if (!entry.dirty) return Promise.resolve()

    entry.dirty = false
    entry.failed = false
    entry.sending = Promise.resolve()
      .then(() => write(key, entry.row))
      .catch((error) => error?.message || 'Could not save.')
      .then((errorMessage) => {
        entry.sending = null
        if (entry.dirty) {
          // A newer value is waiting. Its own timer sends it, or we do if that already fired.
          return entry.timer ? undefined : send(key)
        }
        if (errorMessage) {
          entry.failed = true
          onStatus(key, 'error', errorMessage)
        } else {
          entries.delete(key)
          onStatus(key, 'saved', null)
        }
        return undefined
      })
    return entry.sending
  }

  return {
    queue(key, row) {
      const entry = entries.get(key) || { row: null, timer: null, sending: null, dirty: false, failed: false }
      entries.set(key, entry)
      entry.row = row
      entry.dirty = true
      entry.failed = false
      clearTimeout(entry.timer)
      entry.timer = setTimeout(() => send(key), delayMs)
      onStatus(key, 'saving', null)
    },

    flush() {
      return Promise.all([...entries.keys()].map(send)).then(() => undefined)
    },

    retry() {
      for (const [key, entry] of entries) {
        if (!entry.failed) continue
        entry.dirty = true
        onStatus(key, 'saving', null)
      }
      return this.flush()
    },

    unsavedCount() {
      return entries.size
    },

    isUnsaved(key) {
      return entries.has(key)
    },

    failedCount() {
      return [...entries.values()].filter((entry) => entry.failed).length
    },

    dispose() {
      for (const entry of entries.values()) clearTimeout(entry.timer)
    }
  }
}
