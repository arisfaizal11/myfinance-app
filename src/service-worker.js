// Vite prepends the build version and the list of production files.
const scope = self.registration.scope
const cachePrefix = 'myfinance-pwa:' + scope + ':'
const cacheName = cachePrefix + build.version
const appHtml = new URL('index.html', scope).href
const assetUrls = new Set(build.files.map((file) => new URL(file, scope).href))

self.addEventListener('install', (event) => {
  // A failed download leaves the current version active.
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName)
    try {
      await cache.addAll([...assetUrls].map((url) => new Request(url, { cache: 'reload' })))
    } catch (error) {
      await caches.delete(cacheName)
      throw error
    }
  })())
  // Let open tabs finish using the old build before activating the new one.
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys()
    const outdated = names.filter((name) => name.startsWith(cachePrefix) && name !== cacheName)
    await Promise.all(outdated.map((name) => caches.delete(name)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  const path = new URL(url.pathname, scope).href
  const isAppNavigation = request.mode === 'navigate' && (path === scope || path === appHtml)
  const cacheKey = isAppNavigation ? appHtml : request.url
  if (!assetUrls.has(cacheKey)) return

  event.respondWith((async () => {
    const cache = await caches.open(cacheName)
    return (await cache.match(cacheKey)) ?? fetch(request)
  })())
})
