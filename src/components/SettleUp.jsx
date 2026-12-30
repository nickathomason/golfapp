import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../supabaseClient'
import { betAmountOf, greenieCategoryByHole, payoutPreview, proposeWinners } from '../bets'
import { CATEGORY_ORDER, getCategoryLabel } from '../categories'
import { courseCard } from '../courses'
import { loadCourseHoles } from '../loadCourseHoles'
import { formatBet, parseBetAmount } from '../money'
import { formatMargin } from '../quota'
import { scoreKey } from '../scoring'
import BetAmount from './BetAmount'
import Payout from './Payout'

function sameMembers(a, b) {
  return a.length === b.length && a.every((id) => b.includes(id))
}

// First names keep the score lines short; full names stay where two players share one.
function shortNames(players) {
  const firsts = players.map((player) => player.name.split(' ')[0])
  return players.map((player, index) => ({
    ...player,
    name: firsts.indexOf(firsts[index]) === firsts.lastIndexOf(firsts[index]) ? firsts[index] : player.name
  }))
}

function proposalText(proposal) {
  if (!proposal) return null
  if (proposal.noCard) return 'The app has no pars for this course, so there is no suggestion.'
  if (proposal.incomplete) return 'Not every hole is scored, so there is no suggestion.'
  if (proposal.unit === 'holes won') {
    if (proposal.winners.length === 0) return 'No hole was won outright.'
    return `Holes won: ${proposal.scores.map((score) => `${score.label} ${score.value}`).join(' · ')}`
  }
  if (proposal.unit === 'quota') {
    return `Against quota: ${proposal.scores.map((score) => `${score.label} ${formatMargin(score.value)}`).join(' · ')}`
  }
  return `Net: ${proposal.scores.map((score) => `${score.label} ${score.value}`).join(' · ')}`
}

export default function SettleUp({ round, canManage, scoresVersion = 0, onClosed, onReopened, onRoundUpdated }) {
  const [data, setData] = useState(null)
  const [betText, setBetText] = useState(null) // the amount being typed, or null to show the saved one
  const [overrides, setOverrides] = useState({})
  const [changing, setChanging] = useState([])
  const [message, setMessage] = useState(null)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const closed = round.phase === 'closed'
  const canEdit = canManage && !closed

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      const [players, scores, categories, results, holes, saved] = await Promise.all([
        supabase
          .from('round_players')
          .select('player_id, team, playing_handicap, profiles(display_name)')
          .eq('round_id', round.id),
        supabase.from('scores').select('player_id, hole, strokes').eq('round_id', round.id),
        supabase.from('round_categories').select('category, active').eq('round_id', round.id),
        supabase.from('round_results').select('category, player_id').eq('round_id', round.id),
        loadCourseHoles(round.course),
        // Another phone may have changed the bet amount since this one loaded the round
        supabase.from('rounds').select('*').eq('id', round.id).maybeSingle()
      ])
      if (cancelled) return
      const error = players.error || scores.error || categories.error || results.error || saved.error
      if (error) {
        setMessage(error.message)
        return
      }
      const rows = {}
      for (const score of scores.data || []) rows[scoreKey(score.player_id, score.hole)] = score
      setData({
        players: (players.data || [])
          .map((row) => ({
            player_id: row.player_id,
            name: row.profiles?.display_name || 'Player',
            team: row.team,
            playingHandicap: row.playing_handicap
          }))
          .sort((a, b) => a.name.localeCompare(b.name)),
        rows,
        holes,
        active: CATEGORY_ORDER.filter((category) =>
          (categories.data || []).some((row) => row.category === category && row.active)),
        results: results.data || [],
        bet: betAmountOf(saved.data),
        betEditable: saved.data?.bet_amount != null
      })
    }
    load()
    return () => {
      cancelled = true
    }
  }, [round.id, round.course, round.phase, scoresVersion])

  const proposals = useMemo(() => {
    if (!data) return {}
    const proposed = proposeWinners(shortNames(data.players), data.rows, data.holes)
    // Quota points come from par, and a course with no card only has Heritage's pars to borrow
    if (!courseCard(round.course)) proposed.quota = { noCard: true, scores: [], winners: [] }
    return proposed
  }, [data, round.course])

  // A bet keeps what is saved for it, then what the manager picked here, then the suggestion.
  const winners = useMemo(() => {
    if (!data) return {}
    const playerIds = data.players.map((player) => player.player_id)
    const chosen = {}
    for (const category of data.active) {
      const saved = data.results
        .filter((row) => row.category === category && playerIds.includes(row.player_id))
        .map((row) => row.player_id)
      if (overrides[category]) chosen[category] = overrides[category]
      else if (saved.length > 0 || closed) chosen[category] = saved
      else chosen[category] = proposals[category]?.winners || []
    }
    return chosen
  }, [data, overrides, proposals, closed])

  if (!data) {
    return message
      ? <p className="text-sm text-red-700" role="alert">{message}</p>
      : <p className="text-sm text-gray-600">Loading settle-up…</p>
  }

  const { players, active, holes } = data
  const typedBet = betText === null ? data.bet : parseBetAmount(betText)
  const bet = typedBet ?? data.bet
  const playerIds = players.map((player) => player.player_id)
  const nameOf = (playerId) => players.find((player) => player.player_id === playerId)?.name || 'Player'
  const payouts = payoutPreview(playerIds, winners, bet)
  const greenieHoles = Object.fromEntries(
    Object.entries(greenieCategoryByHole(holes)).map(([hole, category]) => [category, hole])
  )

  const toggle = (category, playerId) => {
    setConfirming(false)
    setOverrides((current) => {
      const now = winners[category] || []
      const next = now.includes(playerId) ? now.filter((id) => id !== playerId) : [...now, playerId]
      return { ...current, [category]: next }
    })
  }

  const applySuggestion = (category) => {
    setOverrides((current) => ({ ...current, [category]: proposals[category].winners }))
  }

  const saveBet = async () => {
    if (typedBet === null || typedBet === data.bet) return null
    const { error } = await supabase.from('rounds').update({ bet_amount: typedBet }).eq('id', round.id)
    if (error) return error
    setData((current) => ({ ...current, bet: typedBet }))
    onRoundUpdated?.({ bet_amount: typedBet })
    return null
  }

  const leaveBet = async () => {
    setMessage(null)
    const error = await saveBet()
    if (error) setMessage(`The bet amount was not saved: ${error.message}`)
  }

  const closeRound = async () => {
    setBusy(true)
    setMessage(null)
    const rows = active.flatMap((category) =>
      (winners[category] || []).map((playerId) => ({ round_id: round.id, category, player_id: playerId })))

    let error = await saveBet()
    if (!error) ({ error } = await supabase.from('round_results').delete().eq('round_id', round.id))
    if (!error && rows.length > 0) ({ error } = await supabase.from('round_results').insert(rows))
    if (!error) ({ error } = await supabase.rpc('close_round', { p_round: round.id }))
    if (!error) ({ error } = await supabase.from('rounds').update({ phase: 'closed' }).eq('id', round.id))
    setBusy(false)
    if (error) {
      setMessage(`The round was not closed: ${error.message}`)
      return
    }
    setConfirming(false)
    setOverrides({})
    setBetText(null)
    onClosed()
  }

  const reopen = async () => {
    setBusy(true)
    setMessage(null)
    const { error } = await supabase.from('rounds').update({ phase: 'settle' }).eq('id', round.id)
    setBusy(false)
    if (error) {
      setMessage(error.message)
      return
    }
    onReopened()
  }

  return (
    <section className="space-y-3" aria-labelledby="settle-up-heading">
      <div>
        <h3 id="settle-up-heading" className="text-lg font-semibold">{closed ? 'Winners' : 'Settle up'}</h3>
        {canEdit && (
          <p className="text-sm text-gray-600">
            Winners are filled in from the scorecard. Tap Change to pick someone else.
          </p>
        )}
        {!canManage && !closed && (
          <p className="text-sm text-gray-600">The round manager confirms the winners and closes the round.</p>
        )}
      </div>

      {message && <p className="text-sm text-red-700" role="alert">{message}</p>}

      <ul className="space-y-2">
        {active.map((category) => {
          const chosen = winners[category] || []
          const proposal = proposals[category]
          const changed = Boolean(proposal && proposal.winners.length > 0 && !sameMembers(chosen, proposal.winners))
          const title = greenieHoles[category]
            ? `${getCategoryLabel(category)} · hole ${greenieHoles[category]}`
            : getCategoryLabel(category)
          // Bets the app can't work out, such as greenies, start with the names showing.
          const picking = canEdit && (changing.includes(category) || (chosen.length === 0 && !proposal?.winners.length))
          return (
            <li key={category} className="rounded-2xl border bg-white p-3 space-y-2">
              <div className="flex items-baseline justify-between gap-3">
                <h4 className="font-semibold shrink-0">{title}</h4>
                <p className={`text-right text-base ${chosen.length ? 'font-semibold text-emerald-800' : 'text-gray-600'}`}>
                  {chosen.length ? chosen.map(nameOf).join(', ') : 'No winner'}
                </p>
              </div>
              {!closed && proposal && <p className="text-sm text-gray-600">{proposalText(proposal)}</p>}
              {canEdit && !picking && (
                <button
                  type="button"
                  className="min-h-[44px] text-sm text-blue-700"
                  aria-label={`Change the winner of ${title}`}
                  onClick={() => setChanging((current) => [...current, category])}
                >
                  Change
                </button>
              )}
              {picking && (
                <div className="grid grid-cols-2 gap-2">
                  {players.map((player) => {
                    const selected = chosen.includes(player.player_id)
                    return (
                      <button
                        key={player.player_id}
                        type="button"
                        aria-pressed={selected}
                        aria-label={`${player.name} wins ${title}`}
                        onClick={() => toggle(category, player.player_id)}
                        className={`min-h-[44px] rounded-lg border px-2 py-2 text-base ${selected ? 'bg-emerald-800 text-white border-emerald-800' : 'bg-white'}`}
                      >
                        {player.name}
                      </button>
                    )
                  })}
                </div>
              )}
              {canEdit && changed && (
                <button type="button" className="min-h-[44px] text-sm text-blue-700" onClick={() => applySuggestion(category)}>
                  Use the suggestion: {proposal.winners.map(nameOf).join(', ')}
                </button>
              )}
            </li>
          )
        })}
      </ul>

      {canEdit && data.betEditable && (
        <BetAmount
          value={betText ?? String(data.bet)}
          invalid={typedBet === null}
          onChange={(text) => { setConfirming(false); setBetText(text) }}
          onBlur={leaveBet}
        />
      )}

      {!closed && (
        <Payout players={players} totals={payouts} note={`Each loser pays ${formatBet(bet)} a bet and the winners split it.`} />
      )}

      {canEdit && (confirming ? (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 space-y-3">
          <p className="text-base">Close the round and record these payouts on the leaderboard?</p>
          <div className="flex gap-2">
            <button type="button" className="flex-1 min-h-[44px] border rounded-lg bg-white px-3 py-2 text-base" onClick={() => setConfirming(false)}>
              Keep editing
            </button>
            <button type="button" className="flex-1 min-h-[44px] bg-emerald-800 text-white rounded-lg px-3 py-2 text-base disabled:opacity-50" disabled={busy} onClick={closeRound}>
              {busy ? 'Closing…' : 'Close and pay out'}
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="w-full min-h-[52px] bg-emerald-800 text-white rounded-xl px-3 py-3 text-lg font-semibold disabled:opacity-50" disabled={typedBet === null} onClick={() => setConfirming(true)}>
          Close round and pay out
        </button>
      ))}

      {canManage && closed && (
        <button type="button" className="min-h-[44px] text-sm text-blue-700 disabled:opacity-50" disabled={busy} onClick={reopen}>
          Reopen to change winners
        </button>
      )}
    </section>
  )
}
