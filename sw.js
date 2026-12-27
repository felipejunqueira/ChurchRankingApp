const CACHE_NAME = 'pontos-es-v57';

// Core files only — fonts load from network (or cache if already fetched)
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './favicon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './css/base.css',
  './css/components.css',
  './css/ranking.css',
  './css/debates.css',
  './js/data.js',
  './js/db.js',
  './js/debates.js',
  './js/ui.js',
  './js/app.js'
];

const STATIC_ASSET_RE = /\.(?:png|svg|ico|webp)$/i;
const FONT_ORIGINS = new Set([
  'https://fonts.googleapis.com',
  'https://fonts.gstatic.com'
]);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(
        CORE_ASSETS.map((asset) => new Request(asset, { cache: 'reload' }))
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);

  if (url.origin === location.origin) {
    if (STATIC_ASSET_RE.test(url.pathname)) {
      event.respondWith(
        caches.open(CACHE_NAME).then((cache) =>
          cache.match(event.request).then((cached) => {
            const networkFetch = fetch(event.request).then((response) => {
              if (response && response.ok) {
                cache.put(event.request, response.clone());
              }
              return response;
            }).catch(() => cached || Response.error());
            return cached || networkFetch;
          })
        )
      );
      return;
    }

    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        fetch(event.request, { cache: 'no-cache' })
          .then((response) => {
            if (response && response.ok) {
              cache.put(event.request, response.clone());
            }
            return response;
          })
          .catch(async () => {
            const cached = await cache.match(event.request);
            if (cached) return cached;
            if (event.request.mode === 'navigate') {
              return cache.match('./index.html');
            }
            return Response.error();
          })
      )
    );
    return;
  }

  if (FONT_ORIGINS.has(url.origin)) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(event.request).then((cached) => {
          const networkFetch = fetch(event.request)
            .then((response) => {
              if (response && response.ok) {
                cache.put(event.request, response.clone());
              }
              return response;
            })
            .catch(() => cached || Response.error());
          return cached || networkFetch;
        })
      )
    );
  }
});
