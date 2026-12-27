import { describe, expect, it } from 'vitest'
import { hasUnsentScores, installState, recentlyDismissed } from './installPrompt'

const SAFARI_END = 'AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1'
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)'
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)'
const ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36'
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'
const iphone = { userAgent: `${IPHONE} ${SAFARI_END}`, maxTouchPoints: 5 }

describe('installState', () => {
  it('shows the steps in iPhone Safari', () => {
    expect(installState(iphone)).toBe('ios-steps')
  })

  it('shows the steps in Chrome on iPhone, which can also add to the Home Screen', () => {
    const userAgent = `${IPHONE} AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0.0.0 Mobile/15E148 Safari/604.1`
    expect(installState({ ...iphone, userAgent })).toBe('ios-steps')
  })

  it('sends an iPhone in-app browser to Safari', () => {
    const webView = `${IPHONE} AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148`
    expect(installState({ ...iphone, userAgent: webView })).toBe('ios-open-safari')
    expect(installState({ ...iphone, userAgent: `${webView} [FBAN/FBIOS;FBAV/500.0]` })).toBe('ios-open-safari')
    expect(installState({ ...iphone, userAgent: `${webView} GSA/380.0 Safari/604.1` })).toBe('ios-open-safari')
  })

  it('treats a Mac with a touch screen as an iPad', () => {
    const userAgent = `${MAC} Version/26.0 Safari/605.1.15`
    expect(installState({ userAgent, maxTouchPoints: 5 })).toBe('ios-steps')
    expect(installState({ userAgent: MAC, maxTouchPoints: 5 })).toBe('ios-open-safari')
  })

  it('offers the prompt on Android only once the browser has offered it', () => {
    expect(installState({ userAgent: ANDROID, maxTouchPoints: 5, hasInstallEvent: true })).toBe('android-prompt')
    expect(installState({ userAgent: ANDROID, maxTouchPoints: 5 })).toBe('none')
  })

  it('suggests nothing on a computer', () => {
    expect(installState({ userAgent: `${MAC} Version/26.0 Safari/605.1.15` })).toBe('none')
    expect(installState({ userAgent: WINDOWS, hasInstallEvent: true })).toBe('none')
    expect(installState({ userAgent: WINDOWS, maxTouchPoints: 10 })).toBe('none')
  })

  it('knows when it is already the installed app', () => {
    expect(installState({ ...iphone, navigatorStandalone: true })).toBe('installed')
    expect(installState({ userAgent: ANDROID, displayMode: 'standalone', hasInstallEvent: true })).toBe('installed')
  })
})

describe('recentlyDismissed', () => {
  const dismissed = '2026-06-01T12:00:00.000Z'
  const daysLater = (days) => Date.parse(dismissed) + days * 24 * 60 * 60 * 1000

  it('hides the card for 30 days', () => {
    expect(recentlyDismissed(dismissed, daysLater(0))).toBe(true)
    expect(recentlyDismissed(dismissed, daysLater(29))).toBe(true)
    expect(recentlyDismissed(dismissed, daysLater(30))).toBe(false)
    expect(recentlyDismissed(dismissed, daysLater(31))).toBe(false)
  })

  it('ignores a missing, unreadable or future date', () => {
    expect(recentlyDismissed(null)).toBe(false)
    expect(recentlyDismissed('soon')).toBe(false)
    expect(recentlyDismissed(dismissed, daysLater(-1))).toBe(false)
  })
})

describe('hasUnsentScores', () => {
  it('finds scores waiting for any round', () => {
    expect(hasUnsentScores(['golf.statsOpen', 'golf.unsentScores.r1'])).toBe(true)
    expect(hasUnsentScores(['golf.installDismissedAt'])).toBe(false)
    expect(hasUnsentScores([])).toBe(false)
  })
})
