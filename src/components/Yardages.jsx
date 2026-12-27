import { distanceYards, metersToYards } from '../geo'
import { GPS_HELP, gps, gradeAccuracy } from '../gpsPosition'
import { hazardText, showYards } from '../holeGeometry'
import { MIN_PLAYS_LIKE_YARDS, playsLike, playsLikeReason, windAlong, windWords } from '../playsLike'
import { useWeather } from '../weather'
import { useYardages } from '../useYardages'

const ON_TEE_YARDS = 30

function Distance({ label, yards, weak, main, pinned, hud }) {
  if (yards == null) return null
  const highlight = pinned ? (hud ? 'text-lime-300' : 'text-emerald-700') : ''
  return (
    <div className="min-w-0 text-center">
      <p className={`text-sm font-medium ${highlight || (hud ? 'text-white/80' : 'text-gray-600')}`}>
        {pinned ? `${label} pin` : label}{weak ? ', about' : ''}
      </p>
      <p className={`font-bold leading-none tabular-nums ${main ? 'text-6xl' : 'text-3xl'} ${highlight}`}>{showYards(yards, weak)}</p>
    </div>
  )
}

// bearing is the direction of play, so an arrow pointing up is a wind straight behind the player
function Weather({ weather, bearing, hud }) {
  const wind = bearing == null ? null : windAlong(weather.windSpeed, weather.windFrom, bearing)
  const time = new Date(weather.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  return (
    <p className={`mt-1 text-center text-sm ${hud ? 'text-white/90' : 'text-gray-700'}`}>
      {Math.round(weather.temperature)}°F, wind{' '}
      {wind && weather.windSpeed >= 1 && (
        <svg
          viewBox="0 0 24 24"
          className="mb-0.5 inline h-5 w-5"
          role="img"
          aria-label={windWords(wind).join(', ') || 'light'}
          style={{ transform: `rotate(${Math.round(weather.windFrom + 180 - bearing)}deg)` }}
        >
          <path d="M12 21V4M5 11l7-7 7 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}{' '}
      {Math.round(weather.windSpeed)} mph{Number.isFinite(weather.gusts) ? `, gusts ${Math.round(weather.gusts)}` : ''} at {time}.{' '}
      <a className="underline" href="https://open-meteo.com/" target="_blank" rel="noreferrer">Weather by Open-Meteo.com</a>
    </p>
  )
}

// Distances to the green and to trouble, under the hole bar. Nothing shows on an unmapped hole.
export default function Yardages({ features, hole, par, pin, elevationFeet = 0, tone = 'light', adviceAllowed = false }) {
  const hud = tone === 'hud'
  const yardages = useYardages(features, hole)
  const { mapped, running, status, view, accuracy } = yardages
  const weather = useWeather(running, yardages.greenPoint)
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
  const target = view?.target

  // Worked out for the shot being played: the aim point when there is one, otherwise the green
  const shot = target?.kind === 'aim' ? target.yards : view?.[pin] ?? view?.middle
  const wind = weather && target ? windAlong(weather.windSpeed, weather.windFrom, target.bearing) : null
  // The rise from tee to green says nothing about a shot from anywhere else
  const fromTee = par === 3 && yardages.position && yardages.holeFeatures.some((feature) => (
    feature.kind === 'tee' && distanceYards(feature.points[0], yardages.position) <= ON_TEE_YARDS
  ))
  const estimate = adviceAllowed && wind && !weak && shot >= MIN_PLAYS_LIKE_YARDS
    ? { yards: shot, wind, temperature: weather.temperature, elevationFeet: fromTee ? elevationFeet : 0 }
    : null
  const plays = estimate && (
    <p className="mt-1 text-center">
      <span className="text-xl font-bold">Plays {playsLike({ ...estimate, head: wind.head })}</span>
      <span className={`block text-sm ${muted}`}>Estimate: {playsLikeReason(estimate)}</span>
    </p>
  )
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
            <Distance label="Front" pinned={pin === 'front'} yards={view.front} weak={weak} hud={hud} />
            <Distance label="Middle" pinned={pin === 'middle'} yards={view.middle} weak={weak} hud={hud} main />
            <Distance label="Back" pinned={pin === 'back'} yards={view.back} weak={weak} hud={hud} />
          </div>
          {target.kind === 'aim' && (
            <p className="mt-1 text-center text-lg font-semibold">
              {target.name}: {weak ? 'about ' : ''}{showYards(target.yards, weak)}
            </p>
          )}
          {plays}
          {view.hazards.length > 0 && (
            <ul className="mt-1 text-center text-base">
              {view.hazards.map((hazard) => <li key={hazard.id}>{hazardText(hazard, weak)}</li>)}
            </ul>
          )}
        </>
      )}
      {weather && <Weather weather={weather} bearing={target?.bearing} hud={hud} />}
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
