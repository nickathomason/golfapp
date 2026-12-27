import { useEffect, useState } from 'react'

const STORAGE_KEY = 'golf.weather'
const REFRESH_MS = 15 * 60 * 1000
const MAX_AGE_MS = 60 * 60 * 1000
const RETRY_MS = 2 * 60 * 1000
const TIMEOUT_MS = 5000
const SAME_PLACE_DEGREES = 0.2

// Two decimals is about half a mile: enough for weather without giving away where anyone stands
const roughly = (degrees) => Number(degrees.toFixed(2))

export function weatherUrl(point) {
  return 'https://api.open-meteo.com/v1/forecast'
    + `?latitude=${roughly(point.lat)}&longitude=${roughly(point.lng)}`
    + '&current=temperature_2m,wind_speed_10m,wind_direction_10m,wind_gusts_10m'
    + '&temperature_unit=fahrenheit&wind_speed_unit=mph'
}

export function readWeather(answer, point, now) {
  const current = answer?.current
  const weather = {
    at: now,
    lat: roughly(point.lat),
    lng: roughly(point.lng),
    temperature: current?.temperature_2m,
    windSpeed: current?.wind_speed_10m,
    windFrom: current?.wind_direction_10m,
    gusts: current?.wind_gusts_10m
  }
  return [weather.temperature, weather.windSpeed, weather.windFrom].every(Number.isFinite) ? weather : null
}

// Weather is used for an hour, and only near where it was read
export function currentWeather(saved, point, now) {
  if (!saved || !point || now - saved.at >= MAX_AGE_MS || now < saved.at) return null
  const near = Math.abs(saved.lat - point.lat) < SAME_PLACE_DEGREES && Math.abs(saved.lng - point.lng) < SAME_PLACE_DEGREES
  return near ? saved : null
}

export function needsWeather(saved, point, now, failedAt = -Infinity) {
  if (now - failedAt < RETRY_MS) return false
  const current = currentWeather(saved, point, now)
  return !current || now - current.at >= REFRESH_MS
}

function readSaved() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY))
  } catch {
    return null
  }
}

async function fetchWeather(point) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const response = await fetch(weatherUrl(point), { signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer' })
    return response.ok ? readWeather(await response.json(), point, Date.now()) : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

let failedAt = -Infinity

// Conditions near a point on the course. Null while there are none, which costs nothing else.
export function useWeather(active, point) {
  const [saved, setSaved] = useState(readSaved)
  const lat = point && roughly(point.lat)
  const lng = point && roughly(point.lng)

  useEffect(() => {
    if (!active || lat == null) return undefined
    let cancelled = false
    let loading = false
    const place = { lat, lng }
    const check = async () => {
      if (loading || document.visibilityState !== 'visible' || !needsWeather(readSaved(), place, Date.now(), failedAt)) return
      loading = true
      const weather = await fetchWeather(place)
      loading = false
      if (!weather) {
        failedAt = Date.now()
        return
      }
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(weather))
      } catch {
        // Kept for this visit only
      }
      if (!cancelled) setSaved(weather)
    }
    check()
    const timer = setInterval(check, 30000)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [active, lat, lng])

  return active ? currentWeather(saved, point, Date.now()) : null
}
