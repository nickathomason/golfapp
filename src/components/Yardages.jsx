import { metersToYards } from '../geo'
import { GPS_HELP, gps, gradeAccuracy } from '../gpsPosition'
import { hazardText, showYards } from '../holeGeometry'
import { useYardages } from '../useYardages'

function Distance({ label, yards, weak, main, hud }) {
  if (yards == null) return null
  return (
    <div className="min-w-0 text-center">
      <p className={`text-sm font-medium ${hud ? 'text-white/80' : 'text-gray-600'}`}>{weak ? `${label}, about` : label}</p>
      <p className={`font-bold leading-none tabular-nums ${main ? 'text-6xl' : 'text-3xl'}`}>{showYards(yards, weak)}</p>
    </div>
  )
}

// Distances to the green and to trouble, under the hole bar. Nothing shows on an unmapped hole.
export default function Yardages({ features, hole, tone = 'light' }) {
  const hud = tone === 'hud'
  const yardages = useYardages(features, hole)
  const { mapped, running, status, view, accuracy } = yardages
  if (!mapped) return null

  const card = hud ? 'hole-hud-glass rounded-3xl px-3 py-2 text-white' : 'rounded-2xl border bg-white px-3 py-2'
  const muted = hud ? 'text-white/80' : 'text-gray-600'
  const warn = hud ? 'text-amber-200' : 'text-amber-800'
  const button = `min-h-[44px] rounded-lg px-4 text-base ${hud ? 'border border-white/30' : 'border'}`

  if (!running) {
    return (
      <button
        type="button"
        className={`w-full min-h-[44px] rounded-2xl text-base font-medium ${hud ? 'hole-hud-glass text-lime-200' : 'border bg-white text-blue-700'}`}
        onClick={yardages.turnOn}
      >
        Show yardages
      </button>
    )
  }

  const grade = accuracy == null ? null : gradeAccuracy(accuracy)
  const weak = grade === 'weak'
  const blocked = ['denied', 'unavailable', 'imprecise'].includes(status)

  return (
    <section className={card} aria-label="Yardages">
      {!view ? (
        <div className="flex flex-wrap items-center gap-x-3 py-2">
          <p className={`min-w-0 flex-1 text-base ${blocked ? warn : muted}`} role="status">{blocked ? GPS_HELP[status] : GPS_HELP.waiting}</p>
          {blocked && <button type="button" className={button} onClick={() => gps.restart()}>Try again</button>}
        </div>
      ) : view.offHole || view.onGreen ? (
        <p className="py-2 text-center text-xl font-semibold">{view.onGreen ? 'On the green' : 'Not on this hole'}</p>
      ) : (
        <>
          <div className="flex items-end justify-around gap-2">
            <Distance label="Front" yards={view.front} weak={weak} hud={hud} />
            <Distance label="Middle" yards={view.middle} weak={weak} hud={hud} main />
            <Distance label="Back" yards={view.back} weak={weak} hud={hud} />
          </div>
          {view.target.kind === 'aim' && (
            <p className="mt-1 text-center text-lg font-semibold">
              {view.target.name}: {weak ? 'about ' : ''}{showYards(view.target.yards, weak)}
            </p>
          )}
          {view.hazards.length > 0 && (
            <ul className="mt-1 text-center text-base">
              {view.hazards.map((hazard) => <li key={hazard.id}>{hazardText(hazard, weak)}</li>)}
            </ul>
          )}
        </>
      )}
      <div className="flex items-center justify-between">
        <p className={`text-sm ${weak ? warn : muted}`}>
          {weak ? 'Weak GPS' : grade === 'fair' ? `±${Math.round(metersToYards(accuracy))} yds` : ''}
        </p>
        <button type="button" className={`-mr-1 min-h-[44px] px-1 text-sm ${hud ? 'text-lime-200' : 'text-blue-700'}`} onClick={yardages.turnOff}>
          Hide yardages
        </button>
      </div>
    </section>
  )
}
