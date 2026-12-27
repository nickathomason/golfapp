import PlayerAvatar from './PlayerAvatar'
import ShotCountRow from './ShotCountRow'
import Stepper from './Stepper'
import TeeShotPad from './TeeShotPad'
import { yardsForTee } from '../heritage'
import { SHOT_COUNTS } from '../roundDefaults'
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
  for (const shot of SHOT_COUNTS) {
    if (row[shot.key]) parts.push(`${shot.label} ${row[shot.key]}`)
  }
  if (row.note) parts.push('Note')
  return parts.join(' · ')
}

export default function PlayerHoleRow({ player, hole, strokesHere = 0, row, progress, holesWon = 0, marks = [], canEdit, statsOpen, onToggleStats, onChange, onClear, tone = 'light' }) {
  const hud = tone === 'hud'
  const yards = yardsForTee(hole, player.tee)
  const summary = statsSummary(row)
  const details = [player.tee, yards ? `${yards} yds` : null].filter(Boolean).join(' · ')
  const statsId = `stats-${player.player_id}`
  const namedScore = scoreName(row.strokes, hole.par)

  const cardClass = hud
    ? 'hole-hud-glass rounded-3xl p-3 text-white'
    : 'rounded-2xl border bg-white p-3'
  const mutedClass = hud ? 'text-sm text-white/70' : 'text-sm text-gray-600'
  const strokeClass = hud ? 'ml-1 text-lime-300' : 'ml-1 text-emerald-700'
  const statsToggleClass = hud
    ? 'mt-1 min-h-[44px] w-full text-left text-sm text-lime-200'
    : 'mt-1 min-h-[44px] w-full text-left text-sm text-blue-700'
  const statsPanelClass = hud ? 'space-y-4 border-t border-white/15 pt-3' : 'space-y-4 border-t pt-3'
  const inputClass = hud
    ? 'border border-white/20 bg-white/10 text-white rounded-lg px-3 py-2 min-h-[44px] text-base'
    : 'border rounded-lg px-3 py-2 min-h-[44px] text-base'
  const scoreBadgeClass = hud
    ? `inline-flex min-h-[22px] items-center rounded-full px-2 text-xs font-semibold uppercase tracking-wide ${
        namedScore === 'Par' ? 'bg-lime-400 text-emerald-950' : namedScore ? 'bg-white/15 text-white' : 'text-transparent'
      }`
    : 'h-5 text-sm text-gray-600'

  return (
    <li className={cardClass}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2">
          <PlayerAvatar name={player.name} photoUrl={player.photoUrl} size="md" tone={tone} />
          <div className="min-w-0">
            <p className={`font-semibold leading-tight ${hud ? 'text-base uppercase tracking-wide' : 'text-lg'}`}>
              {player.name}
              {strokesHere > 0 && (
                <span className={strokeClass} role="img" aria-label={strokesHere === 1 ? 'gets a stroke' : `gets ${strokesHere} strokes`}>
                  {'●'.repeat(strokesHere)}
                </span>
              )}
            </p>
            {details && <p className={mutedClass}>{details}</p>}
            <p className={mutedClass}>
              {progress.holes === 0
                ? 'No holes scored yet'
                : `${progress.strokes} thru ${progress.holes} (${formatToPar(progress.toPar)})`}
            </p>
          </div>
        </div>
        <div className="flex flex-col items-center shrink-0">
          {canEdit ? (
            <Stepper
              label={`${player.name} score`}
              value={row.strokes}
              size={hud ? 'hud' : 'large'}
              tone={tone}
              onStep={(delta) => onChange({ strokes: stepStrokes(row.strokes, hole.par, delta) })}
            />
          ) : (
            <p className={`w-12 text-center text-3xl font-bold tabular-nums ${hud ? 'text-white' : ''}`}>{row.strokes ?? '–'}</p>
          )}
          <p className={scoreBadgeClass}>{namedScore || (hud ? 'Score' : '')}</p>
          <p
            className={`mt-1 text-sm font-semibold tabular-nums ${hud ? 'text-white' : 'text-emerald-950'}`}
            aria-label={`${player.name} has won ${holesWon} ${holesWon === 1 ? 'hole' : 'holes'}`}
          >
            {holesWon}
          </p>
          <p
            className={`flex max-w-[8.5rem] flex-wrap justify-center gap-x-1 text-sm leading-tight ${hud ? 'text-lime-300' : 'text-emerald-800'}`}
            aria-label={marks.length ? `${player.name} marks: ${marks.join(' ')}` : `${player.name} has no hole or greenie marks yet`}
          >
            {marks.length ? marks.map((mark, index) => <span key={`${mark}-${index}`}>{mark}</span>) : '·'}
          </p>
        </div>
      </div>

      {canEdit ? (
        <button
          type="button"
          className={statsToggleClass}
          aria-expanded={statsOpen}
          aria-controls={statsId}
          onClick={onToggleStats}
        >
          {statsOpen ? 'Hide putts, tee shot and note' : summary || 'Add putts, tee shot or a note'}
        </button>
      ) : (
        summary && <p className={`mt-2 ${mutedClass}`}>{summary}</p>
      )}

      {canEdit && statsOpen && (
        <div id={statsId} className={statsPanelClass}>
          <TeeShotPad
            playerName={player.name}
            value={row.drive_result}
            tone={tone}
            onChange={(drive_result) => onChange({ drive_result })}
          />

          <ShotCountRow playerName={player.name} row={row} onChange={onChange} tone={tone} />

          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-medium">Putts</span>
            <Stepper
              size="small"
              tone={tone}
              label={`${player.name} putts`}
              value={row.putts}
              onStep={(delta) => onChange({ putts: stepCount(row.putts, delta, PUTT_LIMITS) })}
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-medium">First putt, in feet</span>
            <Stepper
              size="small"
              tone={tone}
              label={`${player.name} first putt feet`}
              value={row.first_putt_feet}
              onStep={(delta) => onChange({
                first_putt_feet: stepCount(row.first_putt_feet, delta, { start: 10, min: 0, max: MAX_FIRST_PUTT_FEET })
              })}
            />
          </div>

          <label className="block text-sm font-medium">
            Note
            <input
              className={`mt-1 w-full ${inputClass}`}
              autoComplete="off"
              value={row.note}
              onChange={(event) => onChange({ note: event.target.value })}
            />
          </label>

          {row.strokes == null ? (
            <p className={mutedClass}>These are saved once the score is entered.</p>
          ) : (
            <button type="button" className={`min-h-[44px] text-sm ${hud ? 'text-red-300' : 'text-red-700'}`} onClick={onClear}>
              Clear this hole for {player.name}
            </button>
          )}
        </div>
      )}
    </li>
  )
}
