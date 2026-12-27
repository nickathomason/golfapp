import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createGps, gradeAccuracy } from './gpsPosition'

function setup() {
  const page = {
    visibilityState: 'visible',
    listeners: new Set(),
    addEventListener: (_, listener) => page.listeners.add(listener),
    removeEventListener: (_, listener) => page.listeners.delete(listener),
    show(state) {
      page.visibilityState = state
      for (const listener of page.listeners) listener()
    }
  }
  const geolocation = { watchPosition: vi.fn(() => 7), clearWatch: vi.fn() }
  const gps = createGps({ geolocation, page })
  const send = (accuracy, ago = 0) => geolocation.watchPosition.mock.lastCall[0]({
    coords: { latitude: 34, longitude: -84, accuracy },
    timestamp: Date.now() - ago
  })
  const fail = (code) => geolocation.watchPosition.mock.lastCall[1]({ code })
  return { page, geolocation, gps, send, fail }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('gps', () => {
  it('grades accuracy at its limits', () => {
    expect([6, 6.1, 10, 10.1].map(gradeAccuracy)).toEqual(['good', 'fair', 'fair', 'weak'])
  })

  it('shares one watch, from the first subscriber to the last', () => {
    const { gps, geolocation } = setup()
    expect(geolocation.watchPosition).not.toHaveBeenCalled()
    const first = gps.subscribe(() => {})
    const second = gps.subscribe(() => {})
    expect(geolocation.watchPosition).toHaveBeenCalledTimes(1)
    expect(geolocation.watchPosition.mock.lastCall[2]).toEqual({ enableHighAccuracy: true, maximumAge: 0 })
    first()
    expect(geolocation.clearWatch).not.toHaveBeenCalled()
    second()
    expect(geolocation.clearWatch).toHaveBeenCalledWith(7)
    expect(gps.getState().status).toBe('idle')
  })

  it('stops while the page is hidden and starts again', () => {
    const { gps, geolocation, page } = setup()
    const leave = gps.subscribe(() => {})
    page.show('hidden')
    expect(geolocation.clearWatch).toHaveBeenCalledTimes(1)
    page.show('visible')
    expect(geolocation.watchPosition).toHaveBeenCalledTimes(2)
    leave()
    page.show('visible')
    expect(geolocation.watchPosition).toHaveBeenCalledTimes(2)
  })

  it('goes from waiting to ready, and reports a refusal', () => {
    const { gps, send, fail } = setup()
    gps.subscribe(() => {})
    expect(gps.getState().status).toBe('waiting')
    send(5)
    expect(gps.getState()).toMatchObject({ status: 'ready', reading: { lat: 34, lng: -84, accuracy: 5 } })
    fail(3)
    expect(gps.getState().status).toBe('ready')
    fail(1)
    expect(gps.getState().status).toBe('denied')
  })

  it('calls a location imprecise only after ten rough seconds', () => {
    const { gps, send } = setup()
    gps.subscribe(() => {})
    send(3000)
    vi.advanceTimersByTime(9000)
    send(3000)
    expect(gps.getState().status).toBe('waiting')
    vi.advanceTimersByTime(1000)
    expect(gps.getState().status).toBe('imprecise')
    send(3000)
    expect(gps.getState().status).toBe('imprecise')
    send(8)
    expect(gps.getState().status).toBe('ready')
  })

  it('does not call it imprecise when a good reading arrives in time', () => {
    const { gps, send } = setup()
    gps.subscribe(() => {})
    send(3000)
    vi.advanceTimersByTime(5000)
    send(5)
    vi.advanceTimersByTime(20000)
    expect(gps.getState().status).toBe('ready')
  })
})
