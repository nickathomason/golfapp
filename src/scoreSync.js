import { scoreKey } from './scoring'

export function rowFromDb(row) {
  return {
    strokes: row.strokes ?? null,
    putts: row.putts ?? null,
    drive_result: row.drive_result || null,
    first_putt_feet: row.first_putt_feet ?? null,
    fairway_bunker: row.fairway_bunker ?? null,
    greenside_bunker: row.greenside_bunker ?? null,
    hazard_water: row.hazard_water ?? null,
    drop_shots: row.drop_shots ?? null,
    out_of_bounds: row.out_of_bounds ?? null,
    note: row.note || ''
  }
}

// Notes are saved without the spaces around them. Taking that copy back while
// someone is between words would eat the space they just typed.
function keepTypedNote(local, incoming) {
  if (!local || local.note === incoming.note || local.note.trim() !== incoming.note) return incoming
  return { ...incoming, note: local.note }
}

// The server's scores win, except where this phone has a change it has not sent yet.
// Putts or a note typed before the score exist only here, so they are kept too.
export function mergeServerScores(localRows, serverRows, isUnsaved) {
  const merged = {}
  for (const [key, row] of Object.entries(serverRows)) merged[key] = keepTypedNote(localRows[key], row)
  for (const [key, row] of Object.entries(localRows)) {
    if (row.strokes == null && !(key in merged)) merged[key] = row
  }
  for (const key of new Set([...Object.keys(localRows), ...Object.keys(serverRows)])) {
    if (!isUnsaved(key)) continue
    if (key in localRows) merged[key] = localRows[key]
    else delete merged[key]
  }
  return merged
}

// One change reported by Supabase while the round is open. A delete carries only
// the row's key, and arrives for every round, so the round is checked here.
export function applyRemoteChange(localRows, change, roundId, isUnsaved) {
  const source = change.eventType === 'DELETE' ? change.old : change.new
  if (!source || source.round_id !== roundId || source.player_id == null || source.hole == null) return localRows
  const key = scoreKey(source.player_id, source.hole)
  if (isUnsaved(key)) return localRows
  if (change.eventType === 'DELETE') {
    if (!(key in localRows)) return localRows
    const next = { ...localRows }
    delete next[key]
    return next
  }
  return { ...localRows, [key]: keepTypedNote(localRows[key], rowFromDb(source)) }
}

export function isNetworkError(message) {
  return /failed to fetch|load failed|networkerror|network request failed|timed? ?out/i.test(String(message || ''))
}

// Scores that have not reached Supabase, kept on the phone so closing the app
// with no signal does not lose them. A value of null is a cleared score.
export function createPendingStore(storage, roundId) {
  return createPendingRows(storage, `golf.unsentScores.${roundId}`)
}

// The same for anything saved by key. set() says whether the phone kept it.
export function createPendingRows(storage, storageKey) {
  let pending = {}
  try {
    const parsed = JSON.parse(storage.getItem(storageKey) || '{}')
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) pending = parsed
  } catch {
    pending = {}
  }

  const write = () => {
    try {
      if (Object.keys(pending).length === 0) storage.removeItem(storageKey)
      else storage.setItem(storageKey, JSON.stringify(pending))
      return true
    } catch {
      // Private browsing or a full phone: the rows stay in memory while the screen is open.
      return false
    }
  }

  return {
    all: () => ({ ...pending }),
    set(key, row) {
      pending = { ...pending, [key]: row }
      return write()
    },
    remove(key) {
      if (!(key in pending)) return
      const { [key]: _sent, ...rest } = pending
      pending = rest
      write()
    }
  }
}
