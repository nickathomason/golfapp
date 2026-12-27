import { useSyncExternalStore } from 'react'
import { DISMISSED_KEY, hasUnsentScores, installState, recentlyDismissed } from './installPrompt'

let store = { event: null, installed: false, dismissed: false }
const listeners = new Set()

function update(changes) {
  store = { ...store, ...changes }
  for (const listener of listeners) listener()
}

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

// Called before React renders, because the browser may offer the install early.
export function captureInstallEvent() {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    update({ event })
  })
  window.addEventListener('appinstalled', () => update({ event: null, installed: true }))
}

async function install() {
  const { event } = store
  if (!event) return
  let accepted = false
  try {
    await event.prompt()
    accepted = (await event.userChoice).outcome === 'accepted'
  } catch {
    // The browser refused to show the prompt. The event is spent either way.
  }
  // An event works once. The browser may already have sent a fresh one, so keep that.
  update({ installed: store.installed || accepted, event: store.event === event ? null : store.event })
}

function dismiss() {
  try {
    window.localStorage.setItem(DISMISSED_KEY, new Date().toISOString())
  } catch {
    // Storage is blocked or full: the card stays hidden for this visit only.
  }
  update({ dismissed: true })
}

function readStorage(read, fallback) {
  try {
    return read(window.localStorage)
  } catch {
    return fallback
  }
}

export function useInstall() {
  const { event, installed, dismissed } = useSyncExternalStore(subscribe, () => store)
  const state = installed ? 'installed' : installState({
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints,
    displayMode: window.matchMedia('(display-mode: standalone)').matches ? 'standalone' : 'browser',
    navigatorStandalone: navigator.standalone === true,
    hasInstallEvent: Boolean(event)
  })
  return {
    state,
    dismissed: dismissed || recentlyDismissed(readStorage((storage) => storage.getItem(DISMISSED_KEY), null)),
    unsentScores: readStorage((storage) => hasUnsentScores(Object.keys(storage)), false),
    install,
    dismiss
  }
}
