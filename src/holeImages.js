import { isHeritageCourse } from './heritage'

const HERITAGE_HOLE_COUNT = 18

export function holeImageUrl(courseName, holeNumber) {
  if (!isHeritageCourse(courseName)) return null
  const hole = Number(holeNumber)
  if (!Number.isInteger(hole) || hole < 1 || hole > HERITAGE_HOLE_COUNT) return null
  return `/courses/heritage/hole-${String(hole).padStart(2, '0')}.jpg`
}

export function heritageNineLabel(holeNumber) {
  const hole = Number(holeNumber)
  if (!Number.isInteger(hole) || hole < 1 || hole > HERITAGE_HOLE_COUNT) return ''
  return hole <= 9 ? 'Legacy Nine' : 'Heritage Nine'
}

export function nearbyHoleNumbers(holeNumber, holeCount = HERITAGE_HOLE_COUNT) {
  const hole = Number(holeNumber)
  if (!Number.isInteger(hole)) return []
  return [hole - 1, hole + 1].filter((next) => next >= 1 && next <= holeCount)
}

export function preloadHoleImages(courseName, holeNumbers) {
  if (typeof Image === 'undefined') return
  for (const hole of holeNumbers || []) {
    const src = holeImageUrl(courseName, hole)
    if (!src) continue
    const image = new Image()
    image.decoding = 'async'
    image.src = src
  }
}
