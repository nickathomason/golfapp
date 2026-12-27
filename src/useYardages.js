import { useEffect, useMemo, useRef, useState } from 'react'
import { distanceYards } from './geo'
import { allowLocation, gps, gradeAccuracy, useGpsPosition, useLocationAllowed } from './gpsPosition'
import { readHole } from './holeGeometry'

const STORAGE_KEY = 'golf.yardages'
const MAX_AGE_MS = 15000
const CHECK_AGE_MS = 3000
const GREEN_KINDS = ['green', 'green_front', 'green_middle', 'green_back']

function readOn() {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'on'
  } catch {
    return false
  }
}

// Holds a position until the player has moved a yard or the accuracy grade changes, so the
// numbers do not flicker while standing still.
function useSteady(reading) {
  const ref = useRef(null)
  const last = ref.current
  const same = reading && last && distanceYards(last, reading) < 1
    && gradeAccuracy(last.accuracy) === gradeAccuracy(reading.accuracy)
  if (!same) ref.current = reading
  return ref.current
}

// Distances for one hole from where the player is standing. Location runs only while this is
// on screen, switched on, and the hole's green is mapped.
export function useYardages(features, holeNumber) {
  const [on, setOn] = useState(readOn)
  const allowed = useLocationAllowed()
  const holeFeatures = useMemo(() => features.filter((feature) => feature.hole === holeNumber), [features, holeNumber])
  const greenPoint = holeFeatures.find((feature) => GREEN_KINDS.includes(feature.kind))?.points[0] || null
  const mapped = Boolean(greenPoint)
  const running = mapped && on && allowed
  const { status, reading } = useGpsPosition(running)
  const steady = useSteady(reading)

  // Phones can stop reporting while someone stands still, so an old reading asks for a new one
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!running) return undefined
    const timer = setInterval(() => {
      setNow(Date.now())
      const last = gps.getState()
      if (last.status === 'ready' && Date.now() - last.reading.at > MAX_AGE_MS) gps.restart()
    }, CHECK_AGE_MS)
    return () => clearInterval(timer)
  }, [running])
  const fresh = Boolean(reading) && Math.max(now, Date.now()) - reading.at <= MAX_AGE_MS
  const usable = running && fresh && status === 'ready'

  const view = useMemo(() => (usable ? readHole(steady, holeFeatures) : null), [usable, steady, holeFeatures])

  const choose = (value) => {
    if (value) allowLocation()
    setOn(value)
    try {
      localStorage.setItem(STORAGE_KEY, value ? 'on' : 'off')
    } catch {
      // Private browsing can refuse storage. The choice still holds for this visit.
    }
  }

  return {
    mapped,
    greenPoint,
    holeFeatures,
    running,
    status,
    view,
    accuracy: usable ? steady.accuracy : null,
    position: usable ? steady : null,
    turnOn: () => choose(true),
    turnOff: () => choose(false)
  }
}
