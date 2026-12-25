import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { sumHoleScores } from '../heritage'

export default function ScoreConfirm({ round, me, canManage, onPhaseChange }) {
  const [players, setPlayers] = useState([])
  const [scores, setScores] = useState([])
  const [message, setMessage] = useState(null)

  const load = async () => {
    const [{ data: playerRows, error: playerError }, { data: scoreRows, error: scoreError }] = await Promise.all([
      supabase
        .from('round_players')
        .select('player_id, score_confirmed, tee_set, playing_handicap, profiles(display_name)')
        .eq('round_id', round.id),
      supabase.from('scores').select('player_id, hole, strokes').eq('round_id', round.id)
    ])
    if (playerError || scoreError) {
      setMessage(playerError?.message || scoreError?.message)
      return
    }
    setPlayers(playerRows || [])
    setScores(scoreRows || [])
  }

  useEffect(() => {
    load()
  }, [round.id])

  const confirmPlayer = async (playerId) => {
    const { error } = await supabase
      .from('round_players')
      .update({ score_confirmed: true })
      .eq('round_id', round.id)
      .eq('player_id', playerId)
    if (error) {
      setMessage(error.message)
      return
    }
    await load()
  }

  const openSettleUp = async () => {
    if (!canManage) return
    if (players.some((player) => !player.score_confirmed)) {
      setMessage('Confirm every scorecard before settle-up.')
      return
    }
    const { error } = await supabase.from('rounds').update({ phase: 'settle' }).eq('id', round.id)
    if (error) {
      setMessage(error.message)
      return
    }
    onPhaseChange('settle')
  }

  return (
    <section className="space-y-3">
      <h3 className="text-lg font-semibold">Confirm scores</h3>
      <p className="text-sm text-gray-600">Each player confirms their card. The round manager can confirm for anyone who has not.</p>
      {message && <p className="text-sm text-red-700" role="alert">{message}</p>}
      {players.map((player) => {
        const scoresByHole = {}
        for (const row of scores.filter((score) => score.player_id === player.player_id)) {
          scoresByHole[row.hole] = row.strokes
        }
        const total = sumHoleScores(scoresByHole, 1, 18)
        const canConfirm = Boolean(me && (canManage || player.player_id === me.id))
        return (
          <div key={player.player_id} className="border rounded-lg p-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-medium">{player.profiles?.display_name || 'Player'}</p>
              <p className="text-sm text-gray-600">
                {total.filled} of 18 holes · Gross {total.filled ? total.total : '—'}
                {player.score_confirmed ? ' · Confirmed' : ''}
              </p>
            </div>
            {!player.score_confirmed && canConfirm && (
              <button type="button" onClick={() => confirmPlayer(player.player_id)} className="min-h-[44px] px-4 py-2 bg-black text-white rounded-lg text-base">
                Confirm
              </button>
            )}
          </div>
        )
      })}
      {canManage && (
        <button type="button" onClick={openSettleUp} className="w-full min-h-[44px] bg-blue-600 text-white rounded-lg px-3 py-2 text-base">
          Continue to settle up
        </button>
      )}
    </section>
  )
}
