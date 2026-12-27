import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase, openedFromResetLink, authLinkError } from './supabaseClient'
import RoundAdmin from './components/RoundAdmin'
import Season from './components/Season'
import Players from './components/Players'
import HeritageScorecard from './components/HeritageScorecard'
import RoundSetup from './components/RoundSetup'
import HoleScoring from './components/HoleScoring'
import MapCourse from './components/MapCourse'
import ScoreConfirm from './components/ScoreConfirm'
import RoundsHome from './components/RoundsHome'
import RoundStats from './components/RoundStats'
import SettleUp from './components/SettleUp'
import TabBar from './components/TabBar'
import InstallCard from './components/InstallCard'
import { CATEGORY_ORDER, getCategoryLabel } from './categories'
import { isHeritageCourse } from './heritage'
import { formatMoney } from './money'
import { findActiveRound, formatRoundDate } from './rounds'
import { useCourseMap } from './useCourseMap'
import { useInstall } from './useInstall'
import { useShotQueue } from './useShots'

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
          <button type="submit" disabled={loading} className="w-full bg-emerald-800 text-white rounded-lg px-3 py-2 min-h-[44px] text-base disabled:opacity-50">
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
              <button type="submit" disabled={loading} className="w-full bg-emerald-800 text-white rounded-lg px-3 py-2 min-h-[44px] text-base disabled:opacity-50">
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
        {message && <p className="text-sm text-gray-700" role="alert">{message}</p>}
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
          <input
            className="w-full border rounded-lg px-3 py-2 min-h-[44px] text-base"
            type="password"
            placeholder="Password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
            autoComplete="current-password"
          />
          <button type="submit" disabled={loading} className="w-full bg-emerald-800 text-white rounded-lg px-3 py-2 min-h-[44px] text-base disabled:opacity-50">
            {loading ? 'Please wait…' : 'Sign in'}
          </button>
        </form>
        <div className="flex flex-col gap-2 text-center text-sm">
          <button type="button" onClick={() => { setForgotPassword(true); setMessage(null) }} className="text-gray-600 hover:text-gray-800 min-h-[44px] flex items-center justify-center">
            Forgot password?
          </button>
        </div>
      </div>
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
  const [message, setMessage] = useState(null)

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
    setMessage(null)
    const { error } = await supabase.from('round_results').insert({ round_id: round.id, category, player_id: winnerId })
    if (error) return setMessage({ error: true, text: `The winner was not added: ${error.message}` })
    const { data: res } = await supabase
      .from('round_results')
      .select('*, profiles(display_name)')
      .eq('round_id', round.id)
    setRows(res||[])
    setWinnerId('')
  }

  const closeRound = async () => {
    setMessage(null)
    const { error } = await supabase.rpc('close_round', { p_round: round.id })
    if (error) {
      setMessage({ error: true, text: `The round was not closed: ${error.message}` })
      return
    }
    await supabase.from('rounds').update({ phase: 'closed' }).eq('id', round.id)
    setMessage({ error: false, text: 'Round closed. Payouts are in the totals below.' })
    if (onRoundClosed) onRoundClosed()
  }

  return (
    <div className="space-y-2">
      {canManage && <div className="flex flex-wrap gap-2 items-center">
        <select className="border rounded-lg px-3 py-2 min-h-[44px] text-base flex-1 min-w-0" value={category} onChange={e=>setCategory(e.target.value)}>
          {CATEGORY_ORDER.map(c=> (
            <option key={c} value={c}>{getCategoryLabel(c)}</option>
          ))}
        </select>
        <select className="border rounded-lg px-3 py-2 min-h-[44px] text-base flex-1 min-w-0" value={winnerId} onChange={e=>setWinnerId(e.target.value)}>
          <option value="">Select winner…</option>
          {players.map(p=> <option key={p.player_id} value={p.player_id}>{p.profiles?.display_name}</option>)}
        </select>
        <button onClick={addWinner} className="min-h-[44px] px-4 py-2 bg-emerald-800 text-white rounded-lg text-base">Add winner</button>
        <button onClick={closeRound} className="min-h-[44px] px-4 py-2 border rounded-lg text-base">Close and pay out</button>
      </div>}
      {message && (
        <p className={`text-sm ${message.error ? 'text-red-700' : 'text-emerald-800'}`} role={message.error ? 'alert' : 'status'}>
          {message.text}
        </p>
      )}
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
          <li key={playerName} className={pt > 0 ? 'text-green-700' : pt < 0 ? 'text-red-700' : 'text-gray-700'}>
            {playerName}: {formatMoney(pt)}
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
                    {formatMoney(r.points)}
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

function Rounds({ online, onSignOut }) {
  const [rounds, setRounds] = useState(null)
  const [selected, setSelected] = useState(null)
  const [me, setMe] = useState(null)
  const [showAdmin, setShowAdmin] = useState(false)
  const [ledgerRefresh, setLedgerRefresh] = useState(0)
  const [scoresVersion, setScoresVersion] = useState(0)
  const [currentView, setCurrentView] = useState('rounds') // 'rounds', 'summary', or 'players'
  const [settingUp, setSettingUp] = useState(false)
  const [hudFailed, setHudFailed] = useState(false)
  const [loadError, setLoadError] = useState(null)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [installOpen, setInstallOpen] = useState(false) // opened from the Install app link
  const [mapping, setMapping] = useState(null) // { hole }, with no hole for the list of all 18
  const [scoringHole, setScoringHole] = useState(null) // where scoring picks up after mapping
  const course = useCourseMap(me, online)
  const shotQueue = useShotQueue(me?.id)
  const install = useInstall()
  const suggestInstall = !installOpen && !install.dismissed && !['installed', 'none'].includes(install.state)

  // Runs again when the connection comes back, in case the first load failed offline
  useEffect(()=>{
    if (me && rounds) return
    let cancelled = false
    ;(async()=>{
      setLoadError(null)
      const { data: { user } } = await supabase.auth.getUser()
      if (!user || cancelled) return

      // Try to get existing profile
      let { data: prof, error: profError } = await supabase.from('profiles').select('id, display_name').eq('id', user.id).maybeSingle()
      if (cancelled) return
      if (profError) {
        setLoadError(`Your profile could not be loaded: ${profError.message}`)
        return
      }

      // If no profile exists, create one
      if (!prof) {
        const profileData = {
          id: user.id,
          display_name: user.email.split('@')[0],
          email: user.email
        }

        const { data: newProf, error } = await supabase.from('profiles').insert(profileData).select('id, display_name').single()
        if (cancelled) return
        if (error) {
          setLoadError(`Your profile could not be created: ${error.message}`)
          return
        }
        prof = newProf
      }

      setMe(prof)

      const { data, error: roundsError } = await supabase.from('rounds').select('*').order('played_on', { ascending: false })
      if (cancelled) return
      if (roundsError) {
        setLoadError(`Rounds could not be loaded: ${roundsError.message}`)
        return
      }
      setRounds(data||[])
      // Mid-round, the app is reopened to keep scoring, so go straight back to it.
      const active = findActiveRound(data)
      if (active) setSelected(active)
    })()
    return () => { cancelled = true }
  },[online, loadAttempt])

  // The database only lets a round's creator change it
  const canManage = Boolean(me && selected && selected.created_by === me.id)

  const openRound = (round) => {
    setShowAdmin(false)
    setHudFailed(false)
    setSelected(round)
  }

  const handleHudChange = useCallback((active) => {
    if (!active) setHudFailed(true)
  }, [])

  useEffect(() => {
    setHudFailed(false)
  }, [selected?.id, selected?.phase, showAdmin, currentView])

  // Scoring reads this once, as it opens
  useEffect(() => {
    if (!mapping) setScoringHole(null)
  }, [mapping])

  useEffect(() => {
    setInstallOpen(false)
  }, [selected?.id, settingUp, currentView])

  const heritageScoring = Boolean(
    selected && selected.phase === 'scoring' && !showAdmin && isHeritageCourse(selected.course)
  )
  const hudScoring = heritageScoring && !hudFailed && !mapping && currentView === 'rounds'

  const openMapAt = course.isMapper && heritageScoring ? (hole) => setMapping({ hole }) : null

  const setPhase = (phase) => {
    setSelected((prev) => ({ ...prev, phase }))
    setRounds((prev) => prev.map((round) => round.id === selected.id ? { ...round, phase } : round))
  }

  return (
    <div className="space-y-4">
      {/* Summary View */}
      {currentView === 'summary' && <Season me={me} />}

      {/* Players View */}
      {currentView === 'players' && <Players currentUser={me} shotQueue={shotQueue} />}

      {/* Rounds View: one thing at a time, so a phone never has to scroll past a list to reach the round */}
      {currentView === 'rounds' && (
        <div className="max-w-2xl mx-auto">
          {loadError ? (
            <div className="p-4 bg-white rounded-2xl shadow space-y-3">
              <p className="text-sm text-red-700" role="alert">{loadError}</p>
              <button
                type="button"
                className="min-h-[44px] px-4 py-2 bg-emerald-800 text-white rounded-lg text-base"
                onClick={() => {
                  setMe(null)
                  setRounds(null)
                  setLoadAttempt((count) => count + 1)
                }}
              >
                Retry
              </button>
            </div>
          ) : !me || !rounds ? (
            <div className="p-4 bg-white rounded-2xl shadow text-sm text-gray-600">Loading rounds…</div>
          ) : mapping ? (
            <MapCourse
              course={course}
              playerId={me.id}
              startHole={mapping.hole}
              backLabel={selected ? 'Scoring' : 'Rounds'}
              onBack={(hole) => {
                setScoringHole(hole || mapping.hole)
                setMapping(null)
              }}
            />
          ) : settingUp ? (
            <div className="p-4 bg-white rounded-2xl shadow">
              <RoundSetup
                me={me}
                onCancel={() => setSettingUp(false)}
                onCreated={(r) => {
                  setRounds([r, ...rounds])
                  openRound(r)
                  setSettingUp(false)
                }}
              />
            </div>
          ) : !selected ? (
            <RoundsHome
              rounds={rounds}
              me={me}
              onOpen={openRound}
              onStart={() => setSettingUp(true)}
              onMap={course.isMapper ? () => setMapping({ hole: null }) : null}
              installCard={suggestInstall && <InstallCard install={install} />}
            />
          ) : hudScoring ? (
            <HoleScoring
              key={selected.id}
              round={selected}
              me={me}
              canManage={canManage}
              onPhaseChange={setPhase}
              onBack={() => setSelected(null)}
              onEdit={() => setShowAdmin(true)}
              onHudChange={handleHudChange}
              startHole={scoringHole}
              courseFeatures={course.features}
              holeNotes={course.notes}
              shotQueue={shotQueue}
              onMap={openMapAt}
            />
          ) : (
            <div className="p-3 sm:p-4 bg-white rounded-2xl shadow space-y-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="min-h-[44px] shrink-0 pr-2 text-base text-blue-700"
                >
                  ‹ Rounds
                </button>
                <h2 className="flex-1 min-w-0 truncate text-base font-bold text-center">
                  {selected.course || 'Round'} · {formatRoundDate(selected.played_on)}
                </h2>
                {canManage && <button
                  type="button"
                  onClick={() => setShowAdmin(!showAdmin)}
                  className="min-h-[44px] shrink-0 pl-2 text-base text-blue-700"
                >
                  {showAdmin ? 'Done' : 'Edit'}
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
              ) : selected.phase === 'scoring' ? (
                <HoleScoring
                  key={selected.id}
                  round={selected}
                  me={me}
                  canManage={canManage}
                  onPhaseChange={setPhase}
                  allowHud={false}
                  startHole={scoringHole}
                  courseFeatures={course.features}
                  holeNotes={course.notes}
                  shotQueue={shotQueue}
                  onMap={openMapAt}
                />
              ) : selected.phase === 'confirm' ? (
                <ScoreConfirm
                  key={selected.id}
                  round={selected}
                  me={me}
                  canManage={canManage}
                  onPhaseChange={setPhase}
                />
              ) : selected.phase === 'settle' || selected.phase === 'closed' ? (
                <>
                  {selected.phase === 'closed' && <Ledger round={selected} refreshKey={ledgerRefresh} />}
                  <SettleUp
                    key={selected.id}
                    round={selected}
                    canManage={canManage}
                    scoresVersion={scoresVersion}
                    onClosed={() => {
                      setLedgerRefresh(prev => prev + 1)
                      setPhase('closed')
                    }}
                    onReopened={() => setPhase('settle')}
                  />
                  <RoundStats round={selected} scoresVersion={scoresVersion} me={me} shotQueue={shotQueue} />
                  {isHeritageCourse(selected.course) && (
                    <details className="rounded-2xl border p-3">
                      <summary className="min-h-[44px] flex items-center cursor-pointer text-base font-semibold">Scorecard</summary>
                      <HeritageScorecard
                        key={selected.id}
                        round={selected}
                        me={me}
                        canManage={canManage && selected.phase !== 'closed'}
                        onScoresChanged={() => setScoresVersion(prev => prev + 1)}
                      />
                    </details>
                  )}
                </>
              ) : (
                <>
                  <p className="text-sm text-gray-600">
                    This round was started before the guided scoring flow. Record the winners here, then close it to pay out.
                  </p>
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
      )}

      {/* Kept off the round and setup screens, where it is never what someone is looking for */}
      {!(currentView === 'rounds' && (selected || settingUp || mapping)) && (
        <div className="max-w-2xl mx-auto space-y-4">
          <p className="text-sm text-gray-600 text-center">
            {me ? `Signed in as ${me.display_name}. ` : ''}
            <button type="button" onClick={onSignOut} className="min-h-[44px] px-2 text-blue-700">Sign out</button>
            {install.state !== 'installed' && (
              <button
                type="button"
                aria-expanded={installOpen}
                onClick={() => setInstallOpen((open) => !open)}
                className="min-h-[44px] px-2 text-blue-700"
              >
                Install app
              </button>
            )}
          </p>
          {installOpen && install.state !== 'installed' && (
            <InstallCard
              scrollTo
              install={{
                ...install,
                dismiss: () => {
                  install.dismiss()
                  setInstallOpen(false)
                }
              }}
            />
          )}
        </div>
      )}

      <TabBar current={currentView} onChange={setCurrentView} tone={hudScoring ? 'hud' : 'light'} />
    </div>
  )
}

export default function App(){
  const { session, resettingPassword, finishReset } = useSession()
  const online = useOnline()
  const [updateReady, setUpdateReady] = useState(false)
  useEffect(() => {
    const show = () => setUpdateReady(true)
    window.addEventListener('golf-update-ready', show)
    return () => window.removeEventListener('golf-update-ready', show)
  }, [])
  const signOut = () => supabase.auth.signOut()
  const offlineBanner = !online && (
    <p role="status" className="bg-yellow-100 text-yellow-900 text-sm px-3 py-2 text-center">
      You're offline. Scores you enter are kept on this phone and sent when you reconnect.
    </p>
  )
  const updateBanner = updateReady && (
    <p role="status" className="bg-emerald-900 text-white text-sm px-3 py-2 text-center">
      A new version is ready.{' '}
      <button
        type="button"
        className="underline min-h-[44px]"
        onClick={() => {
          navigator.serviceWorker.getRegistration().then((registration) => {
            registration?.waiting?.postMessage('SKIP_WAITING')
            window.location.reload()
          })
        }}
      >
        Update
      </button>
    </p>
  )
  if (!session) return <>{offlineBanner}{updateBanner}<AuthView /></>
  if (resettingPassword) return <>{offlineBanner}{updateBanner}<SetPasswordView onDone={finishReset} /></>
  return (
    <div className="min-h-screen bg-gray-50 pb-[calc(4.5rem+env(safe-area-inset-bottom))]">
      {offlineBanner}
      {updateBanner}
      <main className="px-3 py-3 sm:p-4 max-w-5xl mx-auto">
        <Rounds online={online} onSignOut={signOut} />
      </main>
    </div>
  )
}
