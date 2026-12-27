import { greenieCategoryByHole, holeResult, strokesGiven } from './bets'

export function playerInitials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function greenieWinnerForHole(holeNumber, holes, greenieWinners) {
  const category = greenieCategoryByHole(holes)[holeNumber]
  return category ? greenieWinners?.[category] || null : null
}

// Marks follow playing order: a hole win is a dot, a greenie is G, and both on
// the same par 3 is G•. Tied or unfinished holes add nothing unless a greenie
// was already awarded.
export function playerMarks(playerId, players, rows, holes, greenieWinners = {}) {
  const strokes = strokesGiven(players)
  const marks = []
  for (const hole of holes) {
    const result = holeResult(players, rows, hole, strokes)
    const wonHole = result.decided && result.winner === playerId
    const wonGreenie = greenieWinnerForHole(hole.hole, holes, greenieWinners) === playerId
    if (wonHole && wonGreenie) marks.push('G•')
    else if (wonGreenie) marks.push('G')
    else if (wonHole) marks.push('•')
  }
  return marks
}

export function holesWonCount(playerId, players, rows, holes) {
  const strokes = strokesGiven(players)
  let won = 0
  for (const hole of holes) {
    const result = holeResult(players, rows, hole, strokes)
    if (result.decided && result.winner === playerId) won += 1
  }
  return won
}

// Who is ahead, in one line
export function leaderText(board) {
  if (!board?.leaders.length) return { who: 'All square', detail: '' }
  const names = board.leaders.map((row) => row.player.name)
  const who = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
  return {
    who: `${who} ${names.length === 1 ? 'leads' : 'lead'}`,
    detail: `${board.holesWon} ${board.holesWon === 1 ? 'hole' : 'holes'} won`
  }
}

export function holesWonLeaderboard(players, rows, holes, greenieWinners = {}) {
  const standings = (players || []).map((player) => ({
    player,
    holesWon: holesWonCount(player.player_id, players, rows, holes),
    marks: playerMarks(player.player_id, players, rows, holes, greenieWinners)
  }))
  const best = standings.reduce((max, row) => Math.max(max, row.holesWon), 0)
  const leaders = standings.filter((row) => row.holesWon === best)
  const allSquare = standings.length > 1 && leaders.length === standings.length
  return {
    allSquare,
    holesWon: best,
    leaders: allSquare ? [] : leaders,
    standings
  }
}
