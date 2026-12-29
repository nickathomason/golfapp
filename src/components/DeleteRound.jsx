import { useEffect, useRef, useState } from 'react'
import { supabase } from '../supabaseClient'
import { canDeleteRound } from '../rounds'

// Unsent scores, stats and pins this phone holds for a round that is gone
function forgetRound(roundId) {
  try {
    for (const name of ['unsentScores', 'draftStats', 'unsentPins']) window.localStorage.removeItem(`golf.${name}.${roundId}`)
  } catch {
    // Private browsing can refuse storage, and then there is nothing to clear
  }
}

// Shown to the round's creator. It stays hidden for a finished round, and until
// 30_delete_round.sql has been run.
export default function DeleteRound({ round, onDeleted }) {
  const [allowed, setAllowed] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)
  const sectionRef = useRef(null)

  useEffect(() => {
    let cancelled = false
    setAllowed(false)
    const check = async () => {
      const [applied, paid] = await Promise.all([
        supabase.from('schema_migrations').select('filename').eq('filename', '30_delete_round.sql'),
        supabase.from('points_ledger').select('round_id').eq('round_id', round.id).limit(1)
      ])
      if (cancelled || applied.error || paid.error || !applied.data.length) return
      setAllowed(canDeleteRound(round, paid.data.length > 0))
    }
    check()
    return () => {
      cancelled = true
    }
  }, [round.id, round.phase])

  // The question opens at the bottom of the screen, where the tab bar would cover its buttons
  useEffect(() => {
    if (confirming) sectionRef.current?.scrollIntoView({ block: 'center' })
  }, [confirming])

  const deleteRound = async () => {
    setBusy(true)
    setMessage(null)
    // The database skips a round it won't delete without an error, so ask which one went
    const { data, error } = await supabase.from('rounds').delete().eq('id', round.id).select('id')
    setBusy(false)
    if (error || !data?.length) {
      setMessage(`The round was not deleted: ${error?.message || 'it may be finished or already gone. Reload the app to check.'}`)
      return
    }
    forgetRound(round.id)
    onDeleted()
  }

  if (!allowed) return null

  return (
    <section ref={sectionRef} className="rounded-2xl border p-3 space-y-3">
      {message && <p className="text-sm text-red-700" role="alert">{message}</p>}
      {confirming ? (
        <>
          <p className="text-base" role="alert">Delete this round? Everyone&apos;s scores, bets and tracked shots in it are deleted too. This can&apos;t be undone.</p>
          <div className="flex gap-2">
            <button type="button" className="flex-1 min-h-[44px] rounded-lg border bg-white px-3 text-base disabled:opacity-50" disabled={busy} onClick={() => setConfirming(false)}>
              Keep round
            </button>
            <button type="button" className="flex-1 min-h-[44px] rounded-lg bg-red-700 px-3 text-base font-semibold text-white disabled:opacity-50" disabled={busy} onClick={deleteRound}>
              {busy ? 'Deleting…' : 'Delete round'}
            </button>
          </div>
        </>
      ) : (
        <button type="button" className="w-full min-h-[44px] text-base text-red-700" onClick={() => setConfirming(true)}>
          Delete round
        </button>
      )}
    </section>
  )
}
