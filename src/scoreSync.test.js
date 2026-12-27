import { describe, expect, it } from 'vitest'
import {
  applyRemoteChange, createDraftStore, createPendingStore, draftChanges, hasStats, isNetworkError, mergeServerScores, withDrafts
} from './scoreSync'

const row = (strokes, extra = {}) => ({
  strokes,
  putts: null,
  drive_result: null,
  first_putt_feet: null,
  fairway_bunker: null,
  greenside_bunker: null,
  hazard_water: null,
  drop_shots: null,
  out_of_bounds: null,
  note: '',
  ...extra
})
const none = () => false

function fakeStorage(initial = {}) {
  const data = { ...initial }
  return {
    data,
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => { data[key] = String(value) },
    removeItem: (key) => { delete data[key] }
  }
}

describe('mergeServerScores', () => {
  it('takes what the server has', () => {
    const merged = mergeServerScores({ 'ron:1': row(4) }, { 'ron:1': row(5), 'bob:1': row(6) }, none)
    expect(merged).toEqual({ 'ron:1': row(5), 'bob:1': row(6) })
  })

  it('drops a score someone else cleared', () => {
    expect(mergeServerScores({ 'ron:1': row(4) }, {}, none)).toEqual({})
  })

  it('keeps a score that has not been sent yet', () => {
    const merged = mergeServerScores({ 'ron:1': row(4) }, { 'ron:1': row(5) }, (key) => key === 'ron:1')
    expect(merged['ron:1'].strokes).toBe(4)
  })

  it('keeps a clear that has not been sent yet', () => {
    expect(mergeServerScores({}, { 'ron:1': row(5) }, (key) => key === 'ron:1')).toEqual({})
  })

  it('keeps putts typed before the score', () => {
    const draft = row(null, { putts: 2 })
    expect(mergeServerScores({ 'ron:1': draft }, {}, none)).toEqual({ 'ron:1': draft })
  })

  it('does not trim a note that is still being typed', () => {
    const typed = row(4, { note: 'good drive ' })
    const merged = mergeServerScores({ 'ron:1': typed }, { 'ron:1': row(4, { note: 'good drive' }) }, none)
    expect(merged['ron:1'].note).toBe('good drive ')
  })

  it('replaces a draft once the server has a score for that hole', () => {
    const merged = mergeServerScores({ 'ron:1': row(null, { putts: 2 }) }, { 'ron:1': row(5) }, none)
    expect(merged['ron:1']).toEqual(row(5))
  })
})

describe('stats entered before the score', () => {
  const draft = row(null, { putts: 2, drive_result: 'Left', first_putt_feet: 0, note: 'wind ' })

  it('survive closing the app', () => {
    const storage = fakeStorage()
    createDraftStore(storage, 'r1').set('ron:1', draft)
    expect(withDrafts({}, createDraftStore(storage, 'r1').all())).toEqual({ 'ron:1': draft })
    expect(createDraftStore(storage, 'r2').all()).toEqual({})
  })

  it('stay when another phone enters the score', () => {
    const merged = mergeServerScores({ 'ron:1': draft }, { 'ron:1': row(5) }, none)
    expect(withDrafts(merged, { 'ron:1': draft })['ron:1']).toEqual({ ...draft, strokes: 5 })
  })

  it('give way to what the other phone filled in', () => {
    const saved = row(5, { putts: 1, first_putt_feet: 12 })
    expect(draftChanges(saved, draft)).toEqual({ drive_result: 'Left', note: 'wind ' })
    expect(withDrafts({ 'ron:1': saved }, { 'ron:1': draft })['ron:1']).toMatchObject({ strokes: 5, putts: 1, first_putt_feet: 12, drive_result: 'Left' })
  })

  it('count a gimme but not an empty note', () => {
    expect(hasStats(row(null, { first_putt_feet: 0 }))).toBe(true)
    expect(hasStats(row(null, { note: '  ' }))).toBe(false)
    expect(hasStats(row(4))).toBe(false)
  })
})

describe('applyRemoteChange', () => {
  const scoreRow = { round_id: 'r1', player_id: 'ron', hole: 3, strokes: 4, putts: 2, drive_result: null, first_putt_feet: null, note: null }

  it('adds a score entered on another phone', () => {
    const next = applyRemoteChange({}, { eventType: 'INSERT', new: scoreRow }, 'r1', none)
    expect(next).toEqual({ 'ron:3': row(4, { putts: 2 }) })
  })

  it('updates a changed score', () => {
    const next = applyRemoteChange({ 'ron:3': row(5) }, { eventType: 'UPDATE', new: scoreRow }, 'r1', none)
    expect(next['ron:3'].strokes).toBe(4)
  })

  it('does not trim a note that is still being typed', () => {
    const local = { 'ron:3': row(4, { putts: 2, note: 'lip out ' }) }
    const next = applyRemoteChange(local, { eventType: 'UPDATE', new: { ...scoreRow, note: 'lip out' } }, 'r1', none)
    expect(next['ron:3'].note).toBe('lip out ')
  })

  it('removes a cleared score', () => {
    const old = { round_id: 'r1', player_id: 'ron', hole: 3 }
    expect(applyRemoteChange({ 'ron:3': row(5) }, { eventType: 'DELETE', old }, 'r1', none)).toEqual({})
  })

  it('ignores other rounds', () => {
    const local = { 'ron:3': row(5) }
    expect(applyRemoteChange(local, { eventType: 'UPDATE', new: { ...scoreRow, round_id: 'r2' } }, 'r1', none)).toBe(local)
    expect(applyRemoteChange(local, { eventType: 'DELETE', old: { round_id: 'r2', player_id: 'ron', hole: 3 } }, 'r1', none)).toBe(local)
  })

  it('does not overwrite a score that has not been sent yet', () => {
    const local = { 'ron:3': row(6) }
    expect(applyRemoteChange(local, { eventType: 'UPDATE', new: scoreRow }, 'r1', () => true)).toBe(local)
  })
})

describe('isNetworkError', () => {
  it('recognises a dropped connection in each browser', () => {
    expect(isNetworkError('TypeError: Failed to fetch')).toBe(true)
    expect(isNetworkError('Load failed')).toBe(true)
    expect(isNetworkError('NetworkError when attempting to fetch resource.')).toBe(true)
  })

  it('does not treat a refused save as a dropped connection', () => {
    expect(isNetworkError('new row violates row-level security policy for table "scores"')).toBe(false)
    expect(isNetworkError(null)).toBe(false)
  })
})

describe('createPendingStore', () => {
  it('keeps unsent scores per round', () => {
    const storage = fakeStorage()
    const store = createPendingStore(storage, 'r1')
    store.set('ron:1', row(4))
    store.set('bob:1', null)
    expect(createPendingStore(storage, 'r1').all()).toEqual({ 'ron:1': row(4), 'bob:1': null })
    expect(createPendingStore(storage, 'r2').all()).toEqual({})
  })

  it('forgets a score once it is sent', () => {
    const storage = fakeStorage()
    const store = createPendingStore(storage, 'r1')
    store.set('ron:1', row(4))
    store.remove('ron:1')
    expect(store.all()).toEqual({})
    expect(Object.keys(storage.data)).toEqual([])
  })

  it('starts empty when the saved copy cannot be read', () => {
    const storage = fakeStorage({ 'golf.unsentScores.r1': '{not json' })
    expect(createPendingStore(storage, 'r1').all()).toEqual({})
  })

  it('still works when the phone refuses to store anything', () => {
    const storage = {
      getItem: () => { throw new Error('denied') },
      setItem: () => { throw new Error('full') },
      removeItem: () => { throw new Error('denied') }
    }
    const store = createPendingStore(storage, 'r1')
    store.set('ron:1', row(4))
    expect(store.all()).toEqual({ 'ron:1': row(4) })
  })
})
