import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../supabaseClient'
import { roundStats } from '../stats'
import { useRoundShots } from '../useShots'

const oneDecimal = (value) => (Math.round(value * 10) / 10).toFixed(1)
const count = (number, one, many) => `${number} ${number === 1 ? one : many}`

function StatLine({ label, value, detail }) {
  return (
    <div className="flex gap-3 py-1">
      <dt className="w-20 shrink-0 text-sm text-gray-600">{label}</dt>
      <dd className="min-w-0">
        <span className="font-semibold">{value}</span>
        {detail && <span className="block text-sm text-gray-600">{detail}</span>}
      </dd>
    </div>
  )
}

// Putts, tee shots, first-putt distances and notes entered during the round, and the clubs the
// signed-in player hit off the tee.
// Shows nothing when nobody entered any.
export default function RoundStats({ round, scoresVersion = 0, me = null, shotQueue = null }) {
  const [players, setPlayers] = useState([])
  const [rows, setRows] = useState([])
  const { shots } = useRoundShots(shotQueue, round.id, me?.id)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      const [{ data: playerRows }, { data: scoreRows }] = await Promise.all([
        supabase.from('round_players').select('player_id, profiles(display_name)').eq('round_id', round.id),
        supabase
          .from('scores')
          .select('player_id, hole, strokes, putts, drive_result, first_putt_feet, fairway_bunker, greenside_bunker, hazard_water, drop_shots, out_of_bounds, note')
          .eq('round_id', round.id)
      ])
      if (cancelled || !playerRows || !scoreRows) return
      setPlayers(playerRows
        .map((row) => ({ player_id: row.player_id, name: row.profiles?.display_name || 'Player' }))
        .sort((a, b) => a.name.localeCompare(b.name)))
      setRows(scoreRows)
    }
    load()
    return () => {
      cancelled = true
    }
  }, [round.id, scoresVersion])

  const stats = useMemo(() => roundStats(players, rows, shots).filter((entry) => entry.hasAny), [players, rows, shots])
  if (stats.length === 0) return null

  return (
    <details className="rounded-2xl border p-3">
      <summary className="min-h-[44px] flex items-center cursor-pointer text-base font-semibold">Putts and tee shots</summary>
      <ul className="space-y-3">
        {stats.map((entry) => (
          <li key={entry.player_id} className="border-t pt-3">
            <h4 className="font-semibold">{entry.name}</h4>
            <dl>
              {entry.putts.holes > 0 && (
                <StatLine
                  label="Putts"
                  value={`${entry.putts.total} on ${count(entry.putts.holes, 'hole', 'holes')}`}
                  detail={[
                    `${oneDecimal(entry.putts.average)} a hole`,
                    count(entry.putts.onePutts, 'one-putt', 'one-putts'),
                    count(entry.putts.threePutts, 'three-putt or worse', 'three-putts or worse')
                  ].join(' · ')}
                />
              )}
              {entry.teeShots.holes > 0 && (
                <StatLine
                  label="Tee shots"
                  value={`${entry.teeShots.hit} of ${entry.teeShots.holes} hit`}
                  detail={entry.teeShots.misses.map((miss) => `${miss.result} ${miss.count}`).join(' · ')}
                />
              )}
              {entry.teeClubs.length > 0 && (
                <div className="flex gap-3 py-1">
                  <dt className="w-20 shrink-0 text-sm text-gray-600">Tee clubs</dt>
                  <dd className="min-w-0">
                    <ul>
                      {entry.teeClubs.map((tee) => (
                        <li key={tee.club}>
                          <span className="font-semibold">{tee.club}</span>
                          <span className="text-sm text-gray-600">
                            {' '}{[count(tee.holes, 'hole', 'holes'), tee.rated > 0 && `${tee.hit} of ${tee.rated} hit`].filter(Boolean).join(' · ')}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <span className="block text-sm text-gray-600">Only you can see your clubs.</span>
                  </dd>
                </div>
              )}
              {entry.firstPutt.holes > 0 && (
                <StatLine
                  label="First putt"
                  value={`${oneDecimal(entry.firstPutt.averageFeet)} ft on average`}
                  detail={[
                    `Measured on ${count(entry.firstPutt.holes, 'hole', 'holes')}`,
                    entry.firstPutt.gimmes > 0 && count(entry.firstPutt.gimmes, 'gimme', 'gimmes')
                  ].filter(Boolean).join(' · ')}
                />
              )}
              {entry.firstPutt.holes === 0 && entry.firstPutt.gimmes > 0 && (
                <StatLine label="First putt" value={count(entry.firstPutt.gimmes, 'gimme', 'gimmes')} />
              )}
              {entry.shotCounts.length > 0 && (
                <StatLine
                  label="Bunkers and penalties"
                  value={entry.shotCounts.map((shot) => `${shot.label} ${shot.total}`).join(' · ')}
                />
              )}
              {entry.notes.length > 0 && (
                <StatLine
                  label="Notes"
                  value={`${count(entry.notes.length, 'note', 'notes')}`}
                  detail={entry.notes.map((note) => `Hole ${note.hole}: ${note.note}`).join(' · ')}
                />
              )}
            </dl>
          </li>
        ))}
      </ul>
    </details>
  )
}
