import { supabase } from './supabaseClient'
import {
  HERITAGE_COURSE_NAME,
  HERITAGE_HOLES,
  cardFromLiveCourseRows,
  mergeHeritageCard
} from './heritage'

export async function loadHeritageHoles() {
  const { data: courseRows } = await supabase.from('courses').select('id, name')
  const heritageCourse = (courseRows || []).find(
    (course) => String(course.name || '').trim().toLowerCase() === HERITAGE_COURSE_NAME.toLowerCase()
  )
  if (!heritageCourse) return HERITAGE_HOLES

  const { data: liveHoleRows, error: liveHoleError } = await supabase
    .from('course_holes')
    .select('id, hole_number, par, handicap')
    .eq('course_id', heritageCourse.id)

  if (!liveHoleError && liveHoleRows?.length === 18) {
    const [{ data: teeRows, error: teeError }, { data: yardRows, error: yardError }] = await Promise.all([
      supabase.from('course_tees').select('id, tee_name, color').eq('course_id', heritageCourse.id),
      supabase
        .from('course_hole_yardages')
        .select('course_hole_id, course_tee_id, yardage')
        .in('course_hole_id', liveHoleRows.map((hole) => hole.id))
    ])
    if (!teeError && !yardError) {
      return cardFromLiveCourseRows(liveHoleRows, teeRows, yardRows) || HERITAGE_HOLES
    }
  }

  const [{ data: holeRows, error: holeError }, { data: yardRows, error: yardError }] = await Promise.all([
    supabase.from('course_holes').select('hole, par, stroke_index').eq('course_id', heritageCourse.id),
    supabase.from('course_tee_yards').select('tee_set, hole, yards').eq('course_id', heritageCourse.id)
  ])
  if (!holeError && !yardError) return mergeHeritageCard(holeRows, yardRows)
  return HERITAGE_HOLES
}
