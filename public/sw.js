// Keeps a copy of the app itself so it opens with a weak or missing signal.
// Round data is never cached: requests to Supabase go straight to the network.
const CACHE = 'golf-tracker'
const PAGE = '/'
const SLOW_NETWORK_MS = 4000
const HOLE_CACHE_LIMIT = 4
const KEEP_PHOTOS = ['/courses/heritage/hole-18.jpg'] // sign-in

// Store the page plus the scripts and styles it uses, and drop those from older builds.
async function savePage(response) {
  const cache = await caches.open(CACHE)
  const html = await response.clone().text()
  const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(m => m[1])
  for (const asset of assets) {
    if (!(await cache.match(asset))) await cache.add(asset)
  }
  await cache.put(PAGE, response)
  for (const request of await cache.keys()) {
    const { pathname } = new URL(request.url)
    if (pathname.startsWith('/assets/') && !assets.includes(pathname)) await cache.delete(request)
  }
}

async function rememberPhoto(request, response) {
  const cache = await caches.open(CACHE)
  await cache.put(request, response)
  const holeRequests = (await cache.keys()).filter((saved) => {
    const { pathname } = new URL(saved.url)
    return pathname.startsWith('/courses/heritage/') && !KEEP_PHOTOS.includes(pathname)
  })
  const extra = holeRequests.length - HOLE_CACHE_LIMIT
  for (const stale of holeRequests.slice(0, Math.max(0, extra))) await cache.delete(stale)
}

self.addEventListener('install', event => {
  event.waitUntil(fetch(PAGE, { cache: 'no-cache' }).then(response => {
    if (!response.ok) throw new Error(`Could not load the app: ${response.status}`)
    return savePage(response)
  }))
})

self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))

self.addEventListener('message', event => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting()
})

self.addEventListener('fetch', event => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return

  if (request.mode === 'navigate' && url.pathname === PAGE) {
    // Newest version first, falling back to the saved copy when offline or slow
    const fromNetwork = fetch(request)
    event.waitUntil(fromNetwork.then(r => r.ok && savePage(r.clone())).catch(() => {}))
    const slow = new Promise(resolve => setTimeout(resolve, SLOW_NETWORK_MS))
    event.respondWith(
      Promise.race([fromNetwork, slow])
        .catch(() => undefined)
        .then(async response => response || (await caches.match(PAGE)) || fromNetwork)
    )
  } else if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/courses/heritage/') || url.pathname.startsWith('/players/') || url.pathname.startsWith('/home/')) {
    // File names change with their content, so a saved copy is always right
    event.respondWith(caches.match(request).then(saved => saved || fetch(request).then(response => {
      if (response.ok && (url.pathname.startsWith('/players/') || url.pathname.startsWith('/home/'))) {
        const copy = response.clone()
        caches.open(CACHE).then(cache => cache.put(request, copy))
      } else if (response.ok && url.pathname.startsWith('/courses/heritage/')) {
        rememberPhoto(request, response.clone())
      }
      return response
    })))
  }
})
