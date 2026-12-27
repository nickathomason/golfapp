import { supabase } from './supabaseClient'
import { isNetworkError } from './scoreSync'

const NEEDS_CONNECTION = 'Saving notes needs a connection. Your text is still here, so try again when the signal is back.'

// Saves a hole's note if nobody has changed it since it was opened. basedOn is the note as it
// was opened, or null when there was none. Resolves to { row }, { conflict } with the note that
// is there now, or { problem } to show the player.
export async function saveNote({ courseId, hole, notes, elevation, basedOn, playerId }) {
  const values = {
    notes,
    elevation_change_ft: elevation,
    updated_by: playerId,
    updated_at: new Date().toISOString()
  }
  const table = () => supabase.from('hole_knowledge')
  const { data, error } = basedOn
    ? await table().update(values).eq('course_id', courseId).eq('hole_number', hole).eq('updated_at', basedOn.updated_at).select()
    : await table().insert({ course_id: courseId, hole_number: hole, ...values }).select()
  const alreadyThere = error?.code === '23505'
  if (error && !alreadyThere) return { problem: isNetworkError(error.message) ? NEEDS_CONNECTION : error.message }
  if (data?.length) return { row: data[0] }

  const current = await table().select('*').eq('course_id', courseId).eq('hole_number', hole).maybeSingle()
  if (current.error) return { problem: isNetworkError(current.error.message) ? NEEDS_CONNECTION : current.error.message }
  if (current.data) return { conflict: current.data }
  return { problem: 'This note was deleted since you opened it. Save again to add it back.', deleted: true }
}
