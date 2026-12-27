import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { supabase } from './supabaseClient'
import { featureFromRow, toGeometry } from './courseMap'
import { HERITAGE_COURSE_NAME, isHeritageCourse } from './heritage'
import { createOfflineQueue, withUnsent } from './offlineQueue'

const COURSE_ID_KEY = 'golf.heritageCourseId'
const RELOAD_AFTER_MS = 10 * 60 * 1000
const RETRY_MS = 30000
const EMPTY = { features: [], notes: [] }

const cacheKey = (courseId) => `golf.courseMap.${courseId}`

function readJson(key) {
  try {
    return JSON.parse(localStorage.getItem(key))
  } catch {
    return null
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

async function writeFeature(id, row) {
  const { error } = row === null
    ? await supabase.from('course_features').delete().eq('id', id)
    : await supabase.from('course_features').upsert(row, { onConflict: 'id' })
  return error?.message || null
}

// The Heritage map: what is on each hole, whether this player may change it, and the changes
// this phone has not sent yet. Before the mapping SQL has been run it is simply empty.
export function useCourseMap(me, online) {
  const [courseId, setCourseId] = useState(() => readJson(COURSE_ID_KEY))
  const [saved, setSaved] = useState(EMPTY)
  const [isMapper, setIsMapper] = useState(false)
  const [notesReady, setNotesReady] = useState(false)
  const [phoneFull, setPhoneFull] = useState(false)
  const savedRef = useRef(EMPTY)
  const courseIdRef = useRef(courseId)
  const versionRef = useRef(0)
  const myId = me?.id

  // Keeps the copy on the phone in step, so the map works with no signal
  const keep = useCallback((changes) => {
    savedRef.current = { ...savedRef.current, ...changes }
    setSaved(savedRef.current)
    setPhoneFull(!writeJson(cacheKey(courseIdRef.current), savedRef.current))
  }, [])

  const queue = useMemo(() => createOfflineQueue({
    storage: window.localStorage,
    storageKey: 'golf.unsentCourseFeatures',
    write: writeFeature,
    onSent: (id, row) => {
      versionRef.current += 1
      keep({ features: withUnsent(savedRef.current.features, { [id]: row }) })
    }
  }), [keep])
  const unsent = useSyncExternalStore(queue.subscribe, queue.getSnapshot)

  useEffect(() => {
    if (!isMapper) return undefined
    queue.start()
    return () => queue.stop()
  }, [queue, isMapper])

  useEffect(() => {
    if (!myId) return undefined
    let cancelled = false
    let loadedAt = 0
    let loading = false

    const showCourse = (id) => {
      courseIdRef.current = id
      setCourseId(id)
      const cached = readJson(cacheKey(id))
      if (!cached || savedRef.current !== EMPTY) return
      savedRef.current = { ...EMPTY, ...cached }
      setSaved(savedRef.current)
    }

    const load = async () => {
      if (loading || Date.now() - loadedAt < RELOAD_AFTER_MS) return
      loading = true
      const version = versionRef.current
      const { data: courses, error } = await supabase.from('courses').select('id, name').ilike('name', HERITAGE_COURSE_NAME)
      const course = (courses || []).find((row) => isHeritageCourse(row.name))
      if (!cancelled && !error && course) {
        writeJson(COURSE_ID_KEY, course.id)
        showCourse(course.id)
        const [features, mapper, notes] = await Promise.all([
          supabase.from('course_features').select('*').eq('course_id', course.id),
          supabase.from('course_mappers').select('player_id').eq('course_id', course.id).eq('player_id', myId).maybeSingle(),
          supabase.from('hole_knowledge').select('*').eq('course_id', course.id)
        ])
        if (!cancelled) {
          if (!mapper.error) setIsMapper(Boolean(mapper.data))
          setNotesReady((ready) => ready || !notes.error)
          // Something sent while this was on its way would be missing from the answer
          if (!features.error && version === versionRef.current) {
            keep({ features: features.data, ...(notes.error ? {} : { notes: notes.data }) })
            loadedAt = Date.now()
          }
        }
      }
      loading = false
    }

    if (courseIdRef.current) showCourse(courseIdRef.current)
    load()
    const loadIfVisible = () => document.visibilityState === 'visible' && load()
    document.addEventListener('visibilitychange', loadIfVisible)
    // Covers a first load that failed. Once loaded, this does nothing for ten minutes.
    const timer = setInterval(loadIfVisible, RETRY_MS)
    return () => {
      cancelled = true
      clearInterval(timer)
      document.removeEventListener('visibilitychange', loadIfVisible)
    }
  }, [myId, online, keep])

  const features = useMemo(
    () => withUnsent(saved.features, unsent.rows).filter((row) => row.course_id === courseId).map(featureFromRow),
    [saved.features, unsent.rows, courseId]
  )

  const notes = useMemo(() => Object.fromEntries(saved.notes.map((row) => [row.hole_number, row])), [saved.notes])

  // Puts a note that was just saved, or just found changed, in place of the one loaded before
  const showNote = useCallback((row) => {
    versionRef.current += 1
    keep({ notes: [...savedRef.current.notes.filter((entry) => entry.hole_number !== row.hole_number), row] })
  }, [keep])

  // changes: { id, hole, kind, label, shape, points, accuracy, source }
  const saveFeature = useCallback((feature) => {
    const now = new Date().toISOString()
    queue.put(feature.id, {
      id: feature.id,
      course_id: courseIdRef.current,
      hole_number: feature.hole,
      kind: feature.kind,
      label: feature.label?.trim().slice(0, 60) || null,
      geometry: toGeometry(feature.shape, feature.points),
      accuracy_m: feature.accuracy == null ? null : Math.round(feature.accuracy * 100) / 100,
      source: feature.source,
      captured_at: now,
      updated_at: now
    })
  }, [queue])

  const renameFeature = useCallback((id, label) => {
    const row = queue.getSnapshot().rows[id] || savedRef.current.features.find((entry) => entry.id === id)
    if (row) queue.put(id, { ...row, label: label.trim().slice(0, 60) || null, updated_at: new Date().toISOString() })
  }, [queue])

  const removeFeature = useCallback((id) => queue.put(id, null), [queue])

  return {
    courseId,
    isMapper,
    features,
    notes,
    notesReady,
    showNote,
    saveFeature,
    renameFeature,
    removeFeature,
    unsent: { waiting: unsent.waiting, refused: unsent.refused, retry: queue.retry },
    phoneFull: phoneFull || !unsent.kept
  }
}
