// Lets the app open with no signal. Its files come from the network first, so a new version
// shows on the next opening with nothing to bump, and the last good copy is used when there
// is no connection or it is very slow. Anything on another site (Neon) is left alone.

const CACHE = 'softhabits-files' // other apps share this address, so only ever touch this one
const FILES = [
  './', './index.html', './manifest.webmanifest', './vendor/htm-preact.js',
  './src/theme.css', './src/app.css', './assets/fonts/urbanist.woff2', './assets/fonts/caveat.woff2',
  './icons/icon.svg', './icons/apple-touch-icon.png', './icons/icon-192.png',
  ...['account', 'album', 'app', 'cloud', 'drink', 'flowers', 'garden', 'icons', 'merge', 'motion', 'pause', 'plant', 'pour', 'scene', 'setup', 'store', 'today', 'ui', 'water', 'welcome'].map((n) => `./src/${n}.js`),
]
const SLOW = 5000

self.addEventListener('install', (e) => {
  self.skipWaiting()
  // All or nothing, so a lost connection never leaves half a version behind.
  e.waitUntil((async () => {
    const got = await Promise.all(FILES.map(async (f) => {
      const res = await fetch(f, { cache: 'no-cache' })
      if (!res.ok) throw new Error(`${f} ${res.status}`)
      return [f, res]
    }))
    const cache = await caches.open(CACHE)
    await Promise.all(got.map(([f, res]) => cache.put(f, res)))
  })())
})
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return
  e.respondWith((async () => {
    const cache = await caches.open(CACHE)
    const kept = () => cache.match(e.request, { ignoreSearch: true }).then((r) => r || (e.request.mode === 'navigate' ? cache.match('./') : undefined))
    // 'no-cache' asks the server whether the file changed, so old and new files never mix.
    const fresh = fetch(e.request.url, { cache: 'no-cache' }).then((res) => {
      if (res.ok) cache.put(e.request.url.split('?')[0], res.clone())
      return res
    })
    e.waitUntil(fresh.catch(() => {}))
    const slow = new Promise((done) => { setTimeout(() => kept().then((r) => r && done(r)), SLOW) })
    try { return await Promise.race([fresh, slow]) } catch { return (await kept()) || Response.error() }
  })())
})
