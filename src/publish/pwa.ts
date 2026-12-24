import type { CalendarConfig } from '../config/types'

function asset(basePath: string, file: string) {
  return `${basePath}${file}`
}

export function buildManifest(cfg: CalendarConfig) {
  const base = cfg.site.basePath
  return {
    name: cfg.site.title,
    short_name: cfg.site.shortName,
    description: `${cfg.site.description} ${cfg.profile.timezoneLabel}.`,
    id: base,
    start_url: `${base}?source=pwa`,
    scope: base,
    display: 'standalone',
    orientation: 'any',
    background_color: '#ffffff',
    theme_color: cfg.site.themeColor,
    lang: 'en',
    dir: 'ltr',
    categories: ['lifestyle', 'productivity'],
    icons: [
      { src: asset(base, 'icon-192.png'), sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: asset(base, 'icon-512.png'), sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: asset(base, 'icon-512.png'), sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}

export function buildServiceWorker(cfg: CalendarConfig) {
  const scope = cfg.site.basePath
  const cache = `${cfg.site.uidHost}-pwa-v1`
  return `const CACHE = ${JSON.stringify(cache)}
const SCOPE = ${JSON.stringify(scope)}
const PRECACHE = [
  SCOPE,
  \`\${SCOPE}index.html\`,
  \`\${SCOPE}manifest.webmanifest\`,
  \`\${SCOPE}favicon.svg\`,
  \`\${SCOPE}favicon-light.svg\`,
  \`\${SCOPE}favicon-dark.svg\`,
  \`\${SCOPE}icon-192.png\`,
  \`\${SCOPE}icon-512.png\`,
  \`\${SCOPE}apple-touch-icon.jpg\`,
  \`\${SCOPE}status.json\`,
]

self.addEventListener('install', (event) => {
  self.skipWaiting()
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE).catch(() => undefined)),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))),
    ),
  )
  self.clients.claim()
})

async function networkFirst(req, cacheKey) {
  const cache = await caches.open(CACHE)
  try {
    const fresh = await fetch(req)
    if (fresh.ok) cache.put(cacheKey || req, fresh.clone())
    return fresh
  } catch {
    const hit = await cache.match(cacheKey || req)
    if (hit) return hit
    throw new Error('offline')
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return

  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return
  if (!url.pathname.startsWith(SCOPE)) return

  if (url.pathname.endsWith('.ics')) return

  if (req.mode === 'navigate') {
    if (url.pathname.includes('setup')) {
      event.respondWith(networkFirst(req))
      return
    }
    event.respondWith(
      networkFirst(req, \`\${SCOPE}index.html\`).catch(async () => {
        const cache = await caches.open(CACHE)
        return (
          (await cache.match(\`\${SCOPE}index.html\`)) ||
          (await cache.match(SCOPE)) ||
          Response.error()
        )
      }),
    )
    return
  }

  if (url.pathname.endsWith('/status.json')) {
    event.respondWith(networkFirst(req))
    return
  }

  event.respondWith(networkFirst(req))
})
`
}
