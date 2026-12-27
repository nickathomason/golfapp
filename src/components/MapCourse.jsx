import { useEffect, useRef, useState } from 'react'
import {
  KIND_LABELS,
  POINT_KINDS,
  TRACE_KINDS,
  closesIntoShape,
  featureName,
  holeChecklist,
  replacedFeature
} from '../courseMap'
import { metersToYards } from '../geo'
import { GPS_HELP, allowLocation, gps, gradeAccuracy, useGpsPosition } from '../gpsPosition'
import { HERITAGE_HOLES, HERITAGE_TEE_OPTIONS } from '../heritage'
import { CAPTURE_SECONDS, averageReadings, usableReadings } from '../pointCapture'
import {
  addTracePoint,
  clearUnfinishedTrace,
  finishTrace,
  readUnfinishedTrace,
  saveUnfinishedTrace,
  traceLengthMeters
} from '../trace'
import { useWakeLock } from '../useWakeLock'
import HoleSketch from './HoleSketch'
import ImportNotes from './ImportNotes'
import NoteEditor from './NoteEditor'

const SAVE_TRACE_MS = 5000
const card = 'p-4 bg-white rounded-2xl shadow space-y-3'
const option = 'min-h-[52px] rounded-lg border bg-white px-2 py-2 text-base font-medium disabled:opacity-40'
const primary = 'min-h-[52px] rounded-xl bg-emerald-800 px-3 py-3 text-lg font-semibold text-white disabled:opacity-50'
const plain = 'min-h-[44px] rounded-lg border px-4 text-base'
const link = 'min-h-[44px] px-2 text-base text-blue-700 disabled:opacity-40'

const yards = (meters) => Math.round(metersToYards(meters))
const gradeText = (accuracy) => (accuracy == null ? 'accuracy unknown' : `${gradeAccuracy(accuracy)} GPS, ±${yards(accuracy)} yds`)

function GpsStatus({ position }) {
  const { status, reading } = position
  if (status === 'ready') {
    const weak = gradeAccuracy(reading.accuracy) === 'weak'
    return (
      <p className={`text-base font-medium ${weak ? 'text-amber-800' : 'text-emerald-800'}`} role="status">
        {weak ? 'Weak GPS' : gradeAccuracy(reading.accuracy) === 'good' ? 'Good GPS' : 'Fair GPS'}, ±{yards(reading.accuracy)} yds
      </p>
    )
  }
  const blocked = status === 'denied' || status === 'imprecise' || status === 'unavailable'
  return (
    <div className="space-y-2">
      <p className={`text-base ${blocked ? 'text-red-700' : 'text-gray-700'}`} role={blocked ? 'alert' : 'status'}>
        {GPS_HELP[status] || GPS_HELP.waiting}
      </p>
      {blocked && <button type="button" className={plain} onClick={() => gps.restart()}>Try again</button>}
    </div>
  )
}

// Counts down while the phone collects readings, then hands back one position or a problem
function Capture({ what, onDone, onCancel }) {
  const [left, setLeft] = useState(CAPTURE_SECONDS)
  const doneRef = useRef(onDone)
  doneRef.current = onDone
  useEffect(() => {
    const startedAt = Date.now()
    const timer = setInterval(() => {
      const remaining = CAPTURE_SECONDS - Math.floor((Date.now() - startedAt) / 1000)
      setLeft(Math.max(remaining, 0))
      if (remaining > 0) return
      clearInterval(timer)
      doneRef.current(averageReadings(usableReadings(gps.getState().recent, startedAt)))
    }, 200)
    return () => clearInterval(timer)
  }, [])
  return (
    <div className="space-y-3 text-center">
      <p className="text-lg font-semibold">Stand still</p>
      <p className="text-6xl font-bold tabular-nums" role="timer" aria-label={`${left} seconds left`}>{left}</p>
      <p className="text-base text-gray-700">Saving {what}</p>
      <button type="button" className={plain} onClick={onCancel}>Cancel</button>
    </div>
  )
}

function Tracing({ trace, courseId, position, onSave, onDiscard }) {
  const [points, setPoints] = useState(trace.points)
  const [paused, setPaused] = useState(Boolean(trace.resumed))
  const [hidden, setHidden] = useState(false)
  const [problem, setProblem] = useState(null)
  const [kept, setKept] = useState(true)
  const [discarding, setDiscarding] = useState(false)
  const screenOn = useWakeLock(true)
  const endedRef = useRef(false)
  const pointsRef = useRef(points)
  pointsRef.current = points
  const { reading } = position

  useEffect(() => {
    if (reading && !paused) setPoints((current) => addTracePoint(current, reading))
  }, [reading, paused])

  useEffect(() => {
    const save = () => {
      if (endedRef.current) return
      setKept(saveUnfinishedTrace(localStorage, {
        courseId, id: trace.id, hole: trace.hole, kind: trace.kind, label: trace.label, points: pointsRef.current
      }))
    }
    const timer = setInterval(save, SAVE_TRACE_MS)
    const onVisibility = () => {
      if (document.visibilityState === 'visible') return
      save()
      setPaused(true)
      setHidden(true)
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibility)
      save()
    }
  }, [courseId, trace])

  // From here on the copy kept on the phone is not wanted
  const end = (action) => {
    endedRef.current = true
    clearUnfinishedTrace(localStorage)
    action()
  }

  const stop = () => {
    const result = finishTrace(points, closesIntoShape(trace.kind))
    if (result.problem) setProblem(result.problem)
    else end(() => onSave(result))
  }

  return (
    <div className="space-y-3">
      <h3 className="text-lg font-bold">Tracing: {KIND_LABELS[trace.kind]}</h3>
      <p className="text-base text-gray-700">
        {closesIntoShape(trace.kind) ? 'Walk around the edge once. The last side closes itself.' : 'Walk along the line.'}
      </p>
      <p className="text-3xl font-bold tabular-nums">
        {points.length} <span className="text-base font-normal text-gray-700">points, {yards(traceLengthMeters(points))} yds walked</span>
      </p>
      <GpsStatus position={position} />
      {reading && !paused && gradeAccuracy(reading.accuracy) === 'weak' && (
        <p className="text-sm text-amber-800">No points are added while GPS is weak.</p>
      )}
      {!screenOn && <p className="text-sm text-amber-800">This phone will not hold its screen on. Tap it now and then so it does not lock.</p>}
      {!kept && <p className="text-sm text-red-700" role="alert">This phone is out of storage, so this outline is lost if the app closes.</p>}
      {problem && <p className="text-base text-red-700" role="alert">{problem}</p>}
      {paused ? (
        <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3">
          <p className="text-base text-amber-900" role="status">
            {hidden ? 'Tracing paused because the app was not on screen. ' : 'Tracing is paused. '}
            Go back to where you stopped, then continue.
          </p>
          <button type="button" className={`w-full ${primary}`} onClick={() => { setPaused(false); setHidden(false) }}>Continue</button>
        </div>
      ) : (
        <button type="button" className={`w-full ${primary}`} onClick={stop}>Stop and save</button>
      )}
      {discarding ? (
        <div className="flex gap-2">
          <button type="button" className="min-h-[44px] flex-1 rounded-lg bg-red-700 px-3 text-base text-white" onClick={() => end(onDiscard)}>Throw it away</button>
          <button type="button" className={`flex-1 ${plain}`} onClick={() => setDiscarding(false)}>Keep it</button>
        </div>
      ) : (
        <button type="button" className="min-h-[44px] w-full text-base text-red-700" onClick={() => setDiscarding(true)}>Cancel this outline</button>
      )}
    </div>
  )
}

function SavedItem({ feature, naming, busy, onNaming, onRename, onDelete, onRedo }) {
  const [label, setLabel] = useState(feature.label)
  const [deleting, setDeleting] = useState(false)
  const canName = ['bunker', 'water', 'aim_point', 'fairway', 'out_of_bounds'].includes(feature.kind)
  return (
    <li className="space-y-1 border-b py-2 last:border-b-0">
      <p className="text-base font-medium">{featureName(feature)}</p>
      <p className="text-sm text-gray-600">
        {feature.label && canName ? `${KIND_LABELS[feature.kind]}, ` : ''}{feature.shape === 'Point' ? '' : 'traced, '}{gradeText(feature.accuracy)}
      </p>
      {naming ? (
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            onRename(label)
          }}
        >
          <input
            className="min-h-[44px] min-w-0 flex-1 rounded-lg border px-3 text-base"
            aria-label={`Name for this ${KIND_LABELS[feature.kind].toLowerCase()}`}
            placeholder="Name (optional)"
            maxLength={60}
            autoComplete="off"
            value={label}
            onChange={(event) => setLabel(event.target.value)}
          />
          <button type="submit" className={plain}>Done</button>
        </form>
      ) : deleting ? (
        <div className="flex gap-2">
          <button type="button" className="min-h-[44px] rounded-lg bg-red-700 px-4 text-base text-white" onClick={onDelete}>Delete</button>
          <button type="button" className={plain} onClick={() => setDeleting(false)}>Keep</button>
        </div>
      ) : (
        <div className="-ml-2 flex">
          <button type="button" className={link} disabled={busy} onClick={onRedo}>Redo</button>
          {canName && <button type="button" className={link} disabled={busy} onClick={() => { setLabel(feature.label); onNaming() }}>Rename</button>}
          <button type="button" className="min-h-[44px] px-2 text-base text-red-700" disabled={busy} onClick={() => setDeleting(true)}>Delete</button>
        </div>
      )}
    </li>
  )
}

function MapHole({ hole, course, playerId, noteDrafts, resume, onHole, onChecklist }) {
  const { features } = course
  const position = useGpsPosition(true)
  // What is being done: { step: 'tees' | 'confirm' | 'capture' | 'trace', kind, ... }
  const [task, setTask] = useState(() => resume && { step: 'trace', ...resume, resumed: true })
  const [tees, setTees] = useState([])
  const [notice, setNotice] = useState(null)
  const [naming, setNaming] = useState(null)
  const here = features.filter((feature) => feature.hole === hole)
  const savedTees = here.filter((feature) => feature.kind === 'tee').map((feature) => feature.label)
  const { missing } = holeChecklist(features, hole)
  const ready = position.status === 'ready'

  const begin = (next) => {
    setNotice(null)
    setNaming(null)
    setTask(next)
  }
  // One of these is already saved, so ask before replacing it
  const beginOrConfirm = (next) => {
    const old = replacedFeature(features, hole, next.kind, '')
    begin(old ? { ...next, then: next.step, step: 'confirm', id: old.id } : next)
  }
  const beginTrace = (kind, extra = {}) => ({ step: 'trace', kind, id: crypto.randomUUID(), hole, points: [], ...extra })

  const redo = (feature) => {
    const target = { kind: feature.kind, id: feature.id, label: feature.label }
    begin(feature.shape === 'Point' ? { step: 'capture', ...target } : beginTrace(feature.kind, target))
  }

  const finishCapture = (result) => {
    setTask(null)
    if (result.problem) {
      setNotice({ error: true, text: result.problem })
      return
    }
    const spots = task.tees
      ? task.tees.map((label) => ({ label, id: replacedFeature(features, hole, 'tee', label)?.id || crypto.randomUUID() }))
      : [{ label: task.label, id: task.id || crypto.randomUUID() }]
    for (const spot of spots) {
      course.saveFeature({
        ...spot, hole, kind: task.kind, shape: 'Point', points: [result.point], accuracy: result.accuracy, source: 'gps_point'
      })
    }
    setTees([])
    setNotice({ text: `${task.tees ? `${task.tees.join(', ')} tee` : KIND_LABELS[task.kind]} saved: ${gradeText(result.accuracy)}.` })
    if (!task.id && ['bunker', 'water', 'aim_point'].includes(task.kind)) setNaming(spots[0].id)
  }

  const finishTracing = (result) => {
    course.saveFeature({
      id: task.id,
      hole,
      kind: task.kind,
      label: task.label,
      shape: closesIntoShape(task.kind) ? 'Polygon' : 'LineString',
      points: result.points,
      accuracy: result.accuracy,
      source: 'gps_trace'
    })
    setTask(null)
    setNotice({ text: `${KIND_LABELS[task.kind]} saved: ${gradeText(result.accuracy)}.` })
  }

  const busy = Boolean(task)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-2xl bg-emerald-900 p-2 text-white">
        <button type="button" className="min-h-[44px] min-w-[44px] text-3xl leading-none disabled:opacity-30" aria-label="Previous hole" disabled={busy || hole === 1} onClick={() => onHole(hole - 1)}>‹</button>
        <div className="text-center">
          <h2 className="text-2xl font-bold">Map hole {hole}</h2>
          <p className="text-sm">{missing.length ? `Needs ${missing.join(' and ')}` : 'Mapped'}</p>
        </div>
        <button type="button" className="min-h-[44px] min-w-[44px] text-3xl leading-none disabled:opacity-30" aria-label="Next hole" disabled={busy || hole === 18} onClick={() => onHole(hole + 1)}>›</button>
      </div>

      <div className={card}>
        {task?.step !== 'trace' && <GpsStatus position={position} />}
        {notice && <p className={`text-base ${notice.error ? 'text-red-700' : 'text-emerald-800'}`} role={notice.error ? 'alert' : 'status'}>{notice.text}</p>}

        {!task && (
          <>
            <h3 className="font-bold">Save the spot I’m standing on</h3>
            <div className="grid grid-cols-3 gap-2">
              {POINT_KINDS.map((kind) => (
                <button
                  key={kind}
                  type="button"
                  className={option}
                  disabled={!ready}
                  onClick={() => (kind === 'tee' ? begin({ step: 'tees', kind }) : beginOrConfirm({ step: 'capture', kind }))}
                >
                  {KIND_LABELS[kind]}
                </button>
              ))}
            </div>
            <h3 className="font-bold">Trace an outline by walking it</h3>
            <div className="grid grid-cols-3 gap-2">
              {TRACE_KINDS.map((kind) => (
                <button key={kind} type="button" className={option} disabled={!ready} onClick={() => beginOrConfirm(beginTrace(kind))}>
                  {KIND_LABELS[kind]}
                </button>
              ))}
            </div>
          </>
        )}

        {task?.step === 'tees' && (
          <fieldset className="space-y-3">
            <legend className="text-lg font-semibold">Which tees are here?</legend>
            <div className="grid grid-cols-2 gap-2">
              {HERITAGE_TEE_OPTIONS.map((tee) => (
                <button
                  key={tee}
                  type="button"
                  aria-pressed={tees.includes(tee)}
                  className={`min-h-[52px] rounded-lg border px-2 text-base ${tees.includes(tee) ? 'border-emerald-800 bg-emerald-800 text-white' : 'bg-white'}`}
                  onClick={() => setTees((current) => (current.includes(tee) ? current.filter((name) => name !== tee) : [...current, tee]))}
                >
                  {tee}{savedTees.includes(tee) ? ' (saved)' : ''}
                </button>
              ))}
            </div>
            {tees.some((tee) => savedTees.includes(tee)) && (
              <p className="text-base text-amber-800">This replaces the saved {tees.filter((tee) => savedTees.includes(tee)).join(' and ')} tee.</p>
            )}
            <div className="flex gap-2">
              <button type="button" className={`flex-1 ${primary}`} disabled={!tees.length || !ready} onClick={() => begin({ step: 'capture', kind: 'tee', tees })}>
                {tees.some((tee) => savedTees.includes(tee)) ? 'Replace' : 'Save here'}
              </button>
              <button type="button" className={plain} onClick={() => { setTees([]); setTask(null) }}>Cancel</button>
            </div>
          </fieldset>
        )}

        {task?.step === 'confirm' && (
          <div className="space-y-3">
            <p className="text-base">{KIND_LABELS[task.kind]} is already saved for this hole. Replace it?</p>
            <div className="flex gap-2">
              <button type="button" className={`flex-1 ${primary}`} onClick={() => begin({ ...task, step: task.then })}>Replace</button>
              <button type="button" className={`flex-1 ${plain}`} onClick={() => setTask(null)}>Keep it</button>
            </div>
          </div>
        )}

        {task?.step === 'capture' && (
          <Capture
            what={task.tees ? `${task.tees.join(', ')} tee` : KIND_LABELS[task.kind]}
            onDone={finishCapture}
            onCancel={() => setTask(null)}
          />
        )}

        {task?.step === 'trace' && (
          <Tracing
            key={task.id}
            trace={task}
            courseId={course.courseId}
            position={position}
            onSave={finishTracing}
            onDiscard={() => setTask(null)}
          />
        )}
      </div>

      {task?.step !== 'trace' && (
        <div className={card}>
          <h3 className="font-bold">Saved on this hole</h3>
          {here.length === 0 ? <p className="text-base text-gray-600">Nothing yet.</p> : (
            <>
              <HoleSketch features={features} hole={hole} />
              <ul>
                {here.map((feature) => (
                  <SavedItem
                    key={feature.id}
                    feature={feature}
                    naming={naming === feature.id}
                    busy={busy || !ready}
                    onNaming={() => setNaming(feature.id)}
                    onRename={(label) => {
                      if (label.trim() !== feature.label) course.renameFeature(feature.id, label)
                      setNaming(null)
                    }}
                    onDelete={() => course.removeFeature(feature.id)}
                    onRedo={() => redo(feature)}
                  />
                ))}
              </ul>
            </>
          )}
        </div>
      )}

      {!busy && course.notesReady && <NoteEditor course={course} hole={hole} playerId={playerId} drafts={noteDrafts} />}

      <button type="button" className={`w-full ${link}`} disabled={busy} onClick={onChecklist}>All 18 holes</button>
    </div>
  )
}

export default function MapCourse({ course, playerId, startHole, backLabel, onBack }) {
  const [unfinished, setUnfinished] = useState(() => readUnfinishedTrace(localStorage, course.courseId))
  const [hole, setHole] = useState(startHole)
  const [resume, setResume] = useState(null)
  const draftsRef = useRef({})
  const [importing, setImporting] = useState(false)
  const [notice, setNotice] = useState(null)
  const { waiting, refused, retry } = course.unsent

  // Opening this screen was a tap, so the phone may ask for location now
  useEffect(allowLocation, [])

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <button type="button" className="min-h-[44px] text-base text-blue-700" onClick={() => (importing ? setImporting(false) : onBack(hole))}>
        ‹ {importing ? 'All 18 holes' : backLabel}
      </button>

      {course.phoneFull && (
        <p className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800" role="alert">
          This phone is out of storage. New points last only while the app is open, so stay here until they are sent.
        </p>
      )}
      {waiting > 0 && (
        <div className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 ${refused ? 'border-red-300 bg-red-50 text-red-800' : 'border-amber-300 bg-amber-50 text-amber-900'}`} role="status">
          <p className="text-sm">{waiting} waiting to send{refused ? `: ${refused}` : '. They go when the signal is back.'}</p>
          <button type="button" className={plain} onClick={retry}>Send now</button>
        </div>
      )}

      {unfinished ? (
        <div className={card}>
          <h2 className="text-xl font-bold">Unfinished outline</h2>
          <p className="text-base text-gray-700">
            {KIND_LABELS[unfinished.kind]} on hole {unfinished.hole}, {unfinished.points.length} points. Pick up where you stopped?
          </p>
          <button
            type="button"
            className={`w-full ${primary}`}
            onClick={() => {
              setResume(unfinished)
              setHole(unfinished.hole)
              setUnfinished(null)
            }}
          >
            Resume
          </button>
          <button
            type="button"
            className="min-h-[44px] w-full text-base text-red-700"
            onClick={() => {
              clearUnfinishedTrace(localStorage)
              setUnfinished(null)
            }}
          >
            Throw it away
          </button>
        </div>
      ) : importing ? (
        <ImportNotes
          course={course}
          playerId={playerId}
          onDone={(text) => {
            setNotice(text)
            setImporting(false)
          }}
        />
      ) : hole ? (
        <MapHole
          key={hole}
          hole={hole}
          course={course}
          playerId={playerId}
          noteDrafts={draftsRef.current}
          resume={resume}
          onHole={(next) => { setResume(null); setHole(next) }}
          onChecklist={() => { setResume(null); setHole(null) }}
        />
      ) : (
        <div className={card}>
          <h2 className="text-xl font-bold">Map the course</h2>
          {notice && <p className="text-base text-emerald-800" role="status">{notice}</p>}
          {course.notesReady && (
            <button type="button" className={plain} onClick={() => { setNotice(null); setImporting(true) }}>Import notes</button>
          )}
          <ul>
            {HERITAGE_HOLES.map((row) => {
              const { mapped, missing } = holeChecklist(course.features, row.hole)
              return (
                <li key={row.hole} className="border-b last:border-b-0">
                  <button type="button" className="flex min-h-[52px] w-full items-center justify-between gap-3 text-left text-base" onClick={() => setHole(row.hole)}>
                    <span className="shrink-0 font-medium">Hole {row.hole}</span>
                    <span className={`text-right text-sm ${mapped ? 'text-emerald-800' : 'text-gray-600'}`}>
                      {mapped ? '✓ Mapped' : `Needs ${missing.join(' and ')}`}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
