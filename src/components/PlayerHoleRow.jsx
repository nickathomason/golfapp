import Stepper from './Stepper'
import { yardsForTee } from '../heritage'
import { DRIVE_RESULTS } from '../roundDefaults'
import {
  MAX_FIRST_PUTT_FEET,
  PUTT_LIMITS,
  formatToPar,
  scoreName,
  stepCount,
  stepStrokes
} from '../scoring'

function statsSummary(row) {
  const parts = []
  if (row.putts != null) parts.push(`${row.putts} ${row.putts === 1 ? 'putt' : 'putts'}`)
  if (row.drive_result) parts.push(`Tee shot ${row.drive_result.toLowerCase()}`)
  if (row.first_putt_feet != null) parts.push(`First putt ${row.first_putt_feet} ft`)
  if (row.note) parts.push('Note')
  return parts.join(' · ')
}

export default function PlayerHoleRow({ player, hole, strokesHere = 0, row, progress, canEdit, statsOpen, onToggleStats, onChange, onClear }) {
  const yards = yardsForTee(hole, player.tee)
  const summary = statsSummary(row)
  const details = [player.tee, yards ? `${yards} yds` : null].filter(Boolean).join(' · ')
  const statsId = `stats-${player.player_id}`

  const setFirstPutt = (text) => {
    const digits = text.replace(/\D/g, '')
    onChange({ first_putt_feet: digits === '' ? null : Math.min(MAX_FIRST_PUTT_FEET, Number(digits)) })
  }

  return (
    <li className="rounded-2xl border bg-white p-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-lg leading-tight">
            {player.name}
            {strokesHere > 0 && (
              <span className="ml-1 text-emerald-700" role="img" aria-label={strokesHere === 1 ? 'gets a stroke' : `gets ${strokesHere} strokes`}>
                {'●'.repeat(strokesHere)}
              </span>
            )}
          </p>
          {details && <p className="text-sm text-gray-600">{details}</p>}
          <p className="text-sm text-gray-600">
            {progress.holes === 0
              ? 'No holes scored yet'
              : `${progress.strokes} thru ${progress.holes} (${formatToPar(progress.toPar)})`}
          </p>
        </div>
        <div className="flex flex-col items-center shrink-0">
          {canEdit ? (
            <Stepper
              label={`${player.name} score`}
              value={row.strokes}
              onStep={(delta) => onChange({ strokes: stepStrokes(row.strokes, hole.par, delta) })}
            />
          ) : (
            <p className="w-12 text-center text-3xl font-bold tabular-nums">{row.strokes ?? '–'}</p>
          )}
          <p className="h-5 text-sm text-gray-600">{scoreName(row.strokes, hole.par)}</p>
        </div>
      </div>

      {canEdit ? (
        <button
          type="button"
          className="mt-1 min-h-[44px] w-full text-left text-sm text-blue-700"
          aria-expanded={statsOpen}
          aria-controls={statsId}
          onClick={onToggleStats}
        >
          {statsOpen ? 'Hide putts, tee shot and note' : summary || 'Add putts, tee shot or a note'}
        </button>
      ) : (
        summary && <p className="mt-2 text-sm text-gray-600">{summary}</p>
      )}

      {canEdit && statsOpen && (
        <div id={statsId} className="space-y-3 border-t pt-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-medium">Putts</span>
            <Stepper
              size="small"
              label={`${player.name} putts`}
              value={row.putts}
              onStep={(delta) => onChange({ putts: stepCount(row.putts, delta, PUTT_LIMITS) })}
            />
          </div>

          <fieldset>
            <legend className="text-sm font-medium mb-2">Tee shot</legend>
            <div className="grid grid-cols-3 gap-2">
              {DRIVE_RESULTS.map((result) => {
                const selected = row.drive_result === result
                return (
                  <button
                    key={result}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onChange({ drive_result: selected ? null : result })}
                    className={`min-h-[44px] rounded-lg border px-2 py-2 text-base ${selected ? 'bg-emerald-800 text-white border-emerald-800' : 'bg-white'}`}
                  >
                    {result}
                  </button>
                )
              })}
            </div>
          </fieldset>

          <label className="flex items-center justify-between gap-3 text-sm font-medium">
            First putt (feet)
            <input
              className="w-24 border rounded-lg px-3 py-2 min-h-[44px] text-base text-center"
              inputMode="numeric"
              autoComplete="off"
              value={row.first_putt_feet ?? ''}
              onChange={(event) => setFirstPutt(event.target.value)}
            />
          </label>

          <label className="block text-sm font-medium">
            Note
            <input
              className="mt-1 w-full border rounded-lg px-3 py-2 min-h-[44px] text-base"
              autoComplete="off"
              value={row.note}
              onChange={(event) => onChange({ note: event.target.value })}
            />
          </label>

          {row.strokes == null ? (
            <p className="text-sm text-gray-600">These are saved once the score is entered.</p>
          ) : (
            <button type="button" className="min-h-[44px] text-sm text-red-700" onClick={onClear}>
              Clear this hole for {player.name}
            </button>
          )}
        </div>
      )}
    </li>
  )
}
