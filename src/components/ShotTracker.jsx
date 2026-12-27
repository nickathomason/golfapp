import { useEffect, useMemo, useRef, useState } from 'react'
import { metersToYards } from '../geo'
import { GPS_HELP, allowLocation, gps, gradeAccuracy, useGpsPosition, useLocationAllowed } from '../gpsPosition'
import { STARTER_CLUBS, bestReading, hasPlace, isPutter, measureHole } from '../shots'
import { useBag } from '../useShots'

const DOUBLE_TAP_MS = 3000
const RESTART_MS = 3000
const GIVE_UP_MS = 8000
const UNDO_MS = 10000

// Waits for a usable reading, for as long as a player would stand over the ball
async function takeReading() {
  const startedAt = Date.now()
  let restarted = false
  while (Date.now() - startedAt < GIVE_UP_MS) {
    const reading = bestReading(gps.getState().recent, Date.now())
    if (reading) return reading
    if (gps.getState().status === 'denied') return null
    // A phone that has not moved can stop reporting. Starting again asks it for a new reading.
    if (!restarted && Date.now() - startedAt >= RESTART_MS) {
      restarted = true
      gps.restart()
    }
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  return null
}

const place = (reading) => ({ lat: reading.lat, lng: reading.lng, accuracy_m: Math.round(reading.accuracy * 100) / 100 })

function describe(shot) {
  const notes = []
  if (!hasPlace(shot)) notes.push('club only, not marked')
  if (shot.after_drop) notes.push('after a drop')
  if (shot.swing === 'partial') notes.push('partial swing')
  if (shot.mishit) notes.push('mishit')
  if (shot.weak) notes.push(`weak GPS, ±${Math.round(metersToYards(shot.accuracy_m))} yds`)
  return notes.join(', ')
}

function Toggle({ on, onClick, hud, children }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      className={`min-h-[44px] flex-1 rounded-lg border px-2 text-sm ${
        on ? hud ? 'border-lime-400 bg-lime-400 text-emerald-950' : 'border-emerald-800 bg-emerald-800 text-white'
          : hud ? 'border-white/25 bg-white/10' : 'bg-white'
      }`}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

function ShotFields({ shot, clubs, hud, onChange, onClub }) {
  // A club taken out of the bag since is still this shot's club
  const names = shot.club && !clubs.includes(shot.club) ? [...clubs, shot.club] : clubs
  return (
    <div className="space-y-2">
      <div className="flex gap-2" role="group" aria-label="About this shot">
        <Toggle hud={hud} on={shot.swing === 'partial'} onClick={() => onChange({ swing: shot.swing === 'partial' ? 'full' : 'partial' })}>Partial swing</Toggle>
        <Toggle hud={hud} on={shot.mishit} onClick={() => onChange({ mishit: !shot.mishit })}>Mishit</Toggle>
        <Toggle hud={hud} on={shot.after_drop} onClick={() => onChange({ after_drop: !shot.after_drop })}>After a drop</Toggle>
      </div>
      <div className="grid grid-cols-4 gap-2" role="group" aria-label="Club">
        {names.map((club) => (
          <Toggle key={club} hud={hud} on={shot.club === club} onClick={() => onClub(shot.club === club ? null : club)}>{club}</Toggle>
        ))}
      </div>
    </div>
  )
}

function UnsentShots({ store, hud }) {
  const { waiting, refused, kept } = store
  const bad = hud ? 'text-red-200' : 'text-red-700'
  return (
    <>
      {!kept && <p className={`text-sm ${bad}`} role="alert">This phone is out of storage. Keep the app open until these are sent.</p>}
      {waiting > 0 && <p className={`text-sm ${refused ? bad : hud ? 'text-white/75' : 'text-gray-600'}`} role="status">{waiting} {waiting === 1 ? 'shot' : 'shots'} waiting to send{refused ? `: ${refused}` : ''}</p>}
    </>
  )
}

const CHOICES = [
  { mode: 'clubs', label: 'Clubs only', detail: 'Tap each club on your score card.' },
  { mode: 'gps', label: 'Clubs and distances', detail: 'Mark each ball with GPS to see how far you hit it.' }
]

// The way in to tracking, and how to change it when only clubs are logged
function TrackingChoice({ store, mode, onMode, hud }) {
  const [choosing, setChoosing] = useState(false)
  const panelRef = useRef(null)
  useEffect(() => {
    if (choosing) panelRef.current?.scrollIntoView({ block: 'nearest' })
  }, [choosing])
  const choose = (next) => {
    if (next === 'gps') allowLocation()
    setChoosing(false)
    onMode(next)
  }
  const link = `min-h-[44px] px-1 text-base ${hud ? 'text-lime-200' : 'text-blue-700'}`

  if (choosing) {
    return (
      <section ref={panelRef} className={`scroll-mb-24 space-y-2 p-3 ${hud ? 'hole-hud-glass rounded-3xl text-white' : 'rounded-2xl border bg-white'}`} aria-label="Track my shots">
        <h3 className="text-base font-semibold">Track my shots</h3>
        {CHOICES.map((choice) => (
          <button
            key={choice.mode}
            type="button"
            aria-pressed={mode === choice.mode}
            className={`min-h-[52px] w-full rounded-xl border px-3 py-2 text-left ${
              mode === choice.mode
                ? hud ? 'border-lime-400 bg-white/10' : 'border-emerald-800 bg-emerald-50'
                : hud ? 'border-white/25 bg-white/10' : 'bg-white'
            }`}
            onClick={() => choose(choice.mode)}
          >
            <span className="block text-base font-semibold">{choice.label}</span>
            <span className={`block text-sm ${hud ? 'text-white/75' : 'text-gray-600'}`}>{choice.detail}</span>
          </button>
        ))}
        <p className={`text-sm ${hud ? 'text-white/75' : 'text-gray-600'}`}>Only you can see these.</p>
        <div className="flex justify-between">
          <button type="button" className={link} onClick={() => setChoosing(false)}>{mode === 'off' ? 'Not now' : 'Cancel'}</button>
          {mode !== 'off' && <button type="button" className={link} onClick={() => choose('off')}>Stop tracking</button>}
        </div>
      </section>
    )
  }
  if (mode === 'clubs') {
    return (
      <section className={`px-3 py-1 ${hud ? 'hole-hud-glass rounded-2xl text-white' : 'rounded-2xl border bg-white'}`} aria-label="Shot tracking">
        <div className="flex items-center justify-between gap-2">
          <p className="text-base">Logging clubs on your card</p>
          <button type="button" className={link} aria-label="Change shot tracking" onClick={() => setChoosing(true)}>Change</button>
        </div>
        <UnsentShots store={store} hud={hud} />
      </section>
    )
  }
  return (
    <button
      type="button"
      className={`min-h-[44px] w-full rounded-2xl text-base ${hud ? 'hole-hud-glass text-lime-200' : 'border bg-white text-blue-700'}`}
      onClick={() => (store.clubsAlone ? setChoosing(true) : choose('gps'))}
    >
      Track my shots
    </button>
  )
}

function GpsTracker({ round, playerId, hole, store, tone, onMode }) {
  const hud = tone === 'hud'
  const { shots, save, remove } = store
  const { clubs: bag } = useBag(playerId)
  const allowed = useLocationAllowed()
  const { status } = useGpsPosition(allowed)
  const [marking, setMarking] = useState(false)
  const [picking, setPicking] = useState(null) // the shot whose club is being picked
  const [editing, setEditing] = useState(null)
  const [undo, setUndo] = useState(null)
  const [message, setMessage] = useState(null)
  const lastTapRef = useRef(0)
  const here = useMemo(() => measureHole(shots.filter((shot) => shot.hole === hole)), [shots, hole])
  const clubs = bag?.length ? bag.map((row) => row.club) : STARTER_CLUBS

  useEffect(() => {
    setPicking(null)
    setEditing(null)
    setMessage(null)
  }, [hole])
  useEffect(() => {
    if (!undo) return undefined
    const timer = setTimeout(() => setUndo(null), UNDO_MS)
    return () => clearTimeout(timer)
  }, [undo])

  const noReading = () => setMessage(GPS_HELP[gps.getState().status === 'waiting' ? '' : gps.getState().status]
    || 'No GPS reading, so nothing was saved. Step into the open and try again.')

  const mark = async () => {
    const tappedAt = Date.now()
    if (marking || tappedAt - lastTapRef.current < DOUBLE_TAP_MS) return
    lastTapRef.current = tappedAt
    setMessage(null)
    setMarking(true)
    allowLocation()
    const reading = await takeReading()
    setMarking(false)
    if (!reading) {
      noReading()
      return
    }
    const shot = {
      id: crypto.randomUUID(),
      round_id: round.id,
      player_id: playerId,
      hole,
      club: null,
      ...place(reading),
      swing: 'full',
      mishit: false,
      after_drop: false,
      source: 'phone',
      marked_at: new Date(tappedAt).toISOString()
    }
    save(shot)
    setEditing(null)
    setPicking(shot.id)
    setUndo(shot.id)
    if (gradeAccuracy(reading.accuracy) === 'weak') setMessage('Saved, but GPS is weak here, so this distance may be off.')
  }

  const move = async (shot) => {
    setMessage(null)
    allowLocation()
    const reading = await takeReading()
    if (reading) save({ ...shot, ...place(reading) })
    else noReading()
  }

  const picked = here.find((shot) => shot.id === picking)
  const muted = hud ? 'text-white/75' : 'text-gray-600'
  const link = `min-h-[44px] px-1 text-base ${hud ? 'text-lime-200' : 'text-blue-700'}`
  const danger = `min-h-[44px] px-1 text-base ${hud ? 'text-red-300' : 'text-red-700'}`

  return (
    <>
      <section className={hud ? 'hole-hud-glass rounded-3xl p-3 text-white' : 'rounded-2xl border bg-white p-3'} aria-label="My shots">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-semibold">My shots on hole {hole}</h3>
          <button type="button" className={link} onClick={() => onMode('off')}>Stop tracking</button>
        </div>
        {here.length === 0 && <p className={`text-base ${muted}`}>Tap Mark shot at your ball, before you hit it. Mark the first putt with Putter.</p>}
        <ol>
          {here.map((shot) => (
            <li key={shot.id} className={`border-t ${hud ? 'border-white/15' : ''}`}>
              <button
                type="button"
                className="flex min-h-[48px] w-full items-center justify-between gap-3 text-left text-base"
                aria-expanded={editing === shot.id}
                onClick={() => {
                  setPicking(null)
                  setEditing(editing === shot.id ? null : shot.id)
                }}
              >
                <span>
                  {shot.number}. {shot.club || 'No club'}
                  {describe(shot) && <span className={`block text-sm ${muted}`}>{describe(shot)}</span>}
                </span>
                <span className="shrink-0 tabular-nums">
                  {shot.yards != null ? `${Math.round(shot.yards)} yds total` : isPutter(shot.club) ? 'On the green' : ''}
                </span>
              </button>
              {editing === shot.id && (
                <div className="pb-2">
                  <ShotFields shot={shot} clubs={clubs} hud={hud} onChange={(changes) => save({ ...shot, ...changes })} onClub={(club) => (club || hasPlace(shot)) && save({ ...shot, club })} />
                  <div className="flex flex-wrap justify-between">
                    <button type="button" className={link} onClick={() => move(shot)}>Move to where I am</button>
                    <button type="button" className={danger} onClick={() => remove(shot.id)}>Delete shot</button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ol>
        <UnsentShots store={store} hud={hud} />
      </section>

      {/* Room to scroll the last button clear of the bar below */}
      <div className="h-20 shrink-0" aria-hidden="true" />
      <div className={`fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 border-t px-3 py-2 ${hud ? 'border-white/15 bg-emerald-950 text-white' : 'bg-white'}`}>
        <div className="mx-auto max-w-lg space-y-2">
          {message && <p className={`text-sm ${hud ? 'text-amber-200' : 'text-amber-800'}`} role="alert">{message}</p>}
          {picked && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold">Shot {picked.number} saved. Which club?</h3>
                <button type="button" className={link} onClick={() => setPicking(null)}>Skip</button>
              </div>
              <ShotFields
                shot={picked}
                clubs={clubs}
                hud={hud}
                onChange={(changes) => save({ ...picked, ...changes })}
                onClub={(club) => {
                  save({ ...picked, club })
                  setPicking(null)
                }}
              />
            </div>
          )}
          <div className="flex gap-2">
            {undo && here.some((shot) => shot.id === undo) && (
              <button
                type="button"
                className={`min-h-[52px] rounded-xl border px-4 text-base ${hud ? 'border-white/30' : ''}`}
                onClick={() => {
                  remove(undo)
                  setUndo(null)
                  setPicking(null)
                }}
              >
                Undo
              </button>
            )}
            <button
              type="button"
              className={`min-h-[52px] flex-1 rounded-xl px-3 text-lg font-semibold ${hud ? 'bg-white text-emerald-950' : 'border border-emerald-800 text-emerald-900'}`}
              aria-disabled={marking}
              onClick={mark}
            >
              {marking ? 'Finding your ball…' : 'Mark shot'}
              {!marking && allowed && status === 'waiting' && <span className="block text-xs font-normal">Finding your location</span>}
            </button>
          </div>
        </div>
      </div>
    </>
  )
}

// Tracks this player's own shots, on their own phone. Off until they turn it on. Their clubs show
// on their score card, whichever way they track.
export default function ShotTracker({ mode, onMode, ...props }) {
  if (!props.store.ready) return null
  if (mode === 'gps') return <GpsTracker {...props} onMode={onMode} />
  return <TrackingChoice store={props.store} mode={mode} onMode={onMode} hud={props.tone === 'hud'} />
}
