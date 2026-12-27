import { useState, useEffect } from 'react'
import { supabase } from '../supabaseClient'
import { isStalePhotoUrl, uploadProfilePhoto } from '../profilePhotos'
import PlayerAvatar from './PlayerAvatar'
import MyClubs from './MyClubs'
import PlayerStats from './PlayerStats'

export default function Players({ currentUser, shotQueue }) {
  const [players, setPlayers] = useState([])
  const [selectedPlayer, setSelectedPlayer] = useState(null)
  const [editMode, setEditMode] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState(null)
  const [photoError, setPhotoError] = useState(null)
  const [loadError, setLoadError] = useState(null)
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
      setLoadError(null)
      const { data, error } = await supabase
        .rpc('list_players')

      if (error) {
        setLoadError(`Players could not be loaded: ${error.message}`)
        return
      }

      setPlayers(data || [])
    } catch (error) {
      setLoadError(`Players could not be loaded: ${error.message}`)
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
    setMessage(null)
    setPhotoError(null)
  }

  const choosePhoto = async (file) => {
    setPhotoError(null)
    try {
      const photo = await uploadProfilePhoto(supabase, selectedPlayer.id, file)
      handleInputChange('profile_picture_url', photo)
    } catch (error) {
      setPhotoError(error.message)
    }
  }

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }))
  }

  const saveProfile = async () => {
    if (!selectedPlayer) return

    try {
      setSaving(true)
      setMessage(null)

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
        setMessage({ error: true, text: `Your profile was not saved: ${error.message}` })
        return
      }

      setMessage({ error: false, text: 'Profile saved.' })
      setEditMode(false)
      await loadPlayers()

      // Update selected player with new data
      const updatedPlayer = { ...selectedPlayer, ...updates }
      setSelectedPlayer(updatedPlayer)

    } catch (error) {
      console.error('Error saving profile:', error)
      setMessage({ error: true, text: 'Your profile was not saved.' })
    } finally {
      setSaving(false)
    }
  }

  const canEdit = (player) => {
    // Users can edit their own profile
    return currentUser && player && currentUser.id === player.id
  }

  if (loading) {
    return <p className="p-4 text-sm text-gray-600">Loading players…</p>
  }

  if (loadError) {
    return (
      <div className="bg-white p-4 rounded-2xl shadow space-y-3">
        <p className="text-sm text-red-700" role="alert">{loadError}</p>
        <button type="button" className="min-h-[44px] px-4 py-2 bg-emerald-800 text-white rounded-lg text-base" onClick={loadPlayers}>
          Retry
        </button>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {/* Player List: on a phone it gives way to the player that was tapped */}
      <div className={`md:col-span-1 ${selectedPlayer ? 'hidden md:block' : ''}`}>
        <div className="bg-white p-4 rounded-2xl shadow">
          <h3 className="font-bold mb-4">Players ({players.length})</h3>
          <ul className="space-y-2">
            {players.map(player => (
              <li key={player.id}>
                <button
                  onClick={() => selectPlayer(player)}
                  className={`w-full text-left p-3 min-h-[44px] rounded-lg border transition-colors text-base ${
                    selectedPlayer?.id === player.id
                      ? 'bg-emerald-50 border-emerald-600'
                      : 'hover:bg-gray-50 border-gray-200'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <PlayerAvatar name={player.display_name} photoUrl={player.profile_picture_url} size="md" />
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
          <div className="hidden md:block bg-white p-4 rounded-2xl shadow">
            <p className="text-gray-500 text-center py-8">Select a player to view details</p>
          </div>
        ) : (
          <div className="bg-white p-4 rounded-2xl shadow">
            <button
              type="button"
              onClick={() => { setSelectedPlayer(null); setMessage(null) }}
              className="md:hidden min-h-[44px] pr-2 text-base text-blue-700"
            >
              ‹ Players
            </button>
            {message && (
              <p className={`mb-3 text-sm ${message.error ? 'text-red-700' : 'text-emerald-800'}`} role={message.error ? 'alert' : 'status'}>
                {message.text}
              </p>
            )}
            <div className="flex justify-between items-start gap-2 mb-6">
              <div className="flex items-center gap-3 min-w-0">
                <PlayerAvatar
                  name={selectedPlayer.display_name}
                  photoUrl={editMode ? formData.profile_picture_url : selectedPlayer.profile_picture_url}
                  size="lg"
                />
                <div>
                  <h2 className="text-xl font-bold leading-tight">{selectedPlayer.display_name}</h2>
                  {selectedPlayer.handicap_index && (
                    <p className="text-gray-600">Handicap: {Number(selectedPlayer.handicap_index).toFixed(1)}</p>
                  )}
                </div>
              </div>

              {canEdit(selectedPlayer) && (
                <button
                  onClick={() => setEditMode(!editMode)}
                  className="min-h-[44px] shrink-0 whitespace-nowrap px-2 text-base text-blue-700"
                >
                  {editMode ? 'Cancel' : 'Edit profile'}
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
                    Profile photo
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="min-h-[44px] inline-flex items-center px-4 py-2 border rounded-lg text-base cursor-pointer">
                      Choose photo
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(event) => {
                          const file = event.target.files?.[0]
                          event.target.value = ''
                          if (file) choosePhoto(file)
                        }}
                      />
                    </label>
                    {formData.profile_picture_url && (
                      <button
                        type="button"
                        className="min-h-[44px] px-4 py-2 text-base text-red-700"
                        onClick={() => handleInputChange('profile_picture_url', '')}
                      >
                        Remove photo
                      </button>
                    )}
                  </div>
                  {photoError && <p className="mt-1 text-sm text-red-700" role="alert">{photoError}</p>}
                  <p className="text-xs text-gray-500 mt-1">
                    The photo is cropped to a square and saved with your profile.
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
                    className="min-h-[44px] px-6 py-2 bg-emerald-800 text-white rounded-lg text-base disabled:opacity-50"
                  >
                    {saving ? 'Saving…' : 'Save profile'}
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

                {isStalePhotoUrl(selectedPlayer.profile_picture_url) && (
                  <div className="mt-4 space-y-2">
                    <p className="text-sm text-gray-600">This profile still has an old web photo address saved.</p>
                    <button
                      type="button"
                      className="min-h-[44px] px-4 py-2 border rounded-lg text-base text-red-700"
                      onClick={async () => {
                        setMessage(null)
                        const { error } = await supabase.rpc('clear_stale_profile_photo', { p_player: selectedPlayer.id })
                        if (error) {
                          setMessage({ error: true, text: `The old photo address was not cleared: ${error.message}` })
                          return
                        }
                        setMessage({ error: false, text: 'Old photo address cleared.' })
                        await loadPlayers()
                        setSelectedPlayer({ ...selectedPlayer, profile_picture_url: null })
                      }}
                    >
                      Clear old photo address
                    </button>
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
        {selectedPlayer && !editMode && (
          <div className="mt-4">
            <PlayerStats
              key={selectedPlayer.id}
              playerId={selectedPlayer.id}
              name={selectedPlayer.display_name}
              isMe={currentUser?.id === selectedPlayer.id}
            />
            {shotQueue && currentUser?.id === selectedPlayer.id && <MyClubs playerId={currentUser.id} queue={shotQueue} />}
          </div>
        )}
      </div>
    </div>
  )
}
