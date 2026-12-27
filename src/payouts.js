// Bets are split to the cent, so equal shares can differ by one per bet. Not worth a payment.
const LOOSE_CHANGE = 9

const cents = (dollars) => Math.round(Number(dollars || 0) * 100)

// Turns what each player is up or down into who hands money to whom, in few payments: anyone
// whose debt matches what someone is owed pays them, then the biggest debt pays the biggest win.
// totals is dollars by player id. Players keep their order, so near ties always come out the same.
export function settlePayments(playerIds, totals) {
  const owes = playerIds.map((id) => ({ id, left: -cents(totals[id]) })).filter((row) => row.left > LOOSE_CHANGE)
  const owed = playerIds.map((id) => ({ id, left: cents(totals[id]) })).filter((row) => row.left > LOOSE_CHANGE)
  const payments = []
  const pay = (from, to, amount) => {
    payments.push({ from: from.id, to: to.id, amount: amount / 100 })
    from.left -= amount
    to.left -= amount
  }
  const open = (rows) => rows.filter((row) => row.left > LOOSE_CHANGE)
  const biggest = (rows) => rows.reduce((best, row) => (row.left > best.left + LOOSE_CHANGE ? row : best))

  while (open(owes).length > 0 && open(owed).length > 0) {
    const pairs = open(owes).flatMap((from) => open(owed).map((to) => ({ from, to })))
    const { from, to } = pairs.find((pair) => Math.abs(pair.from.left - pair.to.left) <= LOOSE_CHANGE)
      || { from: biggest(open(owes)), to: biggest(open(owed)) }
    pay(from, to, Math.min(from.left, to.left))
  }
  const place = (id) => playerIds.indexOf(id)
  return payments.sort((a, b) => place(a.from) - place(b.from) || b.amount - a.amount)
}

export function ledgerTotals(rows) {
  const totals = {}
  for (const row of rows) totals[row.player_id] = (totals[row.player_id] || 0) + cents(row.points)
  for (const id of Object.keys(totals)) totals[id] /= 100
  return totals
}

// What the rounds list says about each finished round: who won the most, and how one player did
export function roundOutcomes(roundIds, ledger, scores, playerId) {
  const outcomes = {}
  for (const id of roundIds) {
    const rows = ledger.filter((row) => row.round_id === id)
    const totals = ledgerTotals(rows)
    const best = Math.max(0, ...Object.values(totals))
    const ahead = best > 0 ? Object.keys(totals).filter((player) => cents(best) - cents(totals[player]) <= LOOSE_CHANGE) : []
    const strokes = scores.filter((row) => row.round_id === id && row.player_id === playerId && row.strokes != null)
    outcomes[id] = {
      winners: ahead.map((player) => (player === playerId ? 'You' : rows.find((row) => row.player_id === player).profiles?.display_name || 'A player')),
      best,
      mine: totals[playerId] ?? null,
      score: strokes.length ? strokes.reduce((sum, row) => sum + row.strokes, 0) : null,
      holes: strokes.length
    }
  }
  return outcomes
}

export function listNames(names) {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}
