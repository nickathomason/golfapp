// A settle up typed in by hand. Each entry is { playerId, name, side, amount }, where side is 'won',
// 'lost' or '' until it is picked, and amount is the text being typed. Phone number pads have no
// minus key, so the sign is a button.

const MAX_DOLLARS = 10000

// A typed amount in cents, or null if it is blank or isn't one
export function typedCents(text) {
  const typed = String(text ?? '').trim().replace(/^\$/, '')
  if (!/^(\d+(\.\d{0,2})?|\.\d{1,2})$/.test(typed)) return null
  const cents = Math.round(Number(typed) * 100)
  return cents <= MAX_DOLLARS * 100 ? cents : null
}

function signedCents(entry) {
  const cents = typedCents(entry.amount)
  if (cents === null) return null
  if (cents === 0) return 0
  return entry.side === 'won' ? cents : entry.side === 'lost' ? -cents : null
}

const isBlank = (entry) => String(entry.amount ?? '').trim() === ''

// Winnings less losses so far, in cents. Zero once the two match.
export function outOfBalance(entries) {
  return entries.reduce((total, entry) => total + (signedCents(entry) || 0), 0)
}

// With one player left blank, what they must have won or lost: { playerId, side, amount }, or null
export function lastAmount(entries) {
  const blank = entries.filter(isBlank)
  if (entries.length < 2 || blank.length !== 1) return null
  if (entries.some((entry) => entry !== blank[0] && signedCents(entry) === null)) return null
  const owed = -outOfBalance(entries)
  return {
    playerId: blank[0].playerId,
    side: owed > 0 ? 'won' : owed < 0 ? 'lost' : '',
    amount: (Math.abs(owed) / 100).toFixed(2).replace(/\.00$/, '')
  }
}

// What still has to be fixed before saving, or null
export function entryProblem(entries) {
  if (entries.length < 2) return 'Add at least two players.'
  const blank = entries.find(isBlank)
  if (blank) return `Type an amount for ${blank.name}, or 0 if they broke even.`
  const wrong = entries.find((entry) => typedCents(entry.amount) === null)
  if (wrong) return `Check the amount for ${wrong.name}. It should be a number such as 15 or 12.50.`
  const unsigned = entries.find((entry) => signedCents(entry) === null)
  if (unsigned) return `Tap Won or Lost for ${unsigned.name}.`
  const off = outOfBalance(entries)
  if (off === 0) return null
  const gap = `$${(Math.abs(off) / 100).toFixed(2)}`
  return `The winnings are ${gap} ${off > 0 ? 'more' : 'less'} than the losses. They have to match.`
}

export function entryAmounts(entries) {
  return entries.map((entry) => ({ player_id: entry.playerId, amount: signedCents(entry) / 100 }))
}

// The entries for a saved settle up, from its ledger rows
export function entriesFromLedger(rows) {
  return rows
    .map((row) => {
      const points = Number(row.points)
      return {
        playerId: row.player_id,
        name: row.profiles?.display_name || 'Player',
        side: points > 0 ? 'won' : points < 0 ? 'lost' : '',
        amount: Math.abs(points).toFixed(2).replace(/\.00$/, '')
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name))
}
