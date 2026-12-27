import { useEffect, useSyncExternalStore } from 'react'

// How far off a reading may be, in meters. These will need tuning on the course.
export const GPS_LIMITS = { good: 6, fair: 10, imprecise: 100 }
const IMPRECISE_AFTER_MS = 10000
const KEEP_READINGS_MS = 10000

export function gradeAccuracy(meters) {
  if (meters <= GPS_LIMITS.good) return 'good'
  return meters <= GPS_LIMITS.fair ? 'fair' : 'weak'
}

const IDLE = { status: 'idle', reading: null, recent: [] }

// One location watch for the whole app. It runs only while something is subscribed and the
// page is visible. status: idle, waiting, ready, denied, unavailable or imprecise.
export function createGps({ geolocation, page, now = Date.now }) {
  let state = IDLE
  let watchId = null
  let impreciseTimer = null
  const listeners = new Set()

  const update = (changes) => {
    state = { ...state, ...changes }
    for (const listener of [...listeners]) listener()
  }
  const clearTimer = () => {
    clearTimeout(impreciseTimer)
    impreciseTimer = null
  }

  const onPosition = ({ coords, timestamp }) => {
    const reading = {
      lat: coords.latitude,
      lng: coords.longitude,
      accuracy: coords.accuracy,
      at: Math.min(timestamp, now()),
      receivedAt: now()
    }
    const recent = [...state.recent, reading].filter((entry) => now() - entry.at <= KEEP_READINGS_MS)
    if (reading.accuracy <= GPS_LIMITS.imprecise) {
      clearTimer()
      update({ status: 'ready', reading, recent })
      return
    }
    // A first fix is often rough. Only call it imprecise when it stays that way.
    if (!impreciseTimer && state.status !== 'imprecise') {
      impreciseTimer = setTimeout(() => update({ status: 'imprecise' }), IMPRECISE_AFTER_MS)
    }
    update({ status: state.status === 'imprecise' ? 'imprecise' : 'waiting', reading, recent })
  }

  const onError = (error) => {
    if (error.code === 3) return
    clearTimer()
    update({ status: error.code === 1 ? 'denied' : 'unavailable' })
  }

  const start = () => {
    if (watchId !== null || page.visibilityState === 'hidden') return
    if (!geolocation) {
      update({ status: 'unavailable' })
      return
    }
    update({ status: 'waiting' })
    watchId = geolocation.watchPosition(onPosition, onError, { enableHighAccuracy: true, maximumAge: 0 })
  }
  const stop = () => {
    clearTimer()
    if (watchId !== null) geolocation.clearWatch(watchId)
    watchId = null
  }
  const onVisibility = () => {
    if (page.visibilityState === 'hidden') stop()
    else start()
  }

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener)
      if (listeners.size === 1) {
        page.addEventListener('visibilitychange', onVisibility)
        start()
      }
      return () => {
        if (!listeners.delete(listener) || listeners.size) return
        page.removeEventListener('visibilitychange', onVisibility)
        stop()
        state = IDLE
      }
    },
    // After the player changes a setting, a refused watch has to be started again
    restart() {
      if (!listeners.size) return
      stop()
      start()
    }
  }
}

export const gps = typeof document === 'undefined'
  ? null
  : createGps({ geolocation: navigator.geolocation, page: document })

const never = () => () => {}
const idle = () => IDLE

export function useGpsPosition(active) {
  return useSyncExternalStore(active ? gps.subscribe : never, active ? gps.getState : idle)
}

// Location is only asked for after a tap. A page that opens with permission already
// granted may start without one, because the phone will not ask again.
let allowed = false
const allowedListeners = new Set()

export function allowLocation() {
  allowed = true
  for (const listener of allowedListeners) listener()
}

export function useLocationAllowed() {
  useEffect(() => {
    navigator.permissions?.query({ name: 'geolocation' })
      .then((permission) => permission.state === 'granted' && allowLocation())
      .catch(() => {})
  }, [])
  return useSyncExternalStore((listener) => {
    allowedListeners.add(listener)
    return () => allowedListeners.delete(listener)
  }, () => allowed)
}

export const GPS_HELP = {
  waiting: 'Finding your location…',
  denied: 'Location is blocked. Allow it for this app in your phone’s settings, then try again.',
  unavailable: 'Your location is not available right now.',
  imprecise: 'Your phone is only sharing a rough location. Turn on Precise Location for this app or browser in your phone’s settings.'
}
