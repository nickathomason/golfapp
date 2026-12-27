import { describe, expect, it } from 'vitest'
import { playsLike, playsLikeReason, windAlong, windWords } from './playsLike'
import { currentWeather, needsWeather, readWeather, weatherUrl } from './weather'

describe('plays like', () => {
  it.each([
    [0, 0, 70, 0, 150],
    [0, 10, 70, 0, 165],
    [180, 10, 70, 0, 143],
    [90, 10, 70, 0, 150],
    [0, 10, 60, 0, 167],
    [0, 0, 50, 15, 159],
    [0, 60, 70, 0, 188]
  ])('matches the plan: wind from %i at %i mph, %i°F, %i ft', (from, speed, temperature, elevationFeet, expected) => {
    expect(playsLike({ yards: 150, head: windAlong(speed, from, 0).head, temperature, elevationFeet })).toBe(expected)
  })

  it('caps a helping wind too', () => {
    expect(playsLike({ yards: 200, head: -80, temperature: 100 })).toBe(150)
  })

  it('handles directions that wrap past north', () => {
    const wind = windAlong(10, 10, 350)
    expect(wind.head).toBeCloseTo(10 * Math.cos(Math.PI / 9), 5)
    expect(wind.cross).toBeCloseTo(10 * Math.sin(Math.PI / 9), 5)
    expect(windAlong(10, 350, 10).cross).toBeCloseTo(-wind.cross, 5)
    expect(windAlong(10, 180, 180).head).toBeCloseTo(10, 5)
  })

  it('puts the wind in words', () => {
    expect(windWords(windAlong(8, 90, 0))).toEqual(['8 mph from the right'])
    expect(windWords(windAlong(8, 270, 0))).toEqual(['8 mph from the left'])
    expect(windWords(windAlong(10, 180, 0))).toEqual(['10 mph helping'])
    expect(windWords({ head: 0.3, cross: -0.4 })).toEqual([])
  })

  it('gives its reason', () => {
    expect(playsLikeReason({ yards: 150.2, wind: { head: 10, cross: 0 }, temperature: 60 })).toBe('150 yds, 10 mph into, 60°F')
    expect(playsLikeReason({ yards: 150, wind: { head: 0, cross: 0 }, temperature: 50, elevationFeet: -12 })).toBe('150 yds, 50°F, 12 ft downhill')
  })
})

describe('weather', () => {
  const point = { lat: 34.123456, lng: -84.987654 }
  const answer = { current: { temperature_2m: 61.2, wind_speed_10m: 9.8, wind_direction_10m: 200, wind_gusts_10m: 17 } }
  const minutes = (count) => count * 60000

  it('sends no more than two decimals', () => {
    expect(weatherUrl(point)).toContain('?latitude=34.12&longitude=-84.99&')
  })

  it('reads an answer, and refuses a broken one', () => {
    expect(readWeather(answer, point, 5)).toEqual({ at: 5, lat: 34.12, lng: -84.99, temperature: 61.2, windSpeed: 9.8, windFrom: 200, gusts: 17 })
    expect(readWeather({ current: { temperature_2m: 61 } }, point, 5)).toBe(null)
    expect(readWeather(null, point, 5)).toBe(null)
  })

  it('refreshes at 15 minutes and drops it at 60', () => {
    const saved = readWeather(answer, point, 0)
    expect(needsWeather(saved, point, minutes(15) - 1)).toBe(false)
    expect(needsWeather(saved, point, minutes(15))).toBe(true)
    expect(currentWeather(saved, point, minutes(60) - 1)).toBe(saved)
    expect(currentWeather(saved, point, minutes(60))).toBe(null)
    expect(needsWeather(null, point, 0)).toBe(true)
  })

  it('ignores weather from somewhere else, and waits after a failure', () => {
    const saved = readWeather(answer, point, 0)
    expect(currentWeather(saved, { lat: 35, lng: -84.99 }, 1)).toBe(null)
    expect(needsWeather(null, point, minutes(1), 0)).toBe(false)
    expect(needsWeather(null, point, minutes(2), 0)).toBe(true)
  })
})
