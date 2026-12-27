import { useEffect, useState } from 'react'

// Keeps the screen on while active. Gives back false when the phone will not allow it.
export function useWakeLock(active) {
  const [held, setHeld] = useState(true)
  useEffect(() => {
    if (!active) return undefined
    let lock = null
    let done = false
    const request = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        lock = await navigator.wakeLock.request('screen')
        if (done) lock.release()
        else setHeld(true)
      } catch {
        if (!done) setHeld(false)
      }
    }
    request()
    // The phone lets go of the lock whenever the app is hidden
    document.addEventListener('visibilitychange', request)
    return () => {
      done = true
      document.removeEventListener('visibilitychange', request)
      lock?.release().catch(() => {})
    }
  }, [active])
  return held
}
