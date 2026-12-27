import { supabase } from './supabaseClient'
import {
  HERITAGE_COURSE_NAME,
  HERITAGE_HOLES,
  cardFromLiveCourseRows
} from './heritage'

// The card saved in Supabase, or the built-in one when all 18 holes can't be read from there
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

  return HERITAGE_HOLES
}
