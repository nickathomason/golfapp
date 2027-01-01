import { useState } from 'react'
import { dayPhrase, greeting, isFinished, lastRoundLine } from '../home'
import { formatMoneyShort } from '../money'
import { findActiveRound, phaseLabel } from '../rounds'
import { resumeLabel, useResumeHole } from '../useResumeHole'
import { useRoundOutcomes } from '../useRoundOutcomes'
import { useYearMoney } from '../useYearMoney'
import InstallCard from './InstallCard'
import PhotoScreen from './PhotoScreen'

const LOOK_BACK = 5 // someone may have sat out the latest rounds they set up

function YearMoney({ year, standings, onOpen }) {
  if (!standings) return null
  if (standings.length === 0) return <p className="text-base">Everyone starts {year} at $0.</p>
  return (
    <button type="button" className="block w-full text-left" onClick={onOpen}>
      <span className="block text-sm text-white/85">{year} money in rounds you played</span>
      <span className="mt-1 flex flex-wrap gap-x-5 gap-y-2">
        {standings.map((row) => (
          <span key={row.id} className="block">
            <span className={`block text-base ${row.name === 'You' ? 'font-bold' : ''}`}>{row.name}</span>
            <span className="block text-lg font-bold leading-tight tabular-nums">{formatMoneyShort(row.total)}</span>
          </span>
        ))}
      </span>
    </button>
  )
}

export default function Home({ rounds, me, install, suggestInstall, onOpen, onStart, onSettleEntry, onPastRounds, onSeason }) {
  const [installing, setInstalling] = useState(false)
  const active = findActiveRound(rounds)
  const resumeHole = useResumeHole(active, me)
  const recent = rounds.filter(isFinished).slice(0, LOOK_BACK)
  const outcomes = useRoundOutcomes(recent.map((round) => round.id), me.id)
  const last = recent.map((round) => lastRoundLine(round, outcomes[round.id])).find(Boolean)
  const year = new Date().getFullYear()
  const standings = useYearMoney(rounds, me.id, year)
  const primary = 'w-full min-h-[58px] rounded-xl bg-white px-3 text-lg font-semibold text-emerald-950'
  const quiet = 'min-h-[48px] px-2 text-base'

  return (
    <PhotoScreen>
      <div className="text-white">
        <h1 className="text-[2.5rem] font-bold leading-[1.04] tracking-tight">
          {active ? 'Your round is still open' : greeting(me.display_name)}
        </h1>
        {active
          ? <p className="mt-3 text-lg leading-snug">{active.course || 'A round'}, {dayPhrase(active.played_on).replace(/^on /, '')}. {phaseLabel(active.phase)}.</p>
          : last && <p className="mt-3 text-lg leading-snug">{last}</p>}
      </div>

      <div className="space-y-4 text-white">
        {installing
          ? <div className="text-gray-900"><InstallCard scrollTo install={{ ...install, dismiss: () => { install.dismiss(); setInstalling(false) } }} /></div>
          : <YearMoney year={year} standings={standings} onOpen={onSeason} />}
        <div>
          <button type="button" className={primary} onClick={active ? () => onOpen(active) : onStart}>
            {active ? resumeLabel(active, resumeHole) : 'Start a round'}
          </button>
          <div className="mt-1 flex flex-wrap justify-center gap-x-4">
            {active && <button type="button" className={quiet} onClick={onStart}>Start another</button>}
            {onSettleEntry && <button type="button" className={quiet} onClick={onSettleEntry}>Enter a settle up</button>}
            <button type="button" className={quiet} onClick={onPastRounds}>See past rounds</button>
            {suggestInstall && !installing && <button type="button" className={quiet} onClick={() => setInstalling(true)}>Install app</button>}
          </div>
        </div>
      </div>
    </PhotoScreen>
  )
}
