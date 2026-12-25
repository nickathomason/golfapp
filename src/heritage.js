export const HERITAGE_COURSE_NAME = 'Heritage Golf Links'

export const DEFAULT_TEE_OPTIONS = ['Gold', 'Blue', 'Member', 'White', 'Red']
export const HERITAGE_TEE_OPTIONS = ['Black', 'Blue', 'Member', 'White', 'Red']

export const HERITAGE_HOLES = [
  { hole: 1, par: 5, strokeIndex: 9, yards: { Black: 528, Blue: 492, Member: 492, White: 455, Red: 427 } },
  { hole: 2, par: 4, strokeIndex: 7, yards: { Black: 381, Blue: 347, Member: 347, White: 311, Red: 206 } },
  { hole: 3, par: 3, strokeIndex: 17, yards: { Black: 143, Blue: 116, Member: 116, White: 92, Red: 66 } },
  { hole: 4, par: 4, strokeIndex: 1, yards: { Black: 431, Blue: 416, Member: 345, White: 345, Red: 276 } },
  { hole: 5, par: 3, strokeIndex: 11, yards: { Black: 253, Blue: 221, Member: 171, White: 171, Red: 123 } },
  { hole: 6, par: 4, strokeIndex: 15, yards: { Black: 391, Blue: 362, Member: 362, White: 338, Red: 197 } },
  { hole: 7, par: 4, strokeIndex: 5, yards: { Black: 417, Blue: 390, Member: 390, White: 359, Red: 316 } },
  { hole: 8, par: 5, strokeIndex: 13, yards: { Black: 515, Blue: 492, Member: 492, White: 439, Red: 398 } },
  { hole: 9, par: 4, strokeIndex: 3, yards: { Black: 442, Blue: 421, Member: 377, White: 377, Red: 306 } },
  { hole: 10, par: 4, strokeIndex: 14, yards: { Black: 363, Blue: 355, Member: 355, White: 317, Red: 271 } },
  { hole: 11, par: 3, strokeIndex: 8, yards: { Black: 237, Blue: 220, Member: 182, White: 182, Red: 135 } },
  { hole: 12, par: 4, strokeIndex: 6, yards: { Black: 414, Blue: 395, Member: 366, White: 366, Red: 284 } },
  { hole: 13, par: 4, strokeIndex: 16, yards: { Black: 371, Blue: 340, Member: 340, White: 313, Red: 261 } },
  { hole: 14, par: 5, strokeIndex: 12, yards: { Black: 538, Blue: 511, Member: 511, White: 492, Red: 437 } },
  { hole: 15, par: 5, strokeIndex: 4, yards: { Black: 496, Blue: 474, Member: 474, White: 419, Red: 387 } },
  { hole: 16, par: 3, strokeIndex: 18, yards: { Black: 123, Blue: 115, Member: 115, White: 106, Red: 93 } },
  { hole: 17, par: 4, strokeIndex: 10, yards: { Black: 406, Blue: 377, Member: 377, White: 344, Red: 279 } },
  { hole: 18, par: 4, strokeIndex: 2, yards: { Black: 426, Blue: 409, Member: 409, White: 324, Red: 192 } }
]

export function isHeritageCourse(name) {
  return String(name || '').trim().toLowerCase() === HERITAGE_COURSE_NAME.toLowerCase()
}

export function teeOptionsForCourse(courseName) {
  return isHeritageCourse(courseName) ? HERITAGE_TEE_OPTIONS : DEFAULT_TEE_OPTIONS
}

export function yardsForTee(hole, teeSet) {
  if (!hole || !HERITAGE_TEE_OPTIONS.includes(teeSet)) return null
  return hole.yards[teeSet] ?? null
}

export function sumHoleScores(scoresByHole, fromHole, toHole) {
  let total = 0
  let filled = 0
  for (let hole = fromHole; hole <= toHole; hole += 1) {
    const strokes = scoresByHole[hole]
    if (Number.isInteger(strokes) && strokes > 0) {
      total += strokes
      filled += 1
    }
  }
  return { total, filled, holeCount: toHole - fromHole + 1 }
}

export function parseStrokeInput(value) {
  const trimmed = String(value ?? '').trim()
  if (trimmed === '') return { ok: true, strokes: null }
  if (!/^\d+$/.test(trimmed)) return { ok: false, message: 'Enter a whole number from 1 to 20.' }
  const strokes = Number(trimmed)
  if (strokes < 1 || strokes > 20) return { ok: false, message: 'Enter a whole number from 1 to 20.' }
  return { ok: true, strokes }
}

export function mergeHeritageCard(holeRows, yardRows) {
  if (!holeRows || holeRows.length !== 18) return HERITAGE_HOLES
  const yardsByHole = {}
  for (const row of yardRows || []) {
    if (!yardsByHole[row.hole]) yardsByHole[row.hole] = {}
    yardsByHole[row.hole][row.tee_set] = row.yards
  }
  return holeRows
    .slice()
    .sort((a, b) => a.hole - b.hole)
    .map((row) => ({
      hole: row.hole,
      par: row.par,
      strokeIndex: row.stroke_index,
      yards: yardsByHole[row.hole] || HERITAGE_HOLES[row.hole - 1].yards
    }))
}

export function cardFromLiveCourseRows(holeRows, teeRows, yardRows) {
  if (!holeRows || holeRows.length !== 18) return null
  const teeNameById = {}
  for (const tee of teeRows || []) {
    const raw = String(tee.tee_name || tee.color || '').trim()
    const matched = HERITAGE_TEE_OPTIONS.find((name) => name.toLowerCase() === raw.toLowerCase())
    if (matched) teeNameById[tee.id] = matched
  }
  const holeNumberById = {}
  for (const hole of holeRows) holeNumberById[hole.id] = hole.hole_number

  const yardsByHole = {}
  for (const row of yardRows || []) {
    const holeNumber = holeNumberById[row.course_hole_id]
    const teeName = teeNameById[row.course_tee_id]
    if (!holeNumber || !teeName) continue
    if (!yardsByHole[holeNumber]) yardsByHole[holeNumber] = {}
    yardsByHole[holeNumber][teeName] = row.yardage
  }

  return holeRows
    .slice()
    .sort((a, b) => a.hole_number - b.hole_number)
    .map((row) => ({
      hole: row.hole_number,
      par: row.par,
      strokeIndex: row.handicap,
      yards: {
        ...HERITAGE_HOLES[row.hole_number - 1].yards,
        ...(yardsByHole[row.hole_number] || {})
      }
    }))
}
