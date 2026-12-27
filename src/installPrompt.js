// Works out what a player should be told about installing the app. No browser
// access here: everything comes in as an argument, so it can be tested.

export const DISMISSED_KEY = 'golf.installDismissedAt'

const DISMISS_DAYS = 30
const DAY_MS = 24 * 60 * 60 * 1000
const UNSENT_PREFIX = 'golf.unsentScores.'

// Apps that open links in their own browser but still name Safari in the user agent
const IN_APP = /FBAN|FBAV|Instagram|Line\/|GSA\/|LinkedInApp|Snapchat|MicroMessenger|Twitter/i

// Returns one of: installed, android-prompt, ios-steps, ios-open-safari, none
export function installState({
  userAgent = '',
  maxTouchPoints = 0,
  displayMode = 'browser',
  navigatorStandalone = false,
  hasInstallEvent = false
}) {
  if (navigatorStandalone || displayMode === 'standalone') return 'installed'

  // iPads can report themselves as Macs, but no Mac has a touch screen
  const ios = /iPhone|iPad|iPod/.test(userAgent) || (/Mac/.test(userAgent) && maxTouchPoints > 1)
  if (ios) {
    // Browsers name Safari in the user agent; a page shown inside another app usually does not
    const inApp = !/Safari\//.test(userAgent) || IN_APP.test(userAgent)
    return inApp ? 'ios-open-safari' : 'ios-steps'
  }

  if (/Android/.test(userAgent) && hasInstallEvent) return 'android-prompt'
  return 'none'
}

// Takes the saved date as text. A missing, unreadable or future date does not hide the card.
export function recentlyDismissed(savedAt, now = Date.now()) {
  const elapsed = now - Date.parse(savedAt || '')
  return elapsed >= 0 && elapsed < DISMISS_DAYS * DAY_MS
}

export function hasUnsentScores(storageKeys) {
  return storageKeys.some((key) => key.startsWith(UNSENT_PREFIX))
}
