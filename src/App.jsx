import { useEffect, useMemo, useState } from 'react'
import { supabase, openedFromResetLink, authLinkError } from './supabaseClient'
import RoundAdmin from './components/RoundAdmin'
import Summary from './components/Summary'
import Players from './components/Players'
import HeritageScorecard from './components/HeritageScorecard'
import { isHeritageCourse, teeOptionsForCourse } from './heritage'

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

// Today's date where the user is (toISOString() would give the UTC date)
const todayLocal = () => {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  return online
}

function useSession() {
  const [session, setSession] = useState(null)
  const [resettingPassword, setResettingPassword] = useState(openedFromResetLink)
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s)
      if (event === 'PASSWORD_RECOVERY') setResettingPassword(true)
    })
    return () => subscription.unsubscribe()
  }, [])
  return { session, resettingPassword, finishReset: () => setResettingPassword(false) }
}

function SetPasswordView({ onDone }) {
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState(null)

  const save = async (e) => {
    e.preventDefault()
    if (password !== confirmPassword) return setMessage('Passwords do not match.')
    if (password.length < 6) return setMessage('Password must be at least 6 characters.')
    setMessage(null)
    setLoading(true)
    const { error } = await supabase.auth.updateUser({ password })
    setLoading(false)
    if (error) return setMessage(error.message)
    alert('Password updated.')
    onDone()
  }

  return (
    <div className="min-h-screen grid place-items-center p-4 sm:p-6">
      <div className="max-w-md w-full bg-white rounded-2xl shadow p-6 space-y-4">
        <h1 className="text-2xl font-bold">Set a new password</h1>
        {message && <p className="text-sm text-gray-700" role="alert">{message}</p>}
        <form onSubmit={save} className="space-y-3">
          <input
            className="w-full border rounded-lg px-3 py-2 min-h-[44px] text-base"
            type="password"
            placeholder="New password"
            aria-label="New password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
            autoComplete="new-password"
          />
          <input
            className="w-full border rounded-lg px-3 py-2 min-h-[44px] text-base"
            type="password"
            placeholder="Confirm new password"
            aria-label="Confirm new password"
            value={confirmPassword}
            onChange={e => setConfirmPassword(e.target.value)}
            required
            autoComplete="new-password"
          />
          <button type="submit" disabled={loading} className="w-full bg-black text-white rounded-lg px-3 py-2 min-h-[44px] text-base disabled:opacity-50">
            {loading ? 'Saving…' : 'Save password'}
          </button>
        </form>
      </div>
    </div>
  )
}

function AuthView() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [isSignUp, setIsSignUp] = useState(false)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState(authLinkError)
  const [forgotPassword, setForgotPassword] = useState(false)
  const [forgotSent, setForgotSent] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setMessage(null)
    setLoading(true)
    try {
      if (forgotPassword) {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin })
        if (error) throw error
        setForgotSent(true)
        setMessage('Check your email for the password reset link.')
      } else if (isSignUp) {
        if (password !== confirmPassword) {
          setMessage('Passwords do not match.')
          setLoading(false)
          return
        }
        if (password.length < 6) {
          setMessage('Password must be at least 6 characters.')
          setLoading(false)
          return
        }
        const { data, error } = await supabase.auth.signUp({ email, password })
        if (error) throw error
        if (data?.user?.identities?.length === 0) {
          setMessage('An account with this email already exists. Sign in instead.')
        } else {
          setMessage('Check your email to confirm your account, then sign in.')
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
      }
    } catch (err) {
      setMessage(err.message || 'Something went wrong.')
    } finally {
      setLoading(false)
    }
  }

  if (forgotPassword) {
    return (
      <div className="min-h-screen grid place-items-center p-4 sm:p-6">
        <div className="max-w-md w-full bg-white rounded-2xl shadow p-6 space-y-4">
          <h1 className="text-2xl font-bold">Reset password</h1>
          {forgotSent ? (
            <>
              <p className="text-gray-700">{message}</p>
              <button
                type="button"
                onClick={() => { setForgotPassword(false); setForgotSent(false); setMessage(null) }}
                className="w-full min-h-[44px] border rounded-lg px-3 py-2 text-base"
              >
                Back to sign in
              </button>
            </>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3">
              {message && <p className="text-sm text-gray-700" role="alert">{message}</p>}
              <input
                className="w-full border rounded-lg px-3 py-2 min-h-[44px] text-base"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
              <button type="submit" disabled={loading} className="w-full bg-black text-white rounded-lg px-3 py-2 min-h-[44px] text-base disabled:opacity-50">
                {loading ? 'Sending…' : 'Send reset link'}
              </button>
              <button
                type="button"
                onClick={() => setForgotPassword(false)}
                className="w-full min-h-[44px] border rounded-lg px-3 py-2 text-base"
              >
                Back to sign in
              </button>
            </form>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen grid place-items-center p-4 sm:p-6">
      <div className="max-w-md w-full bg-white rounded-2xl shadow p-6 space-y-4">
        <h1 className="text-2xl font-bold">Golf Group Tracker</h1>
        {message && <p className="text-sm text-gray-700">{message}</p>}
        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            className="w-full border rounded-lg px-3 py-2 min-h-[44px] text-base"
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
            autoComplete="email"
          />
          {!forgotPassword && (
            <>
              <input
                className="w-full border rounded-lg px-3 py-2 min-h-[44px] text-base"
                type="password"
                placeholder="Password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required={!isSignUp}
                autoComplete={isSignUp ? 'new-password' : 'current-password'}
              />
              {isSignUp && (
                <input
                  className="w-full border rounded-lg px-3 py-2 min-h-[44px] text-base"
                  type="password"
                  placeholder="Confirm password"
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  required={isSignUp}
                  autoComplete="new-password"
                />
              )}
            </>
          )}
          <button type="submit" disabled={loading} className="w-full bg-black text-white rounded-lg px-3 py-2 min-h-[44px] text-base disabled:opacity-50">
            {loading ? 'Please wait…' : isSignUp ? 'Sign up' : 'Sign in'}
          </button>
        </form>
        <div className="flex flex-col gap-2 text-center text-sm">
          <button type="button" onClick={() => setIsSignUp(!isSignUp)} className="text-blue-600 hover:text-blue-800 min-h-[44px] flex items-center justify-center">
            {isSignUp ? 'Already have an account? Sign in' : "Don't have an account? Sign up"}
          </button>
          {!isSignUp && (
            <button type="button" onClick={() => { setForgotPassword(true); setMessage(null) }} className="text-gray-600 hover:text-gray-800 min-h-[44px] flex items-center justify-center">
              Forgot password?
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function NewRound({ me, onCreated }){
  const [played_on, setPlayedOn] = useState(todayLocal)
  const [course, setCourse] = useState('')
  const [tee_set, setTee] = useState('Blue')
  const [courses, setCourses] = useState([])
  const [showNewCourse, setShowNewCourse] = useState(false)
  const [newCourseName, setNewCourseName] = useState('')

  const teeOptions = teeOptionsForCourse(course)

  useEffect(() => {
    loadCourses()
  }, [])

  const loadCourses = async () => {
    const { data, error } = await supabase
      .from('courses')
      .select('*')
      .order('name')
    if (!error && data) {
      setCourses(data)
      if (data.length > 0 && !course) {
        setCourse(data[0].name)
      }
    }
  }

  const addNewCourse = async () => {
    if (!newCourseName.trim()) {
      alert('Please enter a course name')
      return
    }

    const { data, error } = await supabase
      .from('courses')
      .insert({ name: newCourseName.trim() })
      .select()
      .single()

    if (error) {
      alert(`Error adding course: ${error.message}`)
      return
    }

    await loadCourses()
    setCourse(data.name)
    setNewCourseName('')
    setShowNewCourse(false)
  }

  const create = async () => {
    if (!course || !tee_set) {
      alert('Please select a course and tee set')
      return
    }

    const { data, error } = await supabase.from('rounds').insert({ played_on, course, tee_set, created_by: me.id }).select('*').single()

    if (error) {
      alert(`Error creating round: ${error.message}`)
      return
    }

    // Automatically add the creator to the round
    const { error: playerError } = await supabase.from('round_players').insert({
      round_id: data.id,
      player_id: me.id
    })

    if (playerError) {
      // Don't fail the round creation, just log the error
    }

    onCreated(data)
  }

  return (
    <div className="space-y-2">
      <input
        className="w-full border rounded-lg px-3 py-2 min-h-[44px] text-base"
        type="date"
        value={played_on}
        onChange={e=>setPlayedOn(e.target.value)}
      />

      {/* Course Selection */}
      <div>
        <select
          className="w-full border rounded-lg px-3 py-2 min-h-[44px] text-base"
          value={course}
          onChange={e => {
            if (e.target.value === '__new__') {
              setShowNewCourse(true)
            } else {
              const nextCourse = e.target.value
              setCourse(nextCourse)
              const nextTees = teeOptionsForCourse(nextCourse)
              if (!nextTees.includes(tee_set)) setTee(nextTees.includes('Blue') ? 'Blue' : nextTees[0])
            }
          }}
        >
          <option value="">Select course...</option>
          {courses.map(c => (
            <option key={c.id} value={c.name}>{c.name}</option>
          ))}
          <option value="__new__">+ Add New Course</option>
        </select>

        {showNewCourse && (
          <div className="mt-2 p-2 border rounded-lg bg-gray-50">
            <input
              className="w-full border rounded-lg px-3 py-2 min-h-[44px] text-base mb-2"
              placeholder="New course name"
              value={newCourseName}
              onChange={e => setNewCourseName(e.target.value)}
              onKeyPress={e => e.key === 'Enter' && addNewCourse()}
            />
            <div className="flex gap-2">
              <button
                onClick={addNewCourse}
                className="flex-1 min-h-[44px] bg-green-500 text-white rounded-lg px-3 py-2 text-base"
              >
                Add
              </button>
              <button
                onClick={() => {
                  setShowNewCourse(false)
                  setNewCourseName('')
                }}
                className="flex-1 min-h-[44px] bg-gray-300 text-gray-700 rounded-lg px-3 py-2 text-base"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Tee Set Selection */}
      <select
        className="w-full border rounded-lg px-3 py-2 min-h-[44px] text-base"
        value={tee_set}
        onChange={e=>setTee(e.target.value)}
      >
        {teeOptions.map(tee => (
          <option key={tee} value={tee}>{tee}</option>
        ))}
      </select>

      <button
        onClick={create}
        className="w-full min-h-[44px] bg-black text-white rounded-lg px-3 py-2 text-base hover:bg-gray-800 disabled:opacity-50"
        disabled={!course || !tee_set}
      >
        Create Round
      </button>
    </div>
  )
}

// AddSelf component removed - replaced with RoundAdmin functionality

function ParticipantList({ round }){
  const [players, setPlayers] = useState([])
  useEffect(() => {
    const load = async () => {
      const { data, error } = await supabase
        .from('round_players')
        .select('player_id, profiles(display_name)')
        .eq('round_id', round.id)
      if (!error) setPlayers(data || [])
    }
    load()
  }, [round.id])
  return (
    <div className="space-y-1">
      <h4 className="font-semibold">Players</h4>
      <ul className="list-disc ml-5">
        {players.map((p,i)=> <li key={i}>{p.profiles?.display_name || p.player_id}</li>)}
      </ul>
    </div>
  )
}

function ResultsEditor({ round, canManage, onRoundClosed }){
  const [category, setCategory] = useState('front')
  const [winnerId, setWinnerId] = useState('')
  const [players, setPlayers] = useState([])
  const [rows, setRows] = useState([])

  useEffect(()=>{
    (async()=>{
      // Only get players that are assigned to this round
      const { data } = await supabase
        .from('round_players')
        .select('player_id, profiles(display_name)')
        .eq('round_id', round.id)
        .order('profiles(display_name)')
      setPlayers(data||[])
      const { data: res } = await supabase
        .from('round_results')
        .select('*, profiles(display_name)')
        .eq('round_id', round.id)
      setRows(res||[])
    })()
  },[round.id])

  const addWinner = async () => {
    if (!winnerId) return
    const { error } = await supabase.from('round_results').insert({ round_id: round.id, category, player_id: winnerId })
    if (error) return alert(error.message)
    const { data: res } = await supabase
      .from('round_results')
      .select('*, profiles(display_name)')
      .eq('round_id', round.id)
    setRows(res||[])
    setWinnerId('')
  }

  const closeRound = async () => {
    const { data, error } = await supabase.rpc('close_round', { p_round: round.id })
    if (error) {
      alert(`Error closing round: ${error.message}`)
      return
    }
    alert('Round closed. Payouts calculated.')
    if (onRoundClosed) onRoundClosed()
  }

  return (
    <div className="space-y-2">
      {canManage && <div className="flex flex-wrap gap-2 items-center">
        <select className="border rounded-lg px-3 py-2 min-h-[44px] text-base flex-1 min-w-0" value={category} onChange={e=>setCategory(e.target.value)}>
          {['front','back','overall','net_overall','teams','greenie_1','greenie_2','greenie_3','greenie_4'].map(c=> (
            <option key={c} value={c}>{getCategoryLabel(c)}</option>
          ))}
        </select>
        <select className="border rounded-lg px-3 py-2 min-h-[44px] text-base flex-1 min-w-0" value={winnerId} onChange={e=>setWinnerId(e.target.value)}>
          <option value="">Select winner…</option>
          {players.map(p=> <option key={p.player_id} value={p.player_id}>{p.profiles?.display_name}</option>)}
        </select>
        <button onClick={addWinner} className="min-h-[44px] px-4 py-2 bg-black text-white rounded-lg text-base">Add Winner</button>
        <button onClick={closeRound} className="min-h-[44px] px-4 py-2 border rounded-lg text-base">Close & Payout</button>
      </div>}
      <div>
        <h4 className="font-semibold">Results</h4>
        <ul className="list-disc ml-5">
          {rows.map((r,i)=> <li key={i}>{getCategoryLabel(r.category)}: {r.profiles?.display_name || r.player_id}</li>)}
        </ul>
      </div>
    </div>
  )
}

function Ledger({ round, refreshKey }){
  const [rows,setRows] = useState([])
  const [showDetails, setShowDetails] = useState(false)
  useEffect(()=>{
    (async()=>{
      const { data, error } = await supabase
        .from('points_ledger')
        .select('player_id, points, reason, created_at, profiles(display_name)')
        .eq('round_id', round.id)
        .order('created_at', { ascending: true })
      if (!error) setRows(data || [])
    })()
  },[round.id, refreshKey])
  const totals = useMemo(()=>{
    const m = {}
    for (const r of rows) {
      const playerName = r.profiles?.display_name || r.player_id
      m[playerName] = (m[playerName]||0) + Number(r.points)
    }
    return m
  },[rows])
  return (
    <div className="space-y-2">
      <div className="flex justify-between items-center">
        <h4 className="font-semibold">Totals</h4>
        <button
          onClick={() => setShowDetails(!showDetails)}
          className="min-h-[44px] min-w-[44px] px-2 text-sm text-blue-600 hover:text-blue-800"
        >
          {showDetails ? 'Hide Details' : 'Show Details'}
        </button>
      </div>
      <ul className="list-disc ml-5 font-medium">
        {Object.entries(totals).map(([playerName,pt])=> (
          <li key={playerName} className={pt >= 0 ? 'text-green-700' : 'text-red-700'}>
            {playerName}: ${pt.toFixed(2)}
          </li>
        ))}
      </ul>

      {showDetails && (
        <div className="mt-4 border-t pt-4 overflow-x-auto">
          <h4 className="font-semibold mb-2">Transaction Details</h4>
          <table className="min-w-full text-sm" role="grid">
            <thead>
              <tr className="border-b">
                <th className="text-left py-1">Player</th>
                <th className="text-left py-1">Bet</th>
                <th className="text-right py-1">Points</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r,i)=> (
                <tr key={i} className="border-b">
                  <td className="py-1">{r.profiles?.display_name || r.player_id}</td>
                  <td className="py-1">{r.reason.replace('won:', '✓ ').replace('lost:', '✗ ')}</td>
                  <td className={`text-right py-1 ${Number(r.points) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    ${Number(r.points).toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function Rounds({ online }) {
  const [rounds, setRounds] = useState([])
  const [selected, setSelected] = useState(null)
  const [me, setMe] = useState(null)
  const [showAdmin, setShowAdmin] = useState(false)
  const [ledgerRefresh, setLedgerRefresh] = useState(0)
  const [currentView, setCurrentView] = useState('rounds') // 'rounds', 'summary', or 'players'

  // Runs again when the connection comes back, in case the first load failed offline
  useEffect(()=>{
    if (me) return;
    (async()=>{
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      // Try to get existing profile
      let { data: prof, error: profError } = await supabase.from('profiles').select('id, display_name').eq('id', user.id).maybeSingle()
      if (profError) return

      // If no profile exists, create one
      if (!prof) {
        const profileData = {
          id: user.id,
          display_name: user.email.split('@')[0],
          email: user.email
        }

        const { data: newProf, error } = await supabase.from('profiles').insert(profileData).select('id, display_name').single()
        if (error) return
        prof = newProf
      }

      setMe(prof)

      const { data } = await supabase.from('rounds').select('*').order('played_on', { ascending: false })
      setRounds(data||[])
    })()
  },[online])

  // The database only lets a round's creator change it
  const canManage = Boolean(me && selected && selected.created_by === me.id)

  return (
    <div className="space-y-4">
      {/* Navigation Tabs - wrap on small screens, touch-friendly */}
      <div className="flex flex-wrap gap-2 sm:gap-2">
        <button
          onClick={() => setCurrentView('rounds')}
          className={`min-h-[44px] px-4 sm:px-6 py-2 rounded-lg font-medium text-base ${
            currentView === 'rounds'
              ? 'bg-blue-500 text-white'
              : 'bg-white text-gray-700 hover:bg-gray-100'
          }`}
        >
          Rounds
        </button>
        <button
          onClick={() => setCurrentView('summary')}
          className={`min-h-[44px] px-4 sm:px-6 py-2 rounded-lg font-medium text-base ${
            currentView === 'summary'
              ? 'bg-blue-500 text-white'
              : 'bg-white text-gray-700 hover:bg-gray-100'
          }`}
        >
          Leaderboard
        </button>
        <button
          onClick={() => setCurrentView('players')}
          className={`min-h-[44px] px-4 sm:px-6 py-2 rounded-lg font-medium text-base ${
            currentView === 'players'
              ? 'bg-blue-500 text-white'
              : 'bg-white text-gray-700 hover:bg-gray-100'
          }`}
        >
          Players
        </button>
      </div>

      {/* Summary View */}
      {currentView === 'summary' && <Summary />}

      {/* Players View */}
      {currentView === 'players' && <Players currentUser={me} />}

      {/* Rounds View - single column on mobile, 3-column from md up */}
      {currentView === 'rounds' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
          <div className="md:col-span-1 space-y-4 order-2 md:order-1">
            <div className="p-4 bg-white rounded-2xl shadow">
              <h3 className="font-bold mb-2">New Round</h3>
              {me ? (
                <>
                  <div className="text-sm text-gray-600 mb-2">
                    Logged in as: {me.display_name}
                  </div>
                  <NewRound me={me} onCreated={(r)=>{ setRounds([r, ...rounds]); setSelected(r) }} />
                </>
              ) : (
                <div className="text-sm text-gray-600">Loading user profile...</div>
              )}
            </div>
            <div className="p-4 bg-white rounded-2xl shadow">
              <h3 className="font-bold mb-2">Rounds</h3>
              <ul className="space-y-2">
                {rounds.map(r=> (
                  <li key={r.id}>
                    <button
                      className={`w-full text-left border rounded-lg px-3 py-2 min-h-[44px] text-base ${selected?.id===r.id? 'bg-black text-white':''}`}
                      onClick={()=>setSelected(r)}>
                      {r.played_on} • {r.course || 'Course'}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="md:col-span-2 space-y-4 order-1 md:order-2">
            {!selected ? (
              <div className="p-4 bg-white rounded-2xl shadow">Select a round.</div>
            ) : (
              <div className="p-4 bg-white rounded-2xl shadow space-y-4">
                <div className="flex flex-wrap gap-2 justify-between items-center">
                  <h2 className="text-xl font-bold truncate min-w-0">
                    Round • {selected.played_on}
                    {selected.course ? ` • ${selected.course}` : ''}
                    {selected.tee_set ? ` • ${selected.tee_set}` : ''}
                  </h2>
                  {canManage && <button
                    onClick={() => setShowAdmin(!showAdmin)}
                    className="min-h-[44px] px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 text-base shrink-0"
                  >
                    {showAdmin ? 'Hide Admin' : 'Round Admin'}
                  </button>}
                </div>

                {showAdmin && canManage ? (
                  <RoundAdmin
                    key={selected.id}
                    round={selected}
                    onRoundUpdated={(updates) => {
                      setSelected(prev => ({ ...prev, ...updates }))
                      setRounds(prev => prev.map(r => r.id === selected.id ? { ...r, ...updates } : r))
                    }}
                  />
                ) : (
                  <>
                    {isHeritageCourse(selected.course) && (
                      <HeritageScorecard
                        key={selected.id}
                        round={selected}
                        me={me}
                        canManage={canManage}
                      />
                    )}
                    <ParticipantList round={selected} />
                    <ResultsEditor
                      round={selected}
                      canManage={canManage}
                      onRoundClosed={() => setLedgerRefresh(prev => prev + 1)}
                    />
                    <Ledger round={selected} refreshKey={ledgerRefresh} />
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default function App(){
  const { session, resettingPassword, finishReset } = useSession()
  const online = useOnline()
  const signOut = () => supabase.auth.signOut()
  const offlineBanner = !online && (
    <p role="status" className="bg-yellow-100 text-yellow-900 text-sm px-3 py-2 text-center">
      You're offline. Changes can't be saved until you reconnect.
    </p>
  )
  if (!session) return <>{offlineBanner}<AuthView /></>
  if (resettingPassword) return <>{offlineBanner}<SetPasswordView onDone={finishReset} /></>
  return (
    <div className="min-h-screen bg-gray-50">
      <header className="px-3 py-3 sm:p-4 flex justify-between items-center gap-2">
        <h1 className="text-lg font-bold truncate min-w-0">Golf Group Tracker</h1>
        <button onClick={signOut} className="min-h-[44px] min-w-[44px] shrink-0 border rounded-lg px-3 py-2 text-base">Sign out</button>
      </header>
      {offlineBanner}
      <main className="px-3 py-3 sm:p-4 max-w-5xl mx-auto">
        <Rounds online={online} />
      </main>
    </div>
  )
}