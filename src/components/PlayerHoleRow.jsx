import FirstPuttPicker from './FirstPuttPicker'
import PlayerAvatar from './PlayerAvatar'
import ShotCountRow from './ShotCountRow'
import Stepper from './Stepper'
import TeeShotPad from './TeeShotPad'
import { yardsForTee } from '../heritage'
import { SHOT_COUNTS } from '../roundDefaults'
import {
  PUTT_LIMITS,
  formatFirstPutt,
  formatToPar,
  scoreName,
  stepCount,
  stepStrokes
} from '../scoring'

function statsSummary(row) {
  const parts = []
  if (row.putts != null) parts.push(`${row.putts} ${row.putts === 1 ? 'putt' : 'putts'}`)
  if (row.drive_result) parts.push(`Tee shot ${row.drive_result.toLowerCase()}`)
  if (row.first_putt_feet != null) parts.push(`First putt ${formatFirstPutt(row.first_putt_feet).toLowerCase()}`)
  for (const shot of SHOT_COUNTS) {
    if (row[shot.key]) parts.push(`${shot.label} ${row[shot.key]}`)
  }
  if (row.note) parts.push('Note')
  return parts.join(' · ')
}

export default function PlayerHoleRow({ player, hole, strokesHere = 0, row, progress, holesWon = 0, quota = null, marks = [], canEdit, statsOpen, onToggleStats, onChange, onClear, clubs = null, greenie = null, tone = 'light' }) {
  const hud = tone === 'hud'
  const yards = yardsForTee(hole, player.tee)
  const summary = statsSummary(row)
  const details = [player.tee, yards ? `${yards} yds` : null].filter(Boolean).join(' · ')
  const statsId = `stats-${player.player_id}`
  const namedScore = scoreName(row.strokes, hole.par)

  const greenieCount = marks.filter((mark) => mark.startsWith('G')).length
  const played = progress.holes > 0 && `${progress.strokes} thru ${progress.holes} (${formatToPar(progress.toPar)})`

  const standing = [
    formatToPar(progress.toPar),
    holesWon != null && `${holesWon} won`,
    quota && `Quota ${quota.points}/${quota.quota}`
  ].filter(Boolean).join(' · ')

  const cardClass = hud
    ? 'hole-hud-glass rounded-[20px] px-2.5 pt-2 text-white'
    : 'rounded-2xl border bg-white px-3 pt-2'
  const mutedClass = hud ? 'text-sm text-white/85' : 'text-sm text-gray-600'
  const strokeClass = hud ? 'ml-1 text-lime-300' : 'ml-1 text-emerald-700'
  // On the player's own card their clubs come first in this line, and this moves to the right
  const statsToggleClass = `min-h-[44px] flex-1 basis-36 text-left text-sm [&:not(:first-child)]:text-right ${hud ? 'text-lime-200' : 'text-blue-700'}`
  const statsPanelClass = `space-y-4 border-t pb-3 pt-3 ${hud ? 'border-white/15' : ''}`
  const inputClass = hud
    ? 'border border-white/20 bg-white/10 text-white rounded-lg px-3 py-2 min-h-[44px] text-base'
    : 'border rounded-lg px-3 py-2 min-h-[44px] text-base'
  return (
    <li className={cardClass}>
      <div className="flex items-center gap-2.5">
        <PlayerAvatar name={player.name} photoUrl={player.photoUrl} size="md" tone={tone} className="max-[359px]:hidden" />
        <div className="min-w-0 flex-1">
          <p className={`break-words font-semibold leading-tight ${hud ? 'text-base uppercase tracking-wide' : 'text-lg'}`}>
            {player.name}
            {strokesHere > 0 && (
              <span className={strokeClass} role="img" aria-label={strokesHere === 1 ? 'gets a stroke' : `gets ${strokesHere} strokes`}>
                {'●'.repeat(strokesHere)}
              </span>
            )}
          </p>
          <p className={mutedClass}>{played ? standing : details || 'No holes yet'}</p>
          {!canEdit && played && details && <p className={mutedClass}>{details}</p>}
        </div>
        <div className="shrink-0">
          {canEdit ? (
            <Stepper
              label={`${player.name} score`}
              value={row.strokes}
              size={hud ? 'hud' : 'large'}
              tone={tone}
              onStep={(delta) => onChange({ strokes: stepStrokes(row.strokes, hole.par, delta) })}
            />
          ) : (
            <p className={`w-12 text-center font-bold tabular-nums ${hud ? 'text-4xl text-white' : 'text-3xl'}`}>{row.strokes ?? '–'}</p>
          )}
          {namedScore && <span className="sr-only">{namedScore}</span>}
        </div>
      </div>

      <div className={`flex flex-wrap items-center gap-x-4 ${canEdit || greenie || summary ? '' : 'pb-2'}`}>
        {clubs}
        {canEdit ? (
          <button
            type="button"
            className={statsToggleClass}
            aria-expanded={statsOpen}
            aria-controls={statsId}
            onClick={onToggleStats}
          >
            {statsOpen ? 'Hide putts, tee shot, note' : summary || 'Putts, tee shot, note'}
          </button>
        ) : (
          summary && <p className={`flex-1 py-2 ${mutedClass}`}>{summary}</p>
        )}
        {greenie && (greenie.onChoose ? (
          <button type="button" className="flex min-h-[44px] items-center" aria-pressed={greenie.won} aria-label={`${player.name} wins the greenie`} onClick={greenie.onChoose}>
            <span className={`rounded-full border px-3 py-1 text-sm font-semibold ${
              greenie.won
                ? hud ? 'border-lime-400 bg-lime-400 text-emerald-950' : 'border-emerald-800 bg-emerald-800 text-white'
                : hud ? 'border-white/40' : 'border-gray-400'
            }`}
            >
              Greenie
            </span>
          </button>
        ) : greenie.won && <p className={`py-2 font-semibold ${mutedClass}`}>Won the greenie</p>)}
      </div>

      {canEdit && statsOpen && (
        <div id={statsId} className={statsPanelClass}>
          {(played || greenieCount > 0) && (
            <p className={mutedClass}>
              {[played && details, played, greenieCount > 0 && `${greenieCount} ${greenieCount === 1 ? 'greenie' : 'greenies'}`].filter(Boolean).join(' · ')}
            </p>
          )}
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

          <FirstPuttPicker
            playerName={player.name}
            value={row.first_putt_feet}
            tone={tone}
            onChange={(first_putt_feet) => onChange({ first_putt_feet })}
          />

          <label className="block text-sm font-medium">
            Note
            <input
              className={`mt-1 w-full scroll-mb-40 ${inputClass}`}
              autoComplete="off"
              value={row.note}
              onChange={(event) => onChange({ note: event.target.value })}
            />
          </label>

          {row.strokes == null ? (
            <p className={mutedClass}>Kept on this phone until the score is in.</p>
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
