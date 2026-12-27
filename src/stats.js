import { DRIVE_RESULTS, SHOT_COUNTS } from './roundDefaults'

const HIT = 'Hit'

function average(values) {
  if (values.length === 0) return null
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

// What each player recorded beyond the score, for one round. rows are the round's
// score rows; a stat left blank on a hole is not counted for that hole.
export function roundStats(players, rows) {
  return players.map((player) => {
    const mine = rows
      .filter((row) => row.player_id === player.player_id)
      .sort((a, b) => a.hole - b.hole)

    const putts = mine.filter((row) => row.putts != null).map((row) => Number(row.putts))
    const teeShots = mine.filter((row) => row.drive_result).map((row) => row.drive_result)
    const firstPutts = mine.filter((row) => row.first_putt_feet != null).map((row) => Number(row.first_putt_feet))
    // A gimme is saved as 0. It is counted on its own, so it doesn't pull the average down.
    const measured = firstPutts.filter((feet) => feet > 0)
    const notes = mine
      .filter((row) => row.note && row.note.trim())
      .map((row) => ({ hole: row.hole, note: row.note.trim() }))
    const shotCounts = SHOT_COUNTS.map(({ key, label }) => ({
      key,
      label,
      total: mine.reduce((sum, row) => sum + (Number(row[key]) || 0), 0)
    })).filter((entry) => entry.total > 0)

    const misses = DRIVE_RESULTS
      .filter((result) => result !== HIT)
      .map((result) => ({ result, count: teeShots.filter((shot) => shot === result).length }))
      .filter((miss) => miss.count > 0)

    return {
      player_id: player.player_id,
      name: player.name,
      putts: {
        holes: putts.length,
        total: putts.reduce((sum, value) => sum + value, 0),
        average: average(putts),
        onePutts: putts.filter((value) => value === 1).length,
        threePutts: putts.filter((value) => value >= 3).length
      },
      teeShots: {
        holes: teeShots.length,
        hit: teeShots.filter((shot) => shot === HIT).length,
        misses
      },
      firstPutt: { holes: measured.length, averageFeet: average(measured), gimmes: firstPutts.length - measured.length },
      notes,
      shotCounts,
      hasAny: putts.length + teeShots.length + firstPutts.length + notes.length + shotCounts.length > 0
    }
  })
}
