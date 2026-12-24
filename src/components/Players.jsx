import { useState, useEffect } from 'react'
import { supabase } from '../supabaseClient'

export default function Players({ currentUser }) {
  const [players, setPlayers] = useState([])
  const [selectedPlayer, setSelectedPlayer] = useState(null)
  const [editMode, setEditMode] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [formData, setFormData] = useState({
    display_name: '',
    email: '',
    ghin_number: '',
    handicap_index: '',
    phone: '',
    profile_picture_url: '',
    notes: ''
  })

  useEffect(() => {
    loadPlayers()
  }, [])

  const loadPlayers = async () => {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .rpc('list_players')

      if (error) {
        console.error('Error loading players:', error)
        return
      }

      setPlayers(data || [])
    } catch (error) {
      console.error('Error in loadPlayers:', error)
    } finally {
      setLoading(false)
    }
  }

  const selectPlayer = (player) => {
    setSelectedPlayer(player)
    setFormData({
      display_name: player.display_name || '',
      email: player.email || '',
      ghin_number: player.ghin_number || '',
      handicap_index: player.handicap_index || '',
      phone: player.phone || '',
      profile_picture_url: player.profile_picture_url || '',
      notes: player.notes || ''
    })
    setEditMode(false)
  }

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }))
  }

  const saveProfile = async () => {
    if (!selectedPlayer) return

    try {
      setSaving(true)

      const updates = {
        display_name: formData.display_name,
        email: formData.email,
        ghin_number: formData.ghin_number || null,
        handicap_index: formData.handicap_index ? parseFloat(formData.handicap_index) : null,
        phone: formData.phone || null,
        profile_picture_url: formData.profile_picture_url || null,
        notes: formData.notes || null
      }

      const { error } = await supabase
        .from('profiles')
        .update(updates)
        .eq('id', selectedPlayer.id)

      if (error) {
        console.error('Error updating profile:', error)
        alert(`Error updating profile: ${error.message}`)
        return
      }

      alert('Profile updated successfully!')
      setEditMode(false)
      await loadPlayers()

      // Update selected player with new data
      const updatedPlayer = { ...selectedPlayer, ...updates }
      setSelectedPlayer(updatedPlayer)

    } catch (error) {
      console.error('Error saving profile:', error)
      alert('Error saving profile')
    } finally {
      setSaving(false)
    }
  }

  const canEdit = (player) => {
    // Users can edit their own profile
    return currentUser && player && currentUser.id === player.id
  }

  if (loading) {
    return <div className="p-4">Loading players...</div>
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {/* Player List */}
      <div className="md:col-span-1">
        <div className="bg-white p-4 rounded-2xl shadow">
          <h3 className="font-bold mb-4">Players ({players.length})</h3>
          <ul className="space-y-2">
            {players.map(player => (
              <li key={player.id}>
                <button
                  onClick={() => selectPlayer(player)}
                  className={`w-full text-left p-3 min-h-[44px] rounded-lg border transition-colors text-base ${
                    selectedPlayer?.id === player.id
                      ? 'bg-blue-50 border-blue-500'
                      : 'hover:bg-gray-50 border-gray-200'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {player.profile_picture_url ? (
                      <img
                        src={player.profile_picture_url}
                        alt={player.display_name}
                        className="w-10 h-10 rounded-full object-cover"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-gray-300 flex items-center justify-center text-gray-600 font-semibold">
                        {player.display_name?.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <div className="font-medium">{player.display_name}</div>
                      {player.handicap_index && (
                        <div className="text-xs text-gray-500">
                          HCP: {Number(player.handicap_index).toFixed(1)}
                        </div>
                      )}
                    </div>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Player Detail */}
      <div className="md:col-span-2">
        {!selectedPlayer ? (
          <div className="bg-white p-4 rounded-2xl shadow">
            <p className="text-gray-500 text-center py-8">Select a player to view details</p>
          </div>
        ) : (
          <div className="bg-white p-4 rounded-2xl shadow">
            <div className="flex justify-between items-start mb-6">
              <div className="flex items-center gap-4">
                {selectedPlayer.profile_picture_url ? (
                  <img
                    src={selectedPlayer.profile_picture_url}
                    alt={selectedPlayer.display_name}
                    className="w-20 h-20 rounded-full object-cover"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-full bg-gray-300 flex items-center justify-center text-gray-600 font-bold text-2xl">
                    {selectedPlayer.display_name?.charAt(0).toUpperCase()}
                  </div>
                )}
                <div>
                  <h2 className="text-2xl font-bold">{selectedPlayer.display_name}</h2>
                  {selectedPlayer.handicap_index && (
                    <p className="text-gray-600">Handicap: {Number(selectedPlayer.handicap_index).toFixed(1)}</p>
                  )}
                </div>
              </div>

              {canEdit(selectedPlayer) && (
                <button
                  onClick={() => setEditMode(!editMode)}
                  className={`min-h-[44px] px-4 py-2 rounded-lg text-base ${
                    editMode
                      ? 'bg-gray-200 text-gray-700'
                      : 'bg-blue-500 text-white hover:bg-blue-600'
                  }`}
                >
                  {editMode ? 'Cancel' : 'Edit Profile'}
                </button>
              )}
            </div>

            {editMode ? (
              // Edit Mode
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Display Name *
                  </label>
                  <input
                    type="text"
                    value={formData.display_name}
                    onChange={(e) => handleInputChange('display_name', e.target.value)}
                    className="w-full border rounded-lg px-3 py-2 min-h-[44px] text-base"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => handleInputChange('email', e.target.value)}
                    className="w-full border rounded-lg px-3 py-2 min-h-[44px] text-base"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    GHIN Number
                  </label>
                  <input
                    type="text"
                    value={formData.ghin_number}
                    onChange={(e) => handleInputChange('ghin_number', e.target.value)}
                    className="w-full border rounded-lg px-3 py-2 min-h-[44px] text-base"
                    placeholder="e.g., 1234567"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Handicap Index
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={formData.handicap_index}
                    onChange={(e) => handleInputChange('handicap_index', e.target.value)}
                    className="w-full border rounded-lg px-3 py-2 min-h-[44px] text-base"
                    placeholder="e.g., 12.5"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => handleInputChange('phone', e.target.value)}
                    className="w-full border rounded-lg px-3 py-2 min-h-[44px] text-base"
                    placeholder="e.g., (555) 123-4567"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Profile Picture URL
                  </label>
                  <input
                    type="url"
                    value={formData.profile_picture_url}
                    onChange={(e) => handleInputChange('profile_picture_url', e.target.value)}
                    className="w-full border rounded-lg px-3 py-2 min-h-[44px] text-base"
                    placeholder="https://example.com/photo.jpg"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Enter a URL to an image (e.g., from Imgur, Google Photos, etc.)
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Notes
                  </label>
                  <textarea
                    value={formData.notes}
                    onChange={(e) => handleInputChange('notes', e.target.value)}
                    className="w-full border rounded-lg px-3 py-2 text-base min-h-[88px]"
                    rows="3"
                    placeholder="Any additional information..."
                  />
                </div>

                <div className="flex flex-wrap gap-2 pt-4">
                  <button
                    onClick={saveProfile}
                    disabled={saving || !formData.display_name}
                    className="min-h-[44px] px-6 py-2 bg-green-500 text-white rounded-lg text-base hover:bg-green-600 disabled:bg-gray-300 disabled:opacity-50"
                  >
                    {saving ? 'Saving...' : 'Save Changes'}
                  </button>
                  <button
                    onClick={() => {
                      setEditMode(false)
                      selectPlayer(selectedPlayer)
                    }}
                    className="min-h-[44px] px-6 py-2 bg-gray-200 text-gray-700 rounded-lg text-base hover:bg-gray-300"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              // View Mode
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-500 mb-1">
                      Email
                    </label>
                    <p className="text-gray-900">
                      {selectedPlayer.email || <span className="text-gray-400">Not provided</span>}
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-500 mb-1">
                      Phone
                    </label>
                    <p className="text-gray-900">
                      {selectedPlayer.phone || <span className="text-gray-400">Not provided</span>}
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-500 mb-1">
                      GHIN Number
                    </label>
                    <p className="text-gray-900">
                      {selectedPlayer.ghin_number || <span className="text-gray-400">Not provided</span>}
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-500 mb-1">
                      Handicap Index
                    </label>
                    <p className="text-gray-900">
                      {selectedPlayer.handicap_index
                        ? Number(selectedPlayer.handicap_index).toFixed(1)
                        : <span className="text-gray-400">Not provided</span>
                      }
                    </p>
                  </div>
                </div>

                {selectedPlayer.notes && (
                  <div>
                    <label className="block text-sm font-medium text-gray-500 mb-1">
                      Notes
                    </label>
                    <p className="text-gray-900 whitespace-pre-wrap">{selectedPlayer.notes}</p>
                  </div>
                )}

                {!selectedPlayer.contact_visible && (
                  <div className="p-3 bg-gray-50 rounded text-sm text-gray-600">
                    Contact details appear once you've been in a round together.
                  </div>
                )}

                {!canEdit(selectedPlayer) && (
                  <div className="mt-6 p-3 bg-gray-50 rounded text-sm text-gray-600">
                    You can only edit your own profile. Sign in as this user to make changes.
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
