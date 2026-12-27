import { useEffect, useRef, useState } from 'react'
import { measureHole, nextMarkTime, pickableClubs, shotName, shotsToGreen } from '../shots'
import { useBag } from '../useShots'

const DOUBLE_TAP_MS = 400

// Slides up over the page, so the score card stays one line tall. A tap logs the next shot, or
// changes the one picked at the top.
function ClubPicker({ hole, marks, shots, round, playerId, store, hud, onDone }) {
  const { clubs: bag } = useBag(playerId)
  const [chosenId, setChosenId] = useState(null)
  const dialogRef = useRef(null)
  const slotRef = useRef(null)
  const lastTap = useRef({ club: null, at: 0 })
  const chosen = shots.find((shot) => shot.id === chosenId) || null
  const last = shots[shots.length - 1]

  useEffect(() => {
    const dialog = dialogRef.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  useEffect(() => {
    slotRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [shots.length, chosenId])

  const close = () => dialogRef.current.close()
  const pick = (club) => {
    const now = Date.now()
    const doubleTap = lastTap.current.club === club && now - lastTap.current.at < DOUBLE_TAP_MS
    lastTap.current = { club, at: now }
    if (doubleTap) return
    if (chosen) {
      store.save({ ...chosen, club })
      setChosenId(null)
      return
    }
    store.save({
      id: crypto.randomUUID(),
      round_id: round.id,
      player_id: playerId,
      hole,
      club,
      lat: null,
      lng: null,
      accuracy_m: null,
      swing: 'full',
      mishit: false,
      after_drop: false,
      source: 'phone',
      marked_at: nextMarkTime(marks, now)
    })
  }
  const removeShot = () => {
    store.remove((chosen || last).id)
    setChosenId(null)
  }

  const link = `min-h-[44px] px-1 text-base font-semibold disabled:opacity-40 ${hud ? 'text-lime-200' : 'text-blue-700'}`
  const slot = (active) => `min-h-[52px] min-w-[5.5rem] flex-1 rounded-xl border-2 px-2.5 py-1 text-left ${
    active
      ? hud ? 'border-dashed border-lime-400 text-lime-200' : 'border-dashed border-emerald-700 text-emerald-800'
      : hud ? 'border-white/20 bg-white/10' : 'border-gray-300 bg-gray-50'
  }`

  return (
    <dialog
      ref={dialogRef}
      aria-label={`My clubs, hole ${hole}`}
      className={`mx-auto mb-0 mt-auto max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border-t backdrop:bg-black/50 ${
        hud ? 'border-white/20 bg-emerald-950 text-white' : 'border-gray-200 bg-white text-gray-900'
      }`}
      onClick={(event) => event.target === dialogRef.current && close()}
      onClose={() => !dialogRef.current?.open && onDone()}
    >
      <div className="space-y-3 px-3.5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-lg font-bold">My clubs, hole {hole}</h3>
          <button type="button" className={link} onClick={close}>Done</button>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Shots">
          {shots.map((shot, index) => (
            <button
              key={shot.id}
              type="button"
              ref={shot === chosen ? slotRef : null}
              aria-pressed={shot === chosen}
              className={slot(shot === chosen)}
              onClick={() => setChosenId(shot === chosen ? null : shot.id)}
            >
              <span className="block text-xs opacity-75">{shotName(index)}</span>
              <span className="block break-words font-bold leading-tight">{shot.club || 'No club'}</span>
            </button>
          ))}
          <button type="button" ref={chosen ? null : slotRef} aria-pressed={!chosen} className={slot(!chosen)} onClick={() => setChosenId(null)}>
            <span className="block text-xs opacity-75">{shotName(shots.length)}</span>
            <span className="block font-bold leading-tight">Pick club</span>
          </button>
        </div>
        <div className="grid grid-cols-4 gap-1.5 min-[360px]:grid-cols-5" role="group" aria-label={`Club for ${shotName(chosen ? shots.indexOf(chosen) : shots.length)} shot`}>
          {pickableClubs(bag).map((club) => (
            <button
              key={club}
              type="button"
              aria-pressed={chosen ? chosen.club === club : undefined}
              className={`min-h-[46px] min-w-0 break-words rounded-lg border px-0.5 text-sm font-semibold leading-tight ${
                chosen?.club === club
                  ? hud ? 'border-lime-400 bg-lime-400 text-emerald-950' : 'border-emerald-800 bg-emerald-800 text-white'
                  : hud ? 'border-white/20 bg-white/10 active:bg-white/25' : 'border-gray-300 bg-white active:bg-gray-200'
              }`}
              onClick={() => pick(club)}
            >
              {club}
            </button>
          ))}
          <button type="button" className={`col-span-2 ${link}`} disabled={!last} onClick={removeShot}>
            {chosen ? 'Remove shot' : 'Undo last'}
          </button>
        </div>
      </div>
    </dialog>
  )
}

// The clubs this player hit on one hole, as one line on their own score card. Putts are counted
// elsewhere, so the list stops at the green.
export default function ClubLog({ hole, scored, store, mode, round, playerId, tone }) {
  const [open, setOpen] = useState(false)
  const hud = tone === 'hud'
  const marks = measureHole(store.shots.filter((shot) => shot.hole === hole))
  const shots = shotsToGreen(marks)
  // With GPS on, the first shot is marked at the ball and only then shows here
  if (mode === 'gps' && !shots.length && !open) return null

  const names = shots.map((shot) => shot.club || 'No club')
  const action = !shots.length ? '+ Add tee club' : scored ? 'Edit' : `+ ${shotName(shots.length)}`
  return (
    <>
      <button
        type="button"
        className={`mt-2 flex min-h-[44px] w-full items-center gap-2 border-t pt-2 text-left text-sm ${hud ? 'border-white/15' : ''}`}
        aria-haspopup="dialog"
        aria-label={shots.length ? `My clubs: ${names.join(', ')}. ${scored ? 'Edit' : `Add ${shotName(shots.length)} club`}` : 'Add tee club'}
        onClick={() => setOpen(true)}
      >
        {shots.length > 0 && (
          <span className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
            {shots.map((shot, index) => (
              <span key={shot.id} className="flex min-w-0 items-center gap-1.5">
                <span className={`min-w-0 break-words rounded-lg border px-2.5 py-1.5 font-semibold ${hud ? 'border-white/20 bg-white/10' : 'bg-gray-50'} ${shot.club ? '' : 'opacity-70'}`}>
                  {names[index]}
                </span>
                {index < shots.length - 1 && <span className="opacity-50" aria-hidden="true">›</span>}
              </span>
            ))}
          </span>
        )}
        <span className={`shrink-0 ${hud ? 'text-lime-200' : 'text-blue-700'}`}>{action}</span>
      </button>
      {open && (
        <ClubPicker hole={hole} marks={marks} shots={shots} round={round} playerId={playerId} store={store} hud={hud} onDone={() => setOpen(false)} />
      )}
    </>
  )
}
