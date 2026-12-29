import { useEffect, useMemo, useState } from 'react'
import { COURSE_NAMES } from '../courses'
import { listNames } from '../payouts'
import { loadHeritageHoles } from '../loadCourseHoles'
import { MIN_ROUNDS_FOR_TREND, fetchAllRows, formatStat, seasonStats } from '../seasonStats'
import { supabase } from '../supabaseClient'
import TrendChart from './TrendChart'

const SCORE_COLUMNS = 'round_id, hole, strokes, putts, drive_result, fairway_bunker, greenside_bunker, hazard_water, drop_shots, out_of_bounds'
const cardClass = 'bg-white p-4 rounded-2xl shadow space-y-3'
const count = (number, one, many = `${one}s`) => `${number} ${number === 1 ? one : many}`

// How much is behind a figure
function basis(stat) {
  const rounds = count(stat.rounds, 'round')
  if (stat.key === 'toPar') return count(stat.rounds, 'full round')
  if (stat.format === 'count') return `${stat.amount} entered, ${rounds} with any`
  if (stat.format === 'percent') return `${stat.amount} of ${count(stat.count, stat.of)}, ${rounds}`
  return `${count(stat.count, stat.of)}, ${rounds}`
}

function Verdict({ verdict }) {
  if (verdict === 'better') return <span className="block text-sm font-medium text-emerald-800">▲ Better</span>
  if (verdict === 'worse') return <span className="block text-sm font-medium text-red-700">▼ Worse</span>
  if (verdict === 'same') return <span className="block text-sm text-gray-600">Same</span>
  return null
}

function HoleList({ title, holes }) {
  return (
    <div>
      <h4 className="font-semibold">{title}</h4>
      <ul>
        {holes.map((entry) => (
          <li key={entry.hole} className="border-t py-2">
            <span className="flex justify-between gap-2">
              <span>Hole {entry.hole}</span>
              <span className="font-semibold tabular-nums">{formatStat('toPar', entry.toPar)}</span>
            </span>
            <span className="block text-sm text-gray-600">Par {entry.par}, {count(entry.plays, 'round')}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

async function loadPlayer(playerId) {
  const [played, scores, holes] = await Promise.all([
    // Starting from round_players leaves out scores from a round the player was removed from
    fetchAllRows((from, to) => supabase
      .from('round_players')
      .select('round_id, rounds(id, played_on, created_at, course, phase)')
      .eq('player_id', playerId)
      .order('round_id')
      .range(from, to)),
    fetchAllRows((from, to) => supabase
      .from('scores')
      .select(SCORE_COLUMNS)
      .eq('player_id', playerId)
      .order('round_id')
      .order('hole')
      .range(from, to)),
    loadHeritageHoles()
  ])
  const error = played.error || scores.error
  if (error) return { error }
  return { rounds: played.data.map((row) => row.rounds).filter(Boolean), rows: scores.data, holes }
}

// A player's figures over all their finished rounds. Give it a key of the player's id.
export default function PlayerStats({ playerId, name, isMe }) {
  const [loaded, setLoaded] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const [chosen, setChosen] = useState(null)

  useEffect(() => {
    let cancelled = false
    setLoaded(null)
    loadPlayer(playerId).catch((error) => ({ error })).then((result) => {
      if (!cancelled) setLoaded(result)
    })
    return () => {
      cancelled = true
    }
  }, [playerId, attempt])

  const season = useMemo(
    () => (loaded && !loaded.error ? seasonStats(loaded.rounds, loaded.rows, loaded.holes) : null),
    [loaded]
  )

  const title = (
    <div>
      <h3 className="text-xl font-bold">{isMe ? 'My game' : `${name}'s game`}</h3>
      {!isMe && <p className="text-sm text-gray-600">Rounds you were both in</p>}
    </div>
  )

  if (!loaded) return <div className={cardClass}>{title}<p className="text-sm text-gray-600">Loading stats…</p></div>
  if (loaded.error) {
    return (
      <div className={cardClass}>
        {title}
        <p className="text-sm text-red-700" role="alert">The stats could not be loaded: {loaded.error.message}</p>
        <button type="button" className="min-h-[44px] px-4 py-2 bg-emerald-800 text-white rounded-lg text-base" onClick={() => setAttempt(attempt + 1)}>
          Retry
        </button>
      </div>
    )
  }

  const howToRecord = 'To record putts, tee shots, bunkers and penalties, tap “Putts, tee shot, note” under a player’s name while scoring.'
  if (season.rounds === 0) {
    return (
      <div className={cardClass}>
        {title}
        <p className="text-base">
          No finished rounds with scores yet. Stats appear once a round has been scored and confirmed.
        </p>
        <p className="text-sm text-gray-600">{howToRecord}</p>
      </div>
    )
  }

  const charted = season.stats.filter((stat) => stat.recent.length > 0)
  const current = charted.find((stat) => stat.key === chosen) || charted[0]
  const missing = season.stats.some((stat) => stat.rounds === 0)

  return (
    <div className="space-y-4">
      <div className={cardClass}>
        {title}
        <table className="w-full text-base">
          <thead>
            <tr className="border-b text-sm text-gray-600">
              <th scope="col" className="py-2 text-left font-medium">{count(season.rounds, 'round')}</th>
              <th scope="col" className="w-20 py-2 text-right font-medium">Average</th>
              <th scope="col" className="w-20 py-2 text-right font-medium">Last 5</th>
            </tr>
          </thead>
          <tbody>
            {season.stats.map((stat) => (
              <tr key={stat.key} className="border-b align-top last:border-b-0">
                <th scope="row" className="py-2 pr-2 text-left font-medium">
                  {stat.label}
                  <span className="block text-sm font-normal text-gray-600">{stat.rounds ? basis(stat) : 'Nothing recorded yet'}</span>
                </th>
                <td className="py-2 text-right font-semibold tabular-nums">
                  {stat.rounds ? formatStat(stat.format, stat.average) : '–'}
                </td>
                <td className="py-2 text-right tabular-nums">
                  {stat.rounds >= MIN_ROUNDS_FOR_TREND ? formatStat(stat.format, stat.lastFive) : '–'}
                  <Verdict verdict={stat.verdict} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="space-y-2 text-sm text-gray-600">
          <p>
            Score to par, fairways, greens and the par 3, 4 and 5 figures use only rounds at {listNames(COURSE_NAMES)},
            the courses whose pars the app knows. Score to par also needs all 18 holes.
          </p>
          <p>
            Bunker shots and penalty entries are per round, over rounds that had any. A round with none looks the same as one
            nobody tracked, so they are not marked better or worse. Penalties count entries, not strokes lost: one ball in the
            water may be entered as both water and a drop.
          </p>
          {missing && <p>{howToRecord}</p>}
        </div>
      </div>

      <div className={cardClass}>
        <h3 className="font-bold">Trend</h3>
        {current ? (
          <>
            <label className="block text-sm font-medium">
              Stat
              <select
                className="mt-1 w-full border rounded-lg px-3 py-2 min-h-[44px] text-base"
                value={current.key}
                onChange={(event) => setChosen(event.target.value)}
              >
                {charted.map((stat) => <option key={stat.key} value={stat.key}>{stat.label}</option>)}
              </select>
            </label>
            <TrendChart key={current.key} stat={current} />
          </>
        ) : (
          <p className="text-sm text-gray-600">A trend appears after {MIN_ROUNDS_FOR_TREND} rounds with the same stat.</p>
        )}
      </div>

      <div className={cardClass}>
        <h3 className="font-bold">Holes at Heritage</h3>
        {season.hardest.length > 0 ? (
          <>
            <p className="text-sm text-gray-600">Average score to par, on holes played 3 or more times.</p>
            <div className="grid grid-cols-2 gap-6">
              <HoleList title="Hardest" holes={season.hardest} />
              <HoleList title="Easiest" holes={season.easiest} />
            </div>
          </>
        ) : (
          <p className="text-sm text-gray-600">The hardest and easiest holes appear after 3 rounds at Heritage.</p>
        )}
      </div>
    </div>
  )
}
