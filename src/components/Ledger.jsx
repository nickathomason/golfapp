import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { getCategoryLabel } from '../categories'
import { formatMoney } from '../money'
import { ledgerTotals } from '../payouts'
import Payout from './Payout'

// What a closed round paid out, as close_round() recorded it
export default function Ledger({ round, refreshKey }) {
  const [rows, setRows] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    let cancelled = false
    supabase
      .from('points_ledger')
      .select('player_id, points, reason, created_at, profiles(display_name)')
      .eq('round_id', round.id)
      .order('created_at', { ascending: true })
      .then(({ data, error: failure }) => {
        if (cancelled) return
        setError(failure?.message || null)
        if (data) setRows(data)
      })
    return () => {
      cancelled = true
    }
  }, [round.id, refreshKey])

  if (error) return <p className="text-sm text-red-700" role="alert">The payout could not be loaded: {error}</p>
  if (!rows?.length) return null

  const names = new Map(rows.map((row) => [row.player_id, row.profiles?.display_name || 'Player']))
  const players = [...names].map(([player_id, name]) => ({ player_id, name })).sort((a, b) => a.name.localeCompare(b.name))
  const bets = [...new Set(rows.map((row) => row.reason.replace(/^(won|lost):/, '')))]
  const amount = (bet, playerId) => rows.find((row) => row.player_id === playerId && row.reason.endsWith(`:${bet}`))?.points

  return (
    <Payout players={players} totals={ledgerTotals(rows)}>
      {!round.settle_only && <details className="mt-1">
        <summary className="flex min-h-[44px] cursor-pointer items-center text-sm text-blue-700">Show each bet</summary>
        <ul className="space-y-2 pb-1">
          {bets.map((bet) => (
            <li key={bet} className="border-t pt-2 text-sm">
              <p className="font-medium">{getCategoryLabel(bet)}</p>
              <p className="flex flex-wrap gap-x-4 text-gray-700">
                {players.filter((player) => amount(bet, player.player_id) != null).map((player) => (
                  <span key={player.player_id} className="whitespace-nowrap">{player.name} {formatMoney(amount(bet, player.player_id))}</span>
                ))}
              </p>
            </li>
          ))}
        </ul>
      </details>}
    </Payout>
  )
}
