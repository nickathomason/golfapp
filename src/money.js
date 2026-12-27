// Winnings and losses, with the sign ahead of the dollar sign: +$20.00, −$20.00, $0.00.
export function formatMoney(amount) {
  const cents = Math.round(Number(amount || 0) * 100)
  const dollars = `$${(Math.abs(cents) / 100).toFixed(2)}`
  if (cents > 0) return `+${dollars}`
  if (cents < 0) return `−${dollars}`
  return dollars
}

// For tight spaces: whole dollars lose their cents, so +$15 but +$16.67
export function formatMoneyShort(amount) {
  return formatMoney(amount).replace(/\.00$/, '')
}
