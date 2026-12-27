import { useState, useEffect } from 'react'
import { supabase } from '../supabaseClient'
import { formatMoney } from '../money'

export default function Summary({ initialFilter = 'all' }) {
  const [playerTotals, setPlayerTotals] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [timeFilter, setTimeFilter] = useState(initialFilter) // all, ytd, mtd, custom
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  useEffect(() => {
    loadSummary()
  }, [timeFilter, startDate, endDate])

  const loadSummary = async () => {
    try {
      setLoading(true)
      setLoadError(null)

      // Determine date filter
      let dateFilter = null
      const now = new Date()

      if (timeFilter === 'ytd') {
        dateFilter = `${now.getFullYear()}-01-01`
      } else if (timeFilter === 'mtd') {
        const month = String(now.getMonth() + 1).padStart(2, '0')
        dateFilter = `${now.getFullYear()}-${month}-01`
      } else if (timeFilter === 'custom' && startDate) {
        dateFilter = startDate
      }

      // Build query for rounds
      let roundsQuery = supabase
        .from('rounds')
        .select('id, played_on')
        .order('played_on', { ascending: false })

      if (dateFilter) {
        roundsQuery = roundsQuery.gte('played_on', dateFilter)
      }

      if (timeFilter === 'custom' && endDate) {
        roundsQuery = roundsQuery.lte('played_on', endDate)
      }

      const { data: rounds, error: roundsError } = await roundsQuery

      if (roundsError) {
        setLoadError(`The season totals could not be loaded: ${roundsError.message}`)
        return
      }

      if (!rounds || rounds.length === 0) {
        setPlayerTotals([])
        return
      }

      // Get all points for these rounds
      const roundIds = rounds.map(r => r.id)
      const { data: ledgerData, error: ledgerError } = await supabase
        .from('points_ledger')
        .select('player_id, points, round_id, profiles(display_name)')
        .in('round_id', roundIds)

      if (ledgerError) {
        setLoadError(`The season totals could not be loaded: ${ledgerError.message}`)
        return
      }

      // Calculate totals per player
      const totalsMap = {}
      const roundsPlayedMap = {}

      for (const entry of ledgerData || []) {
        const playerName = entry.profiles?.display_name || entry.player_id
        if (!totalsMap[playerName]) {
          totalsMap[playerName] = 0
          roundsPlayedMap[playerName] = new Set()
        }
        totalsMap[playerName] += Number(entry.points)
        roundsPlayedMap[playerName].add(entry.round_id)
      }

      // Convert to array and sort by total (highest to lowest)
      const totalsArray = Object.entries(totalsMap).map(([name, total]) => ({
        name,
        total,
        roundsPlayed: roundsPlayedMap[name].size,
        avgPerRound: total / roundsPlayedMap[name].size
      }))

      totalsArray.sort((a, b) => b.total - a.total)

      setPlayerTotals(totalsArray)

    } catch (error) {
      setLoadError(`The season totals could not be loaded: ${error.message}`)
    } finally {
      setLoading(false)
    }
  }

  const getTimeFilterLabel = () => {
    if (timeFilter === 'all') return 'All Time'
    if (timeFilter === 'ytd') return 'Year to Date'
    if (timeFilter === 'mtd') return 'Month to Date'
    if (timeFilter === 'custom') return 'Custom Range'
    return ''
  }

  if (loading) {
    return <div className="p-4">Loading season totals…</div>
  }

  if (loadError) {
    return (
      <div className="bg-white p-4 rounded-2xl shadow space-y-3">
        <p className="text-sm text-red-700" role="alert">{loadError}</p>
        <button type="button" className="min-h-[44px] px-4 py-2 bg-emerald-800 text-white rounded-lg text-base" onClick={loadSummary}>
          Retry
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="bg-white p-4 rounded-2xl shadow">
        <h2 className="text-2xl font-bold mb-4">Season</h2>

        {/* Time Filter Buttons - touch-friendly */}
        <div className="flex flex-wrap gap-2 mb-4">
          <button
            onClick={() => setTimeFilter('all')}
            className={`min-h-[44px] px-4 py-2 rounded-lg text-base font-medium ${
              timeFilter === 'all'
                ? 'bg-emerald-800 text-white'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            All Time
          </button>
          <button
            onClick={() => setTimeFilter('ytd')}
            className={`min-h-[44px] px-4 py-2 rounded-lg text-base font-medium ${
              timeFilter === 'ytd'
                ? 'bg-emerald-800 text-white'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            Year to Date
          </button>
          <button
            onClick={() => setTimeFilter('mtd')}
            className={`min-h-[44px] px-4 py-2 rounded-lg text-base font-medium ${
              timeFilter === 'mtd'
                ? 'bg-emerald-800 text-white'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            Month to Date
          </button>
          <button
            onClick={() => setTimeFilter('custom')}
            className={`min-h-[44px] px-4 py-2 rounded-lg text-base font-medium ${
              timeFilter === 'custom'
                ? 'bg-emerald-800 text-white'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            Custom Range
          </button>
        </div>

        {/* Custom Date Range Inputs */}
        {timeFilter === 'custom' && (
          <div className="flex flex-wrap gap-2 mb-4">
            <div className="min-w-0 flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Start Date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full border rounded-lg px-3 py-2 min-h-[44px] text-base"
              />
            </div>
            <div className="min-w-0 flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                End Date
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full border rounded-lg px-3 py-2 min-h-[44px] text-base"
              />
            </div>
          </div>
        )}

        {/* Summary Stats */}
        <div className="mb-4 p-3 bg-gray-50 rounded">
          <h3 className="font-semibold mb-2">{getTimeFilterLabel()} Summary</h3>
          <p className="text-sm text-gray-600">
            {playerTotals.length} players • {playerTotals.reduce((sum, p) => sum + p.roundsPlayed, 0)} total rounds played
          </p>
        </div>

        {/* Leaderboard Table */}
        {playerTotals.length === 0 ? (
          <p className="text-gray-500 text-center py-8">No data for selected time period</p>
        ) : (
          <div className="overflow-x-auto -mx-2 sm:mx-0">
            <table className="min-w-full text-sm sm:text-base" role="grid">
              <thead className="bg-gray-100 border-b">
                <tr>
                  <th className="text-left py-3 px-2 sm:px-4 font-semibold text-gray-700">Rank</th>
                  <th className="text-left py-3 px-2 sm:px-4 font-semibold text-gray-700">Player</th>
                  <th className="text-right py-3 px-2 sm:px-4 font-semibold text-gray-700">Rounds</th>
                  <th className="text-right py-3 px-2 sm:px-4 font-semibold text-gray-700">Avg</th>
                  <th className="text-right py-3 px-2 sm:px-4 font-semibold text-gray-700">Total</th>
                </tr>
              </thead>
              <tbody>
                {playerTotals.map((player, index) => (
                  <tr key={player.name} className="border-b hover:bg-gray-50">
                    <td className="py-3 px-2 sm:px-4">
                      {index === 0 && '🥇'}
                      {index === 1 && '🥈'}
                      {index === 2 && '🥉'}
                      {index > 2 && `${index + 1}`}
                    </td>
                    <td className="py-3 px-2 sm:px-4 font-medium">{player.name}</td>
                    <td className="text-right py-3 px-2 sm:px-4 text-gray-600">{player.roundsPlayed}</td>
                    <td className={`text-right py-3 px-2 sm:px-4 ${
                      player.avgPerRound >= 0 ? 'text-green-600' : 'text-red-600'
                    }`}>
                      {formatMoney(player.avgPerRound)}
                    </td>
                    <td className={`text-right py-3 px-2 sm:px-4 font-bold sm:text-lg ${
                      player.total >= 0 ? 'text-green-600' : 'text-red-600'
                    }`}>
                      {formatMoney(player.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
