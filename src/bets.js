import { quotaStanding } from './quota'
import { scoreKey } from './scoring'

// How this group settles its bets. The app only proposes winners from these
// rules; the round's creator has the final say on the settle-up screen.
//
// Strokes: the lowest Round HCP plays off scratch and everyone else gets the
// difference, one stroke on each hole whose handicap number is at or below it.
// Front, Back, Overall: holes won on net. Net Score: 18-hole gross minus Round
// HCP. Teams: both partners' net totals added together. Quota: see quota.js. Ties
// share the bet.

export const DEFAULT_BET = 5
const FRONT_LAST_HOLE = 9

// Dollars each loser pays per bet. A round from before the amount could be set has the old $5.
export function betAmountOf(round) {
  return round?.bet_amount == null ? DEFAULT_BET : Number(round.bet_amount)
}

function handicapOf(player) {
  return Math.round(Number(player.playingHandicap) || 0)
}

function playerName(player) {
  return player.name || 'Player'
}

export function strokesGiven(players) {
  const lowest = Math.min(...players.map(handicapOf))
  const strokes = {}
  for (const player of players) strokes[player.player_id] = handicapOf(player) - lowest
  return strokes
}

export function strokesOnHole(strokes, strokeIndex) {
  if (!strokes || !strokeIndex) return 0
  return Math.floor(strokes / 18) + (strokeIndex <= strokes % 18 ? 1 : 0)
}

// A hole is won outright or not at all: a shared low score wins nobody the hole.
export function holeResult(players, rows, hole, strokes = strokesGiven(players)) {
  let best = null
  let winner = null
  for (const player of players) {
    const gross = rows[scoreKey(player.player_id, hole.hole)]?.strokes
    if (gross == null) return { decided: false, winner: null, net: null }
    const net = gross - strokesOnHole(strokes[player.player_id], hole.strokeIndex)
    if (best === null || net < best) {
      best = net
      winner = player.player_id
    } else if (net === best) {
      winner = null
    }
  }
  return { decided: players.length > 0, winner, net: best }
}

function leaders(players, valueOf, lowWins) {
  const values = players.map(valueOf)
  const best = lowWins ? Math.min(...values) : Math.max(...values)
  return players.filter((player) => valueOf(player) === best).map((player) => player.player_id)
}

function holesWonBet(players, holesWon, fromHole, toHole) {
  const count = (player) => holesWon.filter((won) => won.hole >= fromHole && won.hole <= toHole && won.winner === player.player_id).length
  const anyWon = players.some((player) => count(player) > 0)
  return {
    unit: 'holes won',
    scores: players
      .map((player) => ({ label: playerName(player), value: count(player) }))
      .sort((a, b) => b.value - a.value),
    winners: anyWon ? leaders(players, count, false) : []
  }
}

export function proposeWinners(players, rows, holes) {
  const strokes = strokesGiven(players)
  const holesWon = holes.map((hole) => ({ hole: hole.hole, ...holeResult(players, rows, hole, strokes) }))
  const lastHole = holes.length

  const netTotal = {}
  let incomplete = players.length === 0
  for (const player of players) {
    let gross = 0
    for (const hole of holes) {
      const holeStrokes = rows[scoreKey(player.player_id, hole.hole)]?.strokes
      if (holeStrokes == null) incomplete = true
      else gross += holeStrokes
    }
    netTotal[player.player_id] = gross - handicapOf(player)
  }
  const net = (player) => netTotal[player.player_id]

  const teamNumbers = [...new Set(players.map((player) => player.team).filter((team) => team != null))].sort()
  const teams = teamNumbers.map((team) => {
    const members = players.filter((player) => player.team === team)
    return {
      team,
      members,
      label: `Team ${team}: ${members.map(playerName).join(' and ')}`,
      value: members.reduce((sum, player) => sum + net(player), 0)
    }
  })
  const quotaMargin = (player) => quotaStanding(player, rows, holes).pace

  const bestTeam = Math.min(...teams.map((team) => team.value))
  const winningTeams = teams.filter((team) => team.value === bestTeam).map((team) => team.team)

  return {
    front: holesWonBet(players, holesWon, 1, FRONT_LAST_HOLE),
    back: holesWonBet(players, holesWon, FRONT_LAST_HOLE + 1, lastHole),
    overall: holesWonBet(players, holesWon, 1, lastHole),
    net_overall: {
      unit: 'net',
      incomplete,
      scores: incomplete ? [] : players
        .map((player) => ({ label: playerName(player), value: net(player) }))
        .sort((a, b) => a.value - b.value),
      winners: incomplete ? [] : leaders(players, net, true)
    },
    teams: {
      unit: 'net',
      incomplete: incomplete || teams.length < 2,
      scores: incomplete ? [] : teams.map(({ label, value }) => ({ label, value })),
      winners: incomplete || teams.length < 2
        ? []
        : players.filter((player) => winningTeams.includes(player.team)).map((player) => player.player_id)
    },
    quota: {
      unit: 'quota',
      incomplete,
      scores: incomplete ? [] : players
        .map((player) => ({ label: playerName(player), value: quotaMargin(player) }))
        .sort((a, b) => b.value - a.value),
      winners: incomplete ? [] : leaders(players, quotaMargin, false)
    }
  }
}

export function greenieCategoryByHole(holes) {
  const categories = {}
  holes
    .filter((hole) => hole.par === 3)
    .slice(0, 4)
    .forEach((hole, index) => {
      categories[hole.hole] = `greenie_${index + 1}`
    })
  return categories
}

// What each player wins or owes, in dollars: the same sums close_round() does.
export function payoutPreview(playerIds, winnersByCategory, bet = DEFAULT_BET) {
  const totals = {}
  for (const playerId of playerIds) totals[playerId] = 0
  for (const chosen of Object.values(winnersByCategory)) {
    const winners = playerIds.filter((playerId) => chosen.includes(playerId))
    if (winners.length === 0) continue
    const losers = playerIds.filter((playerId) => !winners.includes(playerId))
    const pot = bet * losers.length
    for (const playerId of losers) totals[playerId] -= bet
    for (const playerId of winners) totals[playerId] += pot / winners.length
  }
  return totals
}
