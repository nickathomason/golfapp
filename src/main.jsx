import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import { captureInstallEvent } from './useInstall'
import './index.css'

captureInstallEvent()

// Lets the installed app open without a signal (see public/sw.js)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').then((registration) => {
    const watch = (worker) => {
      if (!worker) return
      worker.addEventListener('statechange', () => {
        if (worker.state !== 'installed') return
        if (navigator.serviceWorker.controller) window.dispatchEvent(new Event('golf-update-ready'))
        else worker.postMessage('SKIP_WAITING')
      })
    }
    watch(registration.installing)
    registration.addEventListener('updatefound', () => watch(registration.installing))
  })
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
