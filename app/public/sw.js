/* SupplyTrust service worker: lets the app open and be read offline.
   Pages: network first, fall back to the cached app shell. Assets: cache first. */
// Name of the offline cache (change the number to force a refresh)
const CACHE = 'supplytrust-v1'
// Files saved at install time so the app can open offline
const SHELL = ['./', 'favicon.svg', 'icon-192.png', 'icon-512.png', 'manifest.webmanifest']

// Install: download and store the shell files, then take over immediately
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()))
})

// Activate: delete old caches and start controlling open pages
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  )
})

// Every request from the app passes through here
self.addEventListener('fetch', (e) => {
  // The request being made
  const req = e.request
  // Ignore non-GET requests and other websites (fonts, APIs)
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return
  // Store a successful response in the cache and return it
  const save = (res) => {
    if (res.ok) caches.open(CACHE).then((c) => c.put(req, res.clone()))
    return res
  }
  // Page loads: try the network first, fall back to the cached app shell when offline
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then((res) => { if (res.ok) caches.open(CACHE).then((c) => c.put('./', res.clone())); return res })
        .catch(() => caches.match('./')),
    )
    return
  }
  // Other files (scripts, images): use the cached copy if there is one, otherwise fetch and cache it
  e.respondWith(caches.match(req).then((hit) => hit ?? fetch(req).then(save)))
})
