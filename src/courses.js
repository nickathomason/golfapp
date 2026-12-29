import { BEARS_BEST_COURSE_NAME, BEARS_BEST_HOLES, BEARS_BEST_RATINGS, BEARS_BEST_TEE_OPTIONS } from './bearsBest'
import { HERITAGE_COURSE_NAME, HERITAGE_HOLES, HERITAGE_RATINGS, HERITAGE_TEE_OPTIONS } from './heritage'

const DEFAULT_TEE_OPTIONS = ['Gold', 'Blue', 'Member', 'White', 'Red']

const COURSES = [
  { name: HERITAGE_COURSE_NAME, tees: HERITAGE_TEE_OPTIONS, ratings: HERITAGE_RATINGS, holes: HERITAGE_HOLES },
  { name: BEARS_BEST_COURSE_NAME, alias: "Bear's Best", tees: BEARS_BEST_TEE_OPTIONS, ratings: BEARS_BEST_RATINGS, holes: BEARS_BEST_HOLES }
]

export const COURSE_NAMES = COURSES.map((card) => card.name)

// A round's course can be typed by hand, so apostrophes, spaces and capitals don't count
const plain = (name) => String(name || '').toLowerCase().replace(/[^a-z0-9]/g, '')

// The scorecard of a course the app knows, or null
export function courseCard(name) {
  const wanted = plain(name)
  if (!wanted) return null
  return COURSES.find((card) => wanted === plain(card.name) || wanted === plain(card.alias)) || null
}

export function sameCourse(a, b) {
  return plain(courseCard(a)?.name || a) === plain(courseCard(b)?.name || b)
}

// The saved course names plus any built-in course that isn't among them
export function courseChoices(savedNames) {
  return [...savedNames, ...COURSE_NAMES.filter((name) => !savedNames.some((saved) => sameCourse(saved, name)))]
    .sort((a, b) => a.localeCompare(b))
}

export function teeOptionsForCourse(name) {
  return courseCard(name)?.tees || DEFAULT_TEE_OPTIONS
}

export function teeYards(card, tee) {
  return card.holes.reduce((total, hole) => total + (hole.yards[tee] || 0), 0)
}

// The tee to start from on another course: the one with the same name, or the nearest in length
export function matchingTee(tee, fromCourse, toCourse) {
  const to = courseCard(toCourse)
  if (!to || to.tees.includes(tee)) return tee
  const from = courseCard(fromCourse)
  if (!from?.tees.includes(tee)) return 'White'
  const yards = teeYards(from, tee)
  const gap = (option) => Math.abs(teeYards(to, option) - yards)
  return to.tees.reduce((best, option) => (gap(option) < gap(best) ? option : best))
}
