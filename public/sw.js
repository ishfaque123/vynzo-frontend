const CACHE_NAME = 'frianzo-shell-v5';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.add('/'))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith('frianzo-shell-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request, { cache: 'no-store' })
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            event.waitUntil(
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
            );
          }
          return response;
        })
        .catch(() => caches.match(request).then((cached) => {
          // Only serve cached page for its exact URL - never serve '/' for other pages
          // (that caused feed HTML to show on dashboard URL)
          if (cached) return cached;
          // For root, serve cached shell; for other pages, let browser show offline
          if (url.pathname === '/') return caches.match('/');
          throw new Error('offline');
        }))
    );
    return;
  }

  if (request.destination === 'script' || request.destination === 'style' || request.destination === 'font') {
    // Network-first (2026-12-14): cache-first here pinned the Android
    // WebView to a stale shell — old feed code kept handling every
    // pull-to-refresh long after deploys, so reload fixes never
    // reached the app. Hashed chunks are immutable, so network-first
    // only costs a fetch; the cache remains the offline fallback.
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            event.waitUntil(
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
            );
            return response;
          }
          // A deploy replaces hashed chunk files, so an already-open
          // tab can ask for a chunk that now 404s. Hashed chunks are
          // immutable: if this exact file is still in cache, serve it
          // instead of the error (2026-12-22 white-screen fix).
          // CACHE_NAME is deliberately NOT bumped for this change, so
          // the activate handler does not delete those cached chunks.
          return caches.match(request).then((cached) => cached || response);
        })
        .catch(() => caches.match(request).then((cached) => {
          if (cached) return cached;
          throw new Error('offline');
        }))
    );
  }
});
