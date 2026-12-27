import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../supabaseClient'
import { greenieCategoryByHole, holeResult, strokesGiven, strokesOnHole } from '../bets'
import { HERITAGE_COURSE_NAME, HERITAGE_HOLES, isHeritageCourse, yardsForTee } from '../heritage'
import { holesWonLeaderboard } from '../leaderboard'
import { heritageNineLabel, holeImageUrl, nearbyHoleNumbers, preloadHoleImages } from '../holeImages'
import { loadHeritageHoles } from '../loadHeritageHoles'
import { firstOpenHole } from '../rounds'
import { profilePhotoUrl } from '../profilePhotos'
import { playerProgress, scoreKey } from '../scoring'
import { isNetworkError } from '../scoreSync'
import { useAdvice } from '../useAdvice'
import { useGreenies } from '../useGreenies'
import { usePins } from '../usePins'
import { useRoundScores } from '../useRoundScores'
import { useRoundShots, useTracking } from '../useShots'
import ClubLog from './ClubLog'
import HoleHud from './HoleHud'
import HoleInfo from './HoleInfo'
import PlayerHoleRow from './PlayerHoleRow'
import RoundLeaderboard from './RoundLeaderboard'
import ShotTracker from './ShotTracker'
import Yardages from './Yardages'

const NO_FEATURES = []
const STATS_OPEN_KEY = 'golf.statsOpen'
const NO_SCORE = {
  strokes: null,
  putts: null,
  drive_result: null,
  first_putt_feet: null,
  fairway_bunker: null,
  greenside_bunker: null,
  hazard_water: null,
  drop_shots: null,
  out_of_bounds: null,
  note: ''
}

// Whoever tracks putts and tee shots wants that panel open on every hole, so remember it.
function readStatsOpen() {
  try {
    const saved = JSON.parse(localStorage.getItem(STATS_OPEN_KEY))
    return Array.isArray(saved) ? saved : []
  } catch {
    return []
  }
}

export default function HoleScoring({ round, me, canManage, onPhaseChange, onBack, onEdit, onHudChange, allowHud = true, startHole = null, onMap = null, courseFeatures = NO_FEATURES, holeNotes = {}, shotQueue = null }) {
  const [players, setPlayers] = useState([])
  const [holes, setHoles] = useState(HERITAGE_HOLES)
  const [holeNumber, setHoleNumber] = useState(startHole)
  const [message, setMessage] = useState(null)
  const [statsOpen, setStatsOpen] = useState(readStatsOpen)
  const [confirmingFinish, setConfirmingFinish] = useState(false)
  const [finishing, setFinishing] = useState(false)
  const [failedSrc, setFailedSrc] = useState(null)
  const scores = useRoundScores(round.id)
  const greenies = useGreenies(round.id)
  const adviceAllowed = useAdvice(round)
  const { pins, setPin, refused: pinRefused } = usePins(round.id, me?.id)
  const playing = players.some((player) => player.player_id === me?.id)
  const shots = useRoundShots(playing ? shotQueue : null, round.id, me?.id)
  const [trackingMode, setTrackingMode] = useTracking()
  const topRef = useRef(null)
  const holeButtons = useRef({})

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      const [{ data, error }, liveHoles] = await Promise.all([
        supabase
          .from('round_players')
          .select('player_id, team, tee_set, playing_handicap, profiles(display_name, profile_picture_url)')
          .eq('round_id', round.id),
        isHeritageCourse(round.course) ? loadHeritageHoles() : HERITAGE_HOLES
      ])
      if (cancelled) return
      if (error) {
        setMessage(error.message)
        return
      }
      setPlayers((data || [])
        .map((row) => ({
          player_id: row.player_id,
          name: row.profiles?.display_name || 'Player',
          photoUrl: profilePhotoUrl(row.profiles?.display_name, row.profiles?.profile_picture_url),
          team: row.team,
          tee: row.tee_set || round.tee_set,
          playingHandicap: row.playing_handicap
        }))
        .sort((a, b) => a.name.localeCompare(b.name)))
      setHoles(liveHoles)
    }
    load()
    return () => {
      cancelled = true
    }
  }, [round.id, round.course, round.tee_set])

  // Reopening mid-round should land where scoring stopped, not back on hole 1.
  // A player who is not the manager can only fill in their own card, so theirs decides.
  const playersLoaded = players.length > 0
  useEffect(() => {
    if (holeNumber !== null || !playersLoaded || !scores.loaded) return
    const everyone = players.map((player) => player.player_id)
    const mine = canManage || !everyone.includes(me?.id) ? everyone : [me.id]
    setHoleNumber(firstOpenHole(scores.rows, mine, holes.length))
  }, [holeNumber, playersLoaded, scores.loaded])

  useEffect(() => {
    holeButtons.current[holeNumber]?.scrollIntoView({ block: 'nearest', inline: 'center' })
  }, [holeNumber])

  const hole = holes.find((row) => row.hole === holeNumber) || holes[0]
  const imageHole = holeNumber || hole?.hole || 1
  const imageSrc = holeImageUrl(round.course, imageHole)
  const imageFailed = Boolean(imageSrc) && failedSrc === imageSrc
  const hud = allowHud && Boolean(imageSrc) && !imageFailed
  const strokes = useMemo(() => strokesGiven(players), [players])
  const strokesHere = (player) => strokesOnHole(strokes[player.player_id], hole.strokeIndex)
  const result = holeResult(players, scores.rows, hole, strokes)
  const greenieCategory = greenieCategoryByHole(holes)[hole.hole]
  const greenieWinner = greenieCategory ? greenies.winners[greenieCategory] : null
  const headerYards = yardsForTee(hole, round.tee_set)
  const leaderboard = useMemo(
    () => holesWonLeaderboard(players, scores.rows, holes, greenies.winners),
    [players, scores.rows, holes, greenies.winners]
  )

  const holesDone = useMemo(() => {
    const done = new Set()
    for (const row of holes) {
      if (players.length && players.every((player) => scores.rows[scoreKey(player.player_id, row.hole)]?.strokes != null)) {
        done.add(row.hole)
      }
    }
    return done
  }, [holes, players, scores.rows])

  const holesMissing = holes.filter((row) => !holesDone.has(row.hole)).map((row) => row.hole)

  useEffect(() => {
    onHudChange?.(hud)
  }, [hud, onHudChange])

  useEffect(() => {
    if (!hud || holeNumber == null) return
    preloadHoleImages(round.course, nearbyHoleNumbers(holeNumber, holes.length))
  }, [hud, holeNumber, holes.length, round.course])

  const goToHole = (nextHole) => {
    scores.flush()
    setConfirmingFinish(false)
    setMessage(null)
    setHoleNumber(nextHole)
    topRef.current?.scrollIntoView({ block: 'start' })
  }

  const toggleStats = (playerId) => {
    setStatsOpen((current) => {
      const next = current.includes(playerId) ? current.filter((id) => id !== playerId) : [...current, playerId]
      try {
        localStorage.setItem(STATS_OPEN_KEY, JSON.stringify(next))
      } catch {
        // Private browsing can refuse storage. The panel still opens for this visit.
      }
      return next
    })
  }

  const finishRound = async () => {
    setFinishing(true)
    setMessage(null)
    await scores.flush()
    if (scores.unsentCount() > 0) {
      setFinishing(false)
      setConfirmingFinish(false)
      setMessage('Some scores have not been sent yet. Finish the round once they are.')
      return
    }
    const { error } = await supabase.from('rounds').update({ phase: 'confirm' }).eq('id', round.id)
    setFinishing(false)
    if (error) {
      setMessage(error.message)
      return
    }
    onPhaseChange('confirm')
  }

  const askToFinish = () => {
    if (holesMissing.length === 0) finishRound()
    else setConfirmingFinish(true)
  }

  const saveStatus = scores.saveState.failed > 0
    ? `${scores.saveState.failed} ${scores.saveState.waitingForSignal ? 'waiting to send' : 'not saved'}`
    : scores.saveState.saving > 0 ? 'Saving…' : 'Scores save as you tap'

  if (scores.loadError && !scores.loaded) {
    const errorText = isNetworkError(scores.loadError)
      ? 'Could not load the scores. They will load when the signal is back.'
      : scores.loadError
    if (hud) {
      return (
        <HoleHud imageSrc={imageSrc} imageAlt="" onImageError={() => setFailedSrc(imageSrc)}>
          <p className="hole-hud-glass rounded-2xl p-3 text-sm text-red-200" role="alert">{errorText}</p>
        </HoleHud>
      )
    }
    return (
      <p className="text-sm text-red-700" role="alert">{errorText}</p>
    )
  }
  if (!players.length || !scores.loaded || holeNumber === null) {
    const loadingText = message || 'Loading hole scoring…'
    if (hud) {
      return (
        <HoleHud imageSrc={imageSrc} imageAlt="" onImageError={() => setFailedSrc(imageSrc)}>
          <p className={`hole-hud-glass rounded-2xl p-3 text-sm ${message ? 'text-red-200' : 'text-white/80'}`} role={message ? 'alert' : undefined}>
            {loadingText}
          </p>
        </HoleHud>
      )
    }
    return message
      ? <p className="text-sm text-red-700" role="alert">{message}</p>
      : <p className="text-sm text-gray-600">Loading hole scoring…</p>
  }

  const arrowClass = hud
    ? 'min-h-[44px] min-w-[44px] rounded-full text-3xl leading-none text-white disabled:opacity-30'
    : 'min-h-[44px] min-w-[44px] rounded-lg text-3xl leading-none disabled:opacity-30'
  const tone = hud ? 'hud' : 'light'

  const scoringBody = (
    <>
      {scores.saveState.failed > 0 && (scores.saveState.waitingForSignal ? (
        <div className={`rounded-lg p-3 flex flex-wrap items-center justify-between gap-2 ${hud ? 'hole-hud-glass border-amber-300/40' : 'border border-amber-300 bg-amber-50'}`} role="status">
          <p className={`text-sm ${hud ? 'text-amber-100' : 'text-amber-900'}`}>
            {scores.saveState.failed === 1 ? 'One score is' : `${scores.saveState.failed} scores are`} kept on this phone
            and will be sent when the signal is back. Keep scoring.
          </p>
          <button type="button" className={`min-h-[44px] px-4 rounded-lg text-base ${hud ? 'border border-amber-200 text-amber-100' : 'border border-amber-700 text-amber-900'}`} onClick={scores.retry}>
            Send now
          </button>
        </div>
      ) : (
        <div className={`rounded-lg p-3 flex flex-wrap items-center justify-between gap-2 ${hud ? 'hole-hud-glass' : 'border border-red-300 bg-red-50'}`} role="alert">
          <p className={`text-sm ${hud ? 'text-red-200' : 'text-red-800'}`}>
            {scores.saveState.failed === 1 ? 'One score was' : `${scores.saveState.failed} scores were`} not saved
            {scores.saveState.message ? `: ${scores.saveState.message}` : '.'}
          </p>
          <button type="button" className="min-h-[44px] px-4 rounded-lg bg-red-700 text-white text-base" onClick={scores.retry}>
            Try again
          </button>
        </div>
      ))}
      {message && <p className={`text-sm ${hud ? 'text-red-200' : 'text-red-700'}`} role="alert">{message}</p>}

      <ul className="space-y-2">
        {players.map((player) => {
          const standing = leaderboard.standings.find((row) => row.player.player_id === player.player_id)
          return (
            <PlayerHoleRow
              key={player.player_id}
              player={player}
              hole={hole}
              strokesHere={strokesHere(player)}
              row={scores.rows[scoreKey(player.player_id, holeNumber)] || NO_SCORE}
              progress={playerProgress(scores.rows, player.player_id, holes)}
              holesWon={standing?.holesWon || 0}
              marks={standing?.marks || []}
              canEdit={Boolean(me && (canManage || player.player_id === me.id))}
              statsOpen={statsOpen.includes(player.player_id)}
              onToggleStats={() => toggleStats(player.player_id)}
              onChange={(changes) => scores.update(player.player_id, holeNumber, changes)}
              onClear={() => scores.clear(player.player_id, holeNumber)}
              clubs={player.player_id === me?.id && trackingMode !== 'off' && shots.ready && shots.clubsAlone && (
                <ClubLog
                  key={holeNumber}
                  hole={holeNumber}
                  scored={scores.rows[scoreKey(me.id, holeNumber)]?.strokes != null}
                  store={shots}
                  mode={trackingMode}
                  round={round}
                  playerId={me.id}
                  tone={tone}
                />
              )}
              tone={tone}
            />
          )
        })}
      </ul>

      {(players.some((player) => strokesHere(player) > 0) || result.decided) && (
        <p className={`text-sm ${hud ? 'hole-hud-glass rounded-2xl px-3 py-2 text-white/85' : 'text-gray-700'}`}>
          {players.some((player) => strokesHere(player) > 0) && (
            <><span className={hud ? 'text-lime-300' : 'text-emerald-700'} aria-hidden="true">●</span> gets a stroke on this hole. </>
          )}
          {result.decided && (result.winner
            ? `${players.find((player) => player.player_id === result.winner).name} wins the hole with a net ${result.net}.`
            : `Hole tied at net ${result.net}.`)}
        </p>
      )}

      {greenieCategory && greenies.active.includes(greenieCategory) && (canManage ? (
        <fieldset className={hud ? 'hole-hud-glass rounded-3xl p-3' : 'rounded-2xl border bg-white p-3'}>
          <legend className={`px-1 text-sm font-medium ${hud ? 'text-white' : ''}`}>Greenie</legend>
          <div className="grid grid-cols-2 gap-2">
            {players.map((player) => {
              const selected = greenieWinner === player.player_id
              return (
                <button
                  key={player.player_id}
                  type="button"
                  aria-pressed={selected}
                  aria-label={`${player.name} wins the greenie`}
                  onClick={() => greenies.choose(greenieCategory, selected ? null : player.player_id)}
                  className={`min-h-[44px] rounded-lg border px-2 py-2 text-base ${
                    hud
                      ? selected ? 'bg-lime-400 text-emerald-950 border-lime-400' : 'border-white/20 bg-white/10 text-white'
                      : selected ? 'bg-emerald-800 text-white border-emerald-800' : 'bg-white'
                  }`}
                >
                  {player.name}
                </button>
              )
            })}
          </div>
          {greenies.error && <p className={`mt-2 text-sm ${hud ? 'text-red-200' : 'text-red-700'}`} role="alert">{greenies.error}</p>}
        </fieldset>
      ) : greenieWinner && (
        <p className={`text-sm ${hud ? 'text-white/80' : 'text-gray-700'}`}>
          Greenie: {players.find((player) => player.player_id === greenieWinner)?.name}
        </p>
      ))}

      {adviceAllowed !== null && isHeritageCourse(round.course) && (
        <p className={`text-sm ${hud ? 'text-white/70' : 'text-gray-600'}`}>
          Plays-like and caddy advice {adviceAllowed ? 'is on' : 'is off'} for this round.
        </p>
      )}

      {!canManage && (
        <p className={`text-sm ${hud ? 'text-white/70' : 'text-gray-600'}`}>You can enter your own score. The round manager can enter anyone’s.</p>
      )}

      {confirmingFinish ? (
        <div className={`rounded-lg p-3 space-y-3 ${hud ? 'hole-hud-glass' : 'border border-amber-300 bg-amber-50'}`}>
          <p className="text-base">
            {holesMissing.length === 1 ? 'Hole' : 'Holes'} {holesMissing.join(', ')} {holesMissing.length === 1 ? 'is' : 'are'} missing a score. Finish anyway?
          </p>
          <div className="flex gap-2">
            <button type="button" className={`flex-1 min-h-[44px] rounded-lg px-3 py-2 text-base ${hud ? 'border border-white/20 bg-white/10' : 'border bg-white'}`} onClick={() => goToHole(holesMissing[0])}>
              Go to hole {holesMissing[0]}
            </button>
            <button type="button" className={`flex-1 min-h-[44px] rounded-lg px-3 py-2 text-base disabled:opacity-50 ${hud ? 'bg-lime-400 text-emerald-950' : 'bg-emerald-800 text-white'}`} disabled={finishing} onClick={finishRound}>
              {finishing ? 'Finishing…' : 'Finish anyway'}
            </button>
          </div>
        </div>
      ) : holeNumber < holes.length ? (
        <button type="button" className={`w-full min-h-[52px] rounded-xl px-3 py-3 text-lg font-semibold ${hud ? 'bg-lime-400 text-emerald-950' : 'bg-emerald-800 text-white'}`} onClick={() => goToHole(holeNumber + 1)}>
          Next: hole {holeNumber + 1}
        </button>
      ) : canManage ? (
        <button type="button" className={`w-full min-h-[52px] rounded-xl px-3 py-3 text-lg font-semibold disabled:opacity-50 ${hud ? 'bg-lime-400 text-emerald-950' : 'bg-emerald-800 text-white'}`} disabled={finishing} onClick={askToFinish}>
          {finishing ? 'Finishing…' : 'Finish round'}
        </button>
      ) : (
        <p className={`text-base text-center ${hud ? 'text-white/80' : 'text-gray-700'}`}>That’s 18. The round manager finishes the round.</p>
      )}
    </>
  )

  const holeJump = (
    <nav className="flex gap-1 overflow-x-auto pb-1" aria-label="Jump to a hole">
      {holes.map((row) => {
        const current = row.hole === holeNumber
        const done = holesDone.has(row.hole)
        return (
          <button
            key={row.hole}
            type="button"
            ref={(element) => { holeButtons.current[row.hole] = element }}
            onClick={() => goToHole(row.hole)}
            aria-current={current ? 'step' : undefined}
            aria-label={`Hole ${row.hole}${done ? ', scored' : ''}`}
            className={`min-h-[44px] min-w-[44px] shrink-0 rounded-lg border text-base font-medium ${
              hud
                ? current
                  ? 'bg-lime-400 text-emerald-950 border-lime-400'
                  : done ? 'bg-white/20 text-white border-white/20' : 'bg-white/10 text-white/80 border-white/15'
                : current
                  ? 'bg-emerald-900 text-white border-emerald-900'
                  : done ? 'bg-emerald-100 text-emerald-900 border-emerald-200' : 'bg-white text-gray-700'
            }`}
          >
            {row.hole}
          </button>
        )
      })}
    </nav>
  )

  const yardages = isHeritageCourse(round.course) && (
    <>
      <Yardages
        features={courseFeatures}
        hole={holeNumber}
        par={hole.par}
        pin={pins?.[holeNumber]}
        elevationFeet={holeNotes[holeNumber]?.elevation_change_ft || 0}
        tone={tone}
        adviceAllowed={adviceAllowed === true}
      />
      <HoleInfo key={holeNumber} hole={holeNumber} note={holeNotes[holeNumber]} pins={pins} onPin={setPin} refused={pinRefused} tone={tone} />
    </>
  )

  const shotTracker = playing && (
    <ShotTracker mode={trackingMode} onMode={setTrackingMode} store={shots} round={round} playerId={me.id} hole={holeNumber} tone={tone} />
  )

  const mapButton = onMap && (
    <button
      type="button"
      className={`min-h-[44px] w-full rounded-lg text-base ${hud ? 'hole-hud-glass' : 'border text-blue-700'}`}
      onClick={() => onMap(holeNumber)}
    >
      Map hole {holeNumber}
    </button>
  )

  if (hud) {
    return (
      <HoleHud
        imageSrc={imageSrc}
        imageAlt={`Heritage Golf Links hole ${holeNumber}`}
        onImageError={() => setFailedSrc(imageSrc)}
      >
        <section className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-3 scroll-mt-2" ref={topRef} aria-label={`Hole ${holeNumber} scoring`}>
          <div className="flex items-center gap-2">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="hole-hud-glass flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-2xl leading-none"
                aria-label="Back to rounds"
              >
                ‹
              </button>
            )}
            <div className="hole-hud-glass flex min-w-0 flex-1 flex-wrap items-center justify-center gap-x-2 gap-y-0.5 rounded-full px-3 py-2 text-xs font-semibold sm:text-sm">
              <span>Hole {holeNumber}</span>
              <span className="text-white/40">·</span>
              <span>Par {hole.par}</span>
              {headerYards ? (
                <>
                  <span className="text-white/40">·</span>
                  <span>{headerYards} yds</span>
                </>
              ) : null}
              <span className="text-white/40">·</span>
              <span>HCP {hole.strokeIndex}</span>
            </div>
            {canManage && onEdit ? (
              <button
                type="button"
                onClick={onEdit}
                className="hole-hud-glass flex h-11 min-w-[44px] shrink-0 items-center justify-center rounded-full px-3 text-sm font-semibold"
              >
                Edit
              </button>
            ) : (
              <span className="h-11 w-11 shrink-0" aria-hidden="true" />
            )}
          </div>

          {yardages}
          <p className="text-center text-[11px] font-semibold uppercase tracking-[0.18em] text-white/85">
            {HERITAGE_COURSE_NAME} · {heritageNineLabel(holeNumber)}
          </p>
          <RoundLeaderboard board={leaderboard} tone="hud" />
          <p className="text-center text-xs text-white/70" role="status">{saveStatus}</p>

          <div className="hole-hud-glass flex items-center justify-between rounded-full px-1">
            <button type="button" className={arrowClass} disabled={holeNumber === 1} onClick={() => goToHole(holeNumber - 1)} aria-label="Previous hole">‹</button>
            <div className="flex items-center gap-1.5" aria-hidden="true">
              {holes.filter((row) => (holeNumber <= 9 ? row.hole <= 9 : row.hole >= 10)).map((row) => (
                <span
                  key={row.hole}
                  className={`h-1.5 rounded-full ${row.hole === holeNumber ? 'w-4 bg-lime-400' : holesDone.has(row.hole) ? 'w-1.5 bg-white/70' : 'w-1.5 bg-white/30'}`}
                />
              ))}
            </div>
            <button type="button" className={arrowClass} disabled={holeNumber === holes.length} onClick={() => goToHole(holeNumber + 1)} aria-label="Next hole">›</button>
          </div>

          {holeJump}
          {scoringBody}
          {mapButton}
          {shotTracker}
        </section>
      </HoleHud>
    )
  }

  return (
    <section className="space-y-3 scroll-mt-2" ref={topRef} aria-label={`Hole ${holeNumber} scoring`}>
      <div className="rounded-2xl bg-emerald-900 text-white p-3">
        <div className="flex items-center justify-between gap-2">
          <button type="button" className={arrowClass} disabled={holeNumber === 1} onClick={() => goToHole(holeNumber - 1)} aria-label="Previous hole">‹</button>
          <div className="text-center">
            <h3 className="text-2xl font-bold">Hole {holeNumber}</h3>
            <p className="text-sm">Par {hole.par} · Handicap {hole.strokeIndex}</p>
          </div>
          <button type="button" className={arrowClass} disabled={holeNumber === holes.length} onClick={() => goToHole(holeNumber + 1)} aria-label="Next hole">›</button>
        </div>
        <p className="mt-1 text-center text-sm" role="status">{saveStatus}</p>
      </div>

      {yardages}
      <RoundLeaderboard board={leaderboard} />
      {holeJump}
      {scoringBody}
      {mapButton}
      {shotTracker}
    </section>
  )
}
