import { useState, useEffect } from 'react'
import { supabase } from '../supabaseClient'
import { isHeritageCourse, teeOptionsForCourse } from '../heritage'

// Helper function to get friendly category names
const getCategoryLabel = (category) => {
  const labels = {
    'front': 'Front 9',
    'back': 'Back 9',
    'overall': 'Overall',
    'net_overall': 'Net Score',
    'teams': 'Teams',
    'greenie_1': 'Greenie 1',
    'greenie_2': 'Greenie 2',
    'greenie_3': 'Greenie 3',
    'greenie_4': 'Greenie 4'
  }
  return labels[category] || category
}

export default function RoundAdmin({ round, onRoundUpdated }) {
  const [availableGolfers, setAvailableGolfers] = useState([])
  const [assignedGolfers, setAssignedGolfers] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [details, setDetails] = useState({
    course: round.course || '',
    tee_set: round.tee_set || '',
    played_on: round.played_on
  })
  const detailsChanged = details.course !== (round.course || '')
    || details.tee_set !== (round.tee_set || '')
    || details.played_on !== round.played_on

  useEffect(() => {
    loadGolfers()
    loadCategories()
  }, [round.id])

  const loadGolfers = async () => {
    try {
      setLoading(true)

      // Get all available golfers
      const { data: allGolfers, error: golfersError } = await supabase
        .from('profiles')
        .select('id, display_name')
        .order('display_name')

      if (golfersError) {
        console.error('Error loading golfers:', golfersError)
        return
      }

      setAvailableGolfers(allGolfers || [])

      // Get currently assigned golfers for this round
      const { data: currentAssignments, error: assignmentsError } = await supabase
        .from('round_players')
        .select('player_id, profiles(display_name)')
        .eq('round_id', round.id)

      if (assignmentsError) {
        console.error('Error loading assignments:', assignmentsError)
        return
      }

      setAssignedGolfers(currentAssignments || [])

    } catch (error) {
      console.error('Error in loadGolfers:', error)
    } finally {
      setLoading(false)
    }
  }

  const loadCategories = async () => {
    try {
      const { data, error } = await supabase
        .from('round_categories')
        .select('*')
        .eq('round_id', round.id)
        .order('category')

      if (error) {
        console.error('Error loading categories:', error)
        return
      }

      setCategories(data || [])
    } catch (error) {
      console.error('Error in loadCategories:', error)
    }
  }

  const toggleCategory = async (category, currentActive) => {
    try {
      const { error } = await supabase
        .from('round_categories')
        .update({ active: !currentActive })
        .eq('round_id', round.id)
        .eq('category', category)

      if (error) {
        console.error('Error toggling category:', error)
        alert('Error updating category')
        return
      }

      await loadCategories()
    } catch (error) {
      console.error('Error toggling category:', error)
      alert('Error updating category')
    }
  }

  const addGolferToRound = async (golferId) => {
    try {
      const { error } = await supabase
        .from('round_players')
        .insert({
          round_id: round.id,
          player_id: golferId
        })
      
      if (error) {
        console.error('Error adding golfer:', error)
        alert('Error adding golfer to round')
        return
      }
      
      // Reload assignments
      await loadGolfers()
      
    } catch (error) {
      console.error('Error adding golfer:', error)
      alert('Error adding golfer to round')
    }
  }

  const removeGolferFromRound = async (golferId) => {
    try {
      const { error } = await supabase
        .from('round_players')
        .delete()
        .eq('round_id', round.id)
        .eq('player_id', golferId)
      
      if (error) {
        console.error('Error removing golfer:', error)
        alert('Error removing golfer from round')
        return
      }
      
      // Reload assignments
      await loadGolfers()
      
    } catch (error) {
      console.error('Error removing golfer:', error)
      alert('Error removing golfer from round')
    }
  }

  const updateRoundDetails = async (updates) => {
    try {
      setSaving(true)
      
      const { error } = await supabase
        .from('rounds')
        .update(updates)
        .eq('id', round.id)
      
      if (error) {
        console.error('Error updating round:', error)
        alert('Error updating round details')
        return
      }
      
      if (onRoundUpdated) {
        onRoundUpdated(updates)
      }
      
    } catch (error) {
      console.error('Error updating round:', error)
      alert('Error updating round details')
    } finally {
      setSaving(false)
    }
  }

  const getAvailableGolfersForAssignment = () => {
    const assignedIds = assignedGolfers.map(a => a.player_id)
    return availableGolfers.filter(g => !assignedIds.includes(g.id))
  }

  if (loading) {
    return <div className="p-4">Loading round administration...</div>
  }

  return (
    <div className="space-y-6">
      <div className="bg-blue-50 p-4 rounded-lg">
        <h3 className="text-lg font-semibold mb-2">Round Administration</h3>
        <p className="text-sm text-gray-600">
          Manage golfers for this round. Only assigned golfers can be selected as winners.
        </p>
      </div>

      {/* Round Details */}
      <div className="bg-white p-4 rounded-lg border">
        <h4 className="font-semibold mb-3">Round Details</h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Course
            </label>
            <input
              type="text"
              className="w-full border rounded-lg px-3 py-2 min-h-[44px] text-base"
              value={details.course}
              onChange={(e) => setDetails({ ...details, course: e.target.value })}
              placeholder="Course name"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Tee Set
            </label>
            {isHeritageCourse(details.course) ? (
              <select
                className="w-full border rounded-lg px-3 py-2 min-h-[44px] text-base"
                value={details.tee_set}
                onChange={(e) => setDetails({ ...details, tee_set: e.target.value })}
              >
                <option value="">Select tee...</option>
                {teeOptionsForCourse(details.course).map((tee) => (
                  <option key={tee} value={tee}>{tee}</option>
                ))}
                {details.tee_set && !teeOptionsForCourse(details.course).includes(details.tee_set) && (
                  <option value={details.tee_set}>{details.tee_set}</option>
                )}
              </select>
            ) : (
              <input
                type="text"
                className="w-full border rounded-lg px-3 py-2 min-h-[44px] text-base"
                value={details.tee_set}
                onChange={(e) => setDetails({ ...details, tee_set: e.target.value })}
                placeholder="Tee set"
              />
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Date
            </label>
            <input
              type="date"
              className="w-full border rounded-lg px-3 py-2 min-h-[44px] text-base"
              value={details.played_on}
              onChange={(e) => setDetails({ ...details, played_on: e.target.value })}
            />
          </div>
        </div>
        <button
          onClick={() => updateRoundDetails(details)}
          disabled={saving || !detailsChanged || !details.played_on}
          className="mt-4 min-h-[44px] px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 text-base disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Save Details'}
        </button>
      </div>

      {/* Assigned Golfers */}
      <div className="bg-white p-4 rounded-lg border">
        <h4 className="font-semibold mb-3">Assigned Golfers ({assignedGolfers.length})</h4>
        
        {assignedGolfers.length === 0 ? (
          <p className="text-gray-500 text-sm">No golfers assigned to this round yet.</p>
        ) : (
          <div className="space-y-2">
            {assignedGolfers.map((assignment) => (
              <div key={assignment.player_id} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                <span className="font-medium">
                  {assignment.profiles?.display_name || assignment.player_id}
                </span>
                <button
                  onClick={() => removeGolferFromRound(assignment.player_id)}
                  className="min-h-[44px] min-w-[44px] text-red-600 hover:text-red-800 text-base px-3 py-2 rounded-lg"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Available Golfers */}
      <div className="bg-white p-4 rounded-lg border">
        <h4 className="font-semibold mb-3">Available Golfers</h4>
        
        {getAvailableGolfersForAssignment().length === 0 ? (
          <p className="text-gray-500 text-sm">All golfers are already assigned to this round.</p>
        ) : (
          <div className="space-y-2">
            {getAvailableGolfersForAssignment().map((golfer) => (
              <div key={golfer.id} className="flex items-center justify-between p-2 bg-green-50 rounded">
                <span className="font-medium">{golfer.display_name}</span>
                <button
                  onClick={() => addGolferToRound(golfer.id)}
                  className="min-h-[44px] text-green-600 hover:text-green-800 text-base px-4 py-2 rounded-lg border border-green-300"
                >
                  Add to Round
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Active Bets */}
      <div className="bg-white p-4 rounded-lg border">
        <h4 className="font-semibold mb-3">Active Bets ({categories.filter(c => c.active).length} active)</h4>
        <p className="text-sm text-gray-600 mb-3">
          Toggle which bets are active for this round. Losers pay $5 per bet.
        </p>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
          {categories.map((cat) => (
            <button
              key={cat.category}
              onClick={() => toggleCategory(cat.category, cat.active)}
              className={`min-h-[44px] p-3 rounded-lg border text-base font-medium transition-colors ${
                cat.active
                  ? 'bg-green-100 border-green-500 text-green-800'
                  : 'bg-gray-100 border-gray-300 text-gray-500'
              }`}
            >
              {getCategoryLabel(cat.category)}
              <span className="block text-xs mt-1">
                {cat.active ? '✓ Active' : '○ Inactive'}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-white p-4 rounded-lg border">
        <h4 className="font-semibold mb-3">Quick Actions</h4>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => {
              getAvailableGolfersForAssignment().forEach(g => addGolferToRound(g.id))
            }}
            className="min-h-[44px] px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 text-base disabled:opacity-50"
            disabled={getAvailableGolfersForAssignment().length === 0}
          >
            Add All Golfers
          </button>
          <button
            onClick={() => {
              assignedGolfers.forEach(a => removeGolferFromRound(a.player_id))
            }}
            className="min-h-[44px] px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 text-base disabled:opacity-50"
            disabled={assignedGolfers.length === 0}
          >
            Remove All Golfers
          </button>
        </div>
      </div>
    </div>
  )
}
