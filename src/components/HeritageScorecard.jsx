import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../supabaseClient'
import {
  HERITAGE_COURSE_NAME,
  HERITAGE_HOLES,
  HERITAGE_TEE_OPTIONS,
  cardFromLiveCourseRows,
  mergeHeritageCard,
  parseStrokeInput,
  sumHoleScores,
  yardsForTee
} from '../heritage'

function scoreKey(playerId, hole) {
  return `${playerId}:${hole}`
}

function formatNine(summary) {
  if (summary.filled === 0) return '—'
  if (summary.filled < summary.holeCount) return `${summary.total} (${summary.filled} of ${summary.holeCount})`
  return String(summary.total)
}

function NineTable({ title, holes, teeSet, players, drafts, canEditPlayer, onDraftChange, onCommit }) {
  const showYards = HERITAGE_TEE_OPTIONS.includes(teeSet)
  const nineStart = holes[0]?.hole
  const outLabel = nineStart === 1 ? 'Out' : 'In'

  return (
    <div
      className="overflow-x-auto"
      tabIndex={0}
      role="region"
      aria-label={`${title} scorecard`}
    >
      <table className="min-w-full border-separate border-spacing-0 text-sm">
        <caption className="mb-2 text-left text-base font-semibold">{title}</caption>
        <thead>
          <tr>
            <th scope="col" className="sticky left-0 z-10 bg-white px-2 py-2 text-left">Hole</th>
            {holes.map((hole) => (
              <th key={hole.hole} scope="col" className="px-1 py-2 text-center font-semibold">{hole.hole}</th>
            ))}
            <th scope="col" className="px-2 py-2 text-center font-semibold">{outLabel}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row" className="sticky left-0 z-10 bg-white px-2 py-2 text-left font-medium">Par</th>
            {holes.map((hole) => (
              <td key={hole.hole} className="px-1 py-2 text-center">{hole.par}</td>
            ))}
            <td className="px-2 py-2 text-center font-medium">
              {holes.reduce((sum, hole) => sum + hole.par, 0)}
            </td>
          </tr>
          <tr>
            <th scope="row" className="sticky left-0 z-10 bg-white px-2 py-2 text-left font-medium">Hdcp</th>
            {holes.map((hole) => (
              <td key={hole.hole} className="px-1 py-2 text-center">{hole.strokeIndex}</td>
            ))}
            <td className="px-2 py-2 text-center">—</td>
          </tr>
          <tr>
            <th scope="row" className="sticky left-0 z-10 bg-white px-2 py-2 text-left font-medium">Yards</th>
            {holes.map((hole) => (
              <td key={hole.hole} className="px-1 py-2 text-center">
                {showYards ? yardsForTee(hole, teeSet) : '—'}
              </td>
            ))}
            <td className="px-2 py-2 text-center font-medium">
              {showYards ? holes.reduce((sum, hole) => sum + (yardsForTee(hole, teeSet) || 0), 0) : '—'}
            </td>
          </tr>
          {players.map((player) => {
            const editable = canEditPlayer(player.player_id)
            const scoresByHole = {}
            for (const hole of holes) {
              const parsed = parseStrokeInput(drafts[scoreKey(player.player_id, hole.hole)] ?? '')
              if (parsed.ok && parsed.strokes) scoresByHole[hole.hole] = parsed.strokes
            }
            const nine = sumHoleScores(scoresByHole, holes[0].hole, holes[holes.length - 1].hole)
            return (
              <tr key={player.player_id}>
                <th scope="row" className="sticky left-0 z-10 bg-white px-2 py-2 text-left font-medium">
                  {player.name}
                </th>
                {holes.map((hole) => {
                  const key = scoreKey(player.player_id, hole.hole)
                  const inputId = `score-${player.player_id}-${hole.hole}`
                  return (
                    <td key={hole.hole} className="px-1 py-1 text-center">
                      <label className="sr-only" htmlFor={inputId}>
                        {player.name} hole {hole.hole} strokes
                      </label>
                      <input
                        id={inputId}
                        className="h-11 w-11 rounded-lg border px-1 text-center text-base disabled:bg-gray-50"
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        enterKeyHint="next"
                        value={drafts[key] ?? ''}
                        disabled={!editable}
                        onChange={(event) => onDraftChange(key, event.target.value)}
                        onBlur={() => onCommit(player.player_id, hole.hole)}
                      />
                    </td>
                  )
                })}
                <td className="px-2 py-2 text-center font-medium">{formatNine(nine)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export default function HeritageScorecard({ round, me, canManage, onScoresChanged }) {
  const [players, setPlayers] = useState([])
  const [holes, setHoles] = useState(HERITAGE_HOLES)
  const [saved, setSaved] = useState({})
  const [drafts, setDrafts] = useState({})
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState(null)

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      setLoading(true)
      setMessage(null)

      const [{ data: playerRows, error: playerError }, { data: scoreRows, error: scoreError }, { data: courseRows }] = await Promise.all([
        supabase
          .from('round_players')
          .select('player_id, profiles(display_name)')
          .eq('round_id', round.id),
        supabase
          .from('scores')
          .select('player_id, hole, strokes')
          .eq('round_id', round.id),
        supabase
          .from('courses')
          .select('id, name')
      ])

      if (cancelled) return

      if (playerError || scoreError) {
        setMessage(playerError?.message || scoreError?.message || 'Could not load the scorecard.')
        setLoading(false)
        return
      }

      const nextPlayers = (playerRows || [])
        .map((row) => ({
          player_id: row.player_id,
          name: row.profiles?.display_name || 'Player'
        }))
        .sort((a, b) => a.name.localeCompare(b.name))

      const nextSaved = {}
      const nextDrafts = {}
      for (const row of scoreRows || []) {
        const key = scoreKey(row.player_id, row.hole)
        nextSaved[key] = row.strokes
        nextDrafts[key] = String(row.strokes)
      }

      const heritageCourse = (courseRows || []).find(
        (course) => String(course.name || '').trim().toLowerCase() === HERITAGE_COURSE_NAME.toLowerCase()
      )

      let nextHoles = HERITAGE_HOLES
      if (heritageCourse) {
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
            nextHoles = cardFromLiveCourseRows(liveHoleRows, teeRows, yardRows) || HERITAGE_HOLES
          }
        } else {
          const [{ data: holeRows, error: holeError }, { data: yardRows, error: yardError }] = await Promise.all([
            supabase.from('course_holes').select('hole, par, stroke_index').eq('course_id', heritageCourse.id),
            supabase.from('course_tee_yards').select('tee_set, hole, yards').eq('course_id', heritageCourse.id)
          ])
          if (!holeError && !yardError) {
            nextHoles = mergeHeritageCard(holeRows, yardRows)
          }
        }
      }

      if (cancelled) return
      setPlayers(nextPlayers)
      setSaved(nextSaved)
      setDrafts(nextDrafts)
      setHoles(nextHoles)
      setLoading(false)
    }

    load()
    return () => {
      cancelled = true
    }
  }, [round.id])

  const canEditPlayer = (playerId) => Boolean(me && (playerId === me.id || canManage))

  const totals = useMemo(() => {
    return players.map((player) => {
      const scoresByHole = {}
      for (let hole = 1; hole <= 18; hole += 1) {
        const parsed = parseStrokeInput(drafts[scoreKey(player.player_id, hole)] ?? '')
        if (parsed.ok && parsed.strokes) scoresByHole[hole] = parsed.strokes
      }
      return {
        player,
        front: sumHoleScores(scoresByHole, 1, 9),
        back: sumHoleScores(scoresByHole, 10, 18),
        total: sumHoleScores(scoresByHole, 1, 18)
      }
    })
  }, [players, drafts])

  const onDraftChange = (key, value) => {
    setDrafts((current) => ({ ...current, [key]: value }))
  }

  const onCommit = async (playerId, hole) => {
    if (!canEditPlayer(playerId)) return
    const key = scoreKey(playerId, hole)
    const parsed = parseStrokeInput(drafts[key] ?? '')
    if (!parsed.ok) {
      setMessage(parsed.message)
      setDrafts((current) => ({
        ...current,
        [key]: saved[key] ? String(saved[key]) : ''
      }))
      return
    }

    const previous = saved[key] ?? null
    if (parsed.strokes === previous) {
      setMessage(null)
      return
    }

    setMessage(null)
    if (parsed.strokes === null) {
      const { error } = await supabase
        .from('scores')
        .delete()
        .eq('round_id', round.id)
        .eq('player_id', playerId)
        .eq('hole', hole)
      if (error) {
        setMessage(error.message)
        setDrafts((current) => ({ ...current, [key]: previous ? String(previous) : '' }))
        return
      }
      setSaved((current) => {
        const next = { ...current }
        delete next[key]
        return next
      })
      onScoresChanged?.()
      return
    }

    const { error } = await supabase.from('scores').upsert({
      round_id: round.id,
      player_id: playerId,
      hole,
      strokes: parsed.strokes
    }, { onConflict: 'round_id,player_id,hole' })
    if (error) {
      setMessage(error.message)
      setDrafts((current) => ({ ...current, [key]: previous ? String(previous) : '' }))
      return
    }
    setSaved((current) => ({ ...current, [key]: parsed.strokes }))
    setDrafts((current) => ({ ...current, [key]: String(parsed.strokes) }))
    onScoresChanged?.()
  }

  if (loading) {
    return <p className="text-sm text-gray-600">Loading Heritage scorecard…</p>
  }

  const frontHoles = holes.filter((hole) => hole.hole <= 9)
  const backHoles = holes.filter((hole) => hole.hole >= 10)
  const teeReady = HERITAGE_TEE_OPTIONS.includes(round.tee_set)

  return (
    <section className="space-y-4" aria-labelledby="heritage-scorecard-heading">
      <div>
        <h3 id="heritage-scorecard-heading" className="text-lg font-semibold">Heritage scorecard</h3>
        <p className="text-sm text-gray-600">
          {HERITAGE_COURSE_NAME} · {round.tee_set || 'Tee not set'} tees. Scores save when you leave a hole.
        </p>
        {!teeReady && (
          <p className="mt-1 text-sm text-gray-700">
            Set the tee to Black, Blue, Member, White, or Red to show yardage.
          </p>
        )}
      </div>

      {message && <p className="text-sm text-red-700" role="alert">{message}</p>}

      {players.length === 0 ? (
        <p className="text-sm text-gray-600">Add players to this round before entering scores.</p>
      ) : (
        <>
          <NineTable
            title="Front nine"
            holes={frontHoles}
            teeSet={round.tee_set}
            players={players}
            drafts={drafts}
            canEditPlayer={canEditPlayer}
            onDraftChange={onDraftChange}
            onCommit={onCommit}
          />
          <NineTable
            title="Back nine"
            holes={backHoles}
            teeSet={round.tee_set}
            players={players}
            drafts={drafts}
            canEditPlayer={canEditPlayer}
            onDraftChange={onDraftChange}
            onCommit={onCommit}
          />
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <caption className="mb-2 text-left text-base font-semibold">Round totals</caption>
              <thead>
                <tr className="border-b">
                  <th scope="col" className="py-2 pr-3 text-left">Player</th>
                  <th scope="col" className="py-2 px-2 text-right">Front</th>
                  <th scope="col" className="py-2 px-2 text-right">Back</th>
                  <th scope="col" className="py-2 pl-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {totals.map(({ player, front, back, total }) => (
                  <tr key={player.player_id} className="border-b">
                    <th scope="row" className="py-2 pr-3 text-left font-medium">{player.name}</th>
                    <td className="py-2 px-2 text-right">{formatNine(front)}</td>
                    <td className="py-2 px-2 text-right">{formatNine(back)}</td>
                    <td className="py-2 pl-2 text-right font-semibold">{formatNine(total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  )
}
