import { formatMoney } from '../money'
import { settlePayments } from '../payouts'

// Who hands money to whom, then what each player is up or down. totals is dollars by player id.
export default function Payout({ players, totals, note = null, children }) {
  const nameOf = (playerId) => players.find((player) => player.player_id === playerId)?.name || 'Player'
  const payments = settlePayments(players.map((player) => player.player_id), totals)

  return (
    <section className="rounded-2xl border bg-white p-3" aria-label="Payout">
      <h4 className="font-semibold">Payout</h4>
      {note && <p className="text-sm text-gray-600">{note}</p>}
      {payments.length > 0 ? (
        <ul className="mt-2 space-y-1.5" aria-label="Who pays whom">
          {payments.map((payment) => (
            <li key={`${payment.from}-${payment.to}`} className="flex items-center justify-between gap-3 rounded-lg bg-emerald-50 px-3 py-2.5 text-base text-emerald-950">
              <span className="min-w-0 break-words"><strong>{nameOf(payment.from)}</strong> pays <strong>{nameOf(payment.to)}</strong></span>
              <span className="shrink-0 text-lg font-bold tabular-nums">${payment.amount.toFixed(2)}</span>
            </li>
          ))}
        </ul>
      ) : <p className="mt-2 text-base">Nobody owes anything.</p>}
      <h5 className="mt-3 text-sm font-medium text-gray-600">Up or down overall</h5>
      <ul>
        {players.map((player) => {
          const amount = totals[player.player_id] || 0
          return (
            <li key={player.player_id} className="flex justify-between py-0.5 text-base">
              <span>{player.name}</span>
              <span className={`font-semibold tabular-nums ${amount > 0 ? 'text-green-700' : amount < 0 ? 'text-red-700' : 'text-gray-700'}`}>
                {formatMoney(amount)}
              </span>
            </li>
          )
        })}
      </ul>
      {children}
    </section>
  )
}
