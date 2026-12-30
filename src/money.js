// Winnings and losses, with the sign ahead of the dollar sign: +$20.00, −$20.00, $0.00.
export function formatMoney(amount) {
  const cents = Math.round(Number(amount || 0) * 100)
  const dollars = `$${(Math.abs(cents) / 100).toFixed(2)}`
  if (cents > 0) return `+${dollars}`
  if (cents < 0) return `−${dollars}`
  return dollars
}

// A typed bet amount in dollars, or null if it isn't one
export function parseBetAmount(text) {
  const typed = String(text ?? '').trim().replace(/^\$/, '')
  if (!/^(\d+(\.\d{0,2})?|\.\d{1,2})$/.test(typed)) return null
  const amount = Number(typed)
  return amount <= 1000 ? amount : null
}

// $5, or $2.50 when there are cents
export function formatBet(amount) {
  return `$${Number(amount).toFixed(2).replace(/\.00$/, '')}`
}

// For tight spaces: whole dollars lose their cents, so +$15 but +$16.67
export function formatMoneyShort(amount) {
  return formatMoney(amount).replace(/\.00$/, '')
}
