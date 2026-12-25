// Winnings and losses, with the sign ahead of the dollar sign: +$20.00, −$20.00, $0.00.
export function formatMoney(amount) {
  const cents = Math.round(Number(amount || 0) * 100)
  const dollars = `$${(Math.abs(cents) / 100).toFixed(2)}`
  if (cents > 0) return `+${dollars}`
  if (cents < 0) return `−${dollars}`
  return dollars
}
