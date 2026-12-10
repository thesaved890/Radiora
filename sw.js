// Radiora • Service Worker v6.1
// Fast App Shell Cache + Lazy On-Demand Logo Caching (Never blocks 1st load!)

const CACHE_NAME = 'radiora-v6.1';
const PRECACHE_ASSETS = [
  './',
  './index.html',
  './style.css',
  './translations.js',
  './search-directory.js',
  './app.js',
  './manifest.json',
  './privacy.html',
  './terms.html',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable.png',
  './apple-touch-icon.png',
  './favicon.png'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[Radiora SW] Precaching lightweight app shell');
      return cache.addAll(PRECACHE_ASSETS);
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            console.log('[Radiora SW] Removing outdated cache:', key);
            return caches.delete(key);
          }
          return null;
        })
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);

  if (req.method !== 'GET' || !req.url.startsWith('http')) {
    return;
  }

  // Never intercept /validation-key.txt or /api/* (Edge CDN & server no-store headers govern these)
  if (url.pathname === '/validation-key.txt' || url.pathname.startsWith('/api/')) {
    return;
  }

  // Never intercept live audio streams
  if (
    req.destination === 'audio' ||
    url.pathname.endsWith('.mp3') ||
    url.pathname.endsWith('.m3u8') ||
    url.pathname.endsWith('.aac') ||
    url.pathname.includes('/stream') ||
    url.pathname.includes('/live') ||
    url.searchParams.has('stream')
  ) {
    return;
  }

  // Station logos: Cache-First with background refresh (instant UI, zero 600-file precache penalty)
  if (url.pathname.includes('/assets/logos/')) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const networkFetch = fetch(req).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const copy = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return networkResponse;
        }).catch(() => cached);
        return cached || networkFetch;
      })
    );
    return;
  }

  // External radio directory lookups: network-first
  if (url.hostname.includes('radio-browser.info') || url.hostname.includes('gstatic.com')) {
    event.respondWith(fetch(req).catch(() => caches.match(req)));
    return;
  }

  // App shell files: Network-First with cache fallback
  event.respondWith(
    fetch(req)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200 && url.origin === self.location.origin) {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, responseToCache));
        }
        return networkResponse;
      })
      .catch(() =>
        caches.match(req).then((cachedResponse) => {
          if (cachedResponse) return cachedResponse;
          if (req.mode === 'navigate') return caches.match('./index.html');
          return undefined;
        })
      )
  );
});
