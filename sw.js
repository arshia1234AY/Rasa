const CACHE_NAME = 'rasa-shell-v61-premium-2';

const BASE = new URL('./', self.location).pathname;

const SHELL = [
  BASE,
  BASE + 'index.html',
  BASE + 'manifest.webmanifest',
  BASE + 'icons/icon-192.png',
  BASE + 'icons/icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys =>
        Promise.all(
          keys
            .filter(key =>
              key.startsWith('rasa-shell-') &&
              key !== CACHE_NAME
            )
            .map(key => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) return;

  if (
    url.pathname.includes('/api/') ||
    url.pathname.includes('/exec') ||
    url.pathname.includes('/workers/')
  ) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);

      try {
        const fresh = await fetch(request);

        if (fresh && fresh.ok) {
          cache.put(request, fresh.clone());
        }

        return fresh;
      } catch (error) {
        return (
          await cache.match(request) ||
          await cache.match(BASE + 'index.html') ||
          Response.error()
        );
      }
    })());

    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);

    if (cached) return cached;

    try {
      const fresh = await fetch(request);

      if (fresh && fresh.ok && fresh.type === 'basic') {
        cache.put(request, fresh.clone());
      }

      return fresh;
    } catch (error) {
      return cached || Response.error();
    }
  })());
});
