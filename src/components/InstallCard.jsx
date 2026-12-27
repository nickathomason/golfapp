import { useEffect, useRef, useState } from 'react'

function ShareIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="inline h-5 w-5 align-text-bottom text-blue-700"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 15V3m-4 4 4-4 4 4M8 10H6v11h12V10h-2" />
    </svg>
  )
}

function Instructions({ state }) {
  if (state === 'android-prompt') return null
  if (state === 'ios-steps') {
    return (
      <ol className="list-decimal ml-5 space-y-2 text-base">
        <li>
          Tap <strong>Share</strong> <ShareIcon />. If you don't see it, tap <strong>•••</strong> by the address first.
        </li>
        <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
        <li>Leave <strong>Open as Web App</strong> on if it's there, and tap <strong>Add</strong>.</li>
      </ol>
    )
  }
  if (state === 'ios-open-safari') {
    return (
      <p className="text-base">
        This page is open inside another app, which may not be able to install it. Open{' '}
        <strong className="break-words">{window.location.host}</strong> in Safari, sign in, and follow the install steps there.
      </p>
    )
  }
  return (
    <p className="text-base">
      On Android, open this page in Chrome, tap the menu, then <strong>Install app</strong> or{' '}
      <strong>Add to Home screen</strong>. On a computer, open this page on your phone first.
    </p>
  )
}

// scrollTo: the player asked for this from the bottom of a page, so bring it into view
export default function InstallCard({ install, scrollTo = false }) {
  const { state, unsentScores } = install
  const [busy, setBusy] = useState(false)
  const cardRef = useRef(null)

  useEffect(() => {
    if (scrollTo) cardRef.current?.scrollIntoView({ block: 'nearest' })
  }, [scrollTo])

  const onInstall = async () => {
    setBusy(true)
    await install.install()
    setBusy(false)
  }

  return (
    <section
      ref={cardRef}
      aria-labelledby="install-title"
      className="p-4 bg-white rounded-2xl shadow space-y-3 text-left scroll-mb-[calc(4.5rem+env(safe-area-inset-bottom))]"
    >
      <div>
        <h3 id="install-title" className="font-bold">Install Golf Tracker on your phone</h3>
        <p className="text-sm text-gray-600">It gets its own icon and opens even with a weak signal.</p>
      </div>
      {unsentScores && (
        <p className="rounded-lg bg-yellow-100 text-yellow-900 text-sm px-3 py-2">
          Some scores on this phone have not been sent yet. Open their round with a signal and let them finish sending
          before you switch to the installed app.
        </p>
      )}
      <Instructions state={state} />
      {state.startsWith('ios') && (
        <p className="text-sm text-gray-600">
          You'll sign in again the first time you open the installed app, because it doesn't share the browser's sign-in.
        </p>
      )}
      <div className="flex gap-2">
        {state === 'android-prompt' && (
          <button
            type="button"
            disabled={busy}
            onClick={onInstall}
            className="flex-1 min-h-[44px] px-4 py-2 border border-emerald-800 text-emerald-800 rounded-lg text-base font-semibold disabled:opacity-50"
          >
            Install
          </button>
        )}
        <button type="button" onClick={install.dismiss} className="flex-1 min-h-[44px] px-4 py-2 text-base text-blue-700">
          Not now
        </button>
      </div>
    </section>
  )
}
