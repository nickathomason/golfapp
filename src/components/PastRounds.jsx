import { useState } from 'react'
import { formatRoundDate, phaseLabel } from '../rounds'
import { formatMoney } from '../money'
import { isFinished } from '../home'
import { listNames } from '../payouts'
import { useRoundOutcomes } from '../useRoundOutcomes'

const HOLE_COUNT = 18
const PAGE = 10

function RoundRow({ round, outcome, onOpen }) {
  const { mine, score, holes, winners = [], best } = outcome || {}
  const shot = score == null ? null : `You shot ${score}${holes < HOLE_COUNT ? ` through ${holes} ${holes === 1 ? 'hole' : 'holes'}` : ''}`
  // Older rounds have no phase, so a payout is what shows that they are over
  const status = round.phase === 'closed' || mine != null ? null : phaseLabel(round.phase)
  return (
    <button type="button" className="flex min-h-[64px] w-full items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left text-base" onClick={() => onOpen(round)}>
      <span className="min-w-0">
        <span className="block font-semibold">{formatRoundDate(round.played_on)}</span>
        <span className="block break-words text-sm text-gray-700">{[shot, round.course || 'Course'].filter(Boolean).join(' · ')}</span>
        {winners.length > 0 && <span className="block text-sm text-gray-700">{listNames(winners)} won the most, {formatMoney(best)}{winners.length > 1 ? ' each' : ''}</span>}
      </span>
      {status
        ? <span className="shrink-0 text-sm text-gray-600">{status}</span>
        : mine != null && (
          <span className={`shrink-0 text-lg font-bold tabular-nums ${mine > 0 ? 'text-green-700' : mine < 0 ? 'text-red-700' : 'text-gray-700'}`}>
            <span className="sr-only">You: </span>{formatMoney(mine)}
          </span>
        )}
    </button>
  )
}

export default function PastRounds({ rounds, me, onOpen, onBack, onMap }) {
  const [count, setCount] = useState(PAGE)
  const shown = rounds.slice(0, count)
  const outcomes = useRoundOutcomes(shown.filter(isFinished).map((round) => round.id), me?.id)

  return (
    <div className="space-y-4">
      <div className="p-4 bg-white rounded-2xl shadow">
        <div className="mb-2 flex items-center gap-2">
          <button type="button" className="min-h-[44px] shrink-0 pr-2 text-base text-blue-700" onClick={onBack}>‹ Home</button>
          <h2 className="flex-1 text-center text-lg font-bold">Rounds</h2>
          <span className="w-16 shrink-0" aria-hidden="true" />
        </div>
        {rounds.length === 0 && <p className="text-base text-gray-600">No rounds yet. Start one from Home.</p>}
        <ul className="space-y-2">
          {shown.map((round) => <li key={round.id}><RoundRow round={round} outcome={outcomes[round.id]} onOpen={onOpen} /></li>)}
        </ul>
        {rounds.length > count && (
          <button type="button" className="mt-2 min-h-[44px] w-full text-base text-blue-700" onClick={() => setCount(count + PAGE)}>
            Show more rounds
          </button>
        )}
      </div>

      {onMap && (
        <button type="button" className="w-full min-h-[52px] rounded-2xl bg-white px-4 text-left text-base font-medium text-blue-700 shadow" onClick={onMap}>
          Map the course
        </button>
      )}
    </div>
  )
}
