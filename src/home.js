import { formatMoneyShort } from './money'
import { ledgerTotals } from './payouts'
import { formatRoundDate } from './rounds'

export function firstName(name) {
  return String(name || '').trim().split(/\s+/)[0]
}

export function greeting(name, now = new Date()) {
  const hour = now.getHours()
  const part = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'
  return `Good ${part}${firstName(name) ? `, ${firstName(name)}` : ''}`
}

export function isFinished(round) {
  return !round.phase || round.phase === 'closed' // rounds from before the guided flow have no phase
}

export function finishedInYear(rounds, year) {
  return rounds.filter((round) => isFinished(round) && String(round.played_on).startsWith(`${year}-`))
}

// "today", "yesterday", "on Saturday" within the week, then "on Sat, Dec 12"
export function dayPhrase(isoDate, today = new Date(), locale = undefined) {
  const label = formatRoundDate(isoDate, today, locale)
  if (label === 'Today' || label === 'Yesterday') return label.toLowerCase()
  const [year, month, day] = isoDate.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  const daysAgo = Math.round((new Date(today.getFullYear(), today.getMonth(), today.getDate()) - date) / 86400000)
  return `on ${daysAgo > 1 && daysAgo < 7 ? date.toLocaleDateString(locale, { weekday: 'long' }) : label}`
}

// "You shot 84 on Saturday and won $15." Null when there is neither a score nor money to tell.
export function lastRoundLine(round, outcome, holeCount = 18, today = new Date(), locale = undefined) {
  const { score, holes, mine } = outcome || {}
  const when = dayPhrase(round.played_on, today, locale)
  const amount = formatMoneyShort(Math.abs(mine || 0)).replace('+', '')
  const result = mine == null ? null : amount === '$0' ? 'broke even' : `${mine > 0 ? 'won' : 'lost'} ${amount}`
  if (score == null) return result && `You ${result} ${when}.`
  const shot = `You shot ${score}${holes < holeCount ? ` through ${holes} ${holes === 1 ? 'hole' : 'holes'}` : ''} ${when}`
  return `${shot}${result ? ` and ${result}` : ''}.`
}

// Everyone's money from the given ledger rows, most first, by first name
export function moneyStandings(ledger, myId) {
  const totals = ledgerTotals(ledger)
  const names = {}
  for (const row of ledger) names[row.player_id] = firstName(row.profiles?.display_name) || 'A player'
  return Object.keys(totals)
    .map((id) => ({ id, name: id === myId ? 'You' : names[id], total: totals[id] }))
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name))
}
