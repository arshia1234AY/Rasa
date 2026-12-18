
/* Rasa 8 PWA service worker — scoped to the GitHub Pages /Rasa/ path. */
'use strict';

const CACHE_PREFIX = 'rasa-pwa-';
const CACHE_NAME = CACHE_PREFIX + 'v8';

const BASE_URL = new URL('./', self.registration.scope);
const INDEX_URL = new URL('index.html', BASE_URL).href;

const CORE_URLS = [
  INDEX_URL,
  new URL('manifest.webmanifest', BASE_URL).href,
  new URL('icons/icon-192.png', BASE_URL).href,
  new URL('icons/icon-512.png', BASE_URL).href
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(CORE_URLS);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();

    await Promise.all(
      names
        .filter(name =>
          name.startsWith(CACHE_PREFIX) &&
          name !== CACHE_NAME
        )
        .map(name => caches.delete(name))
    );

    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;

  if (
    req.method !== 'GET' ||
    (req.mode === 'navigate' && req.headers.has('range'))
  ) {
    return;
  }

  const url = new URL(req.url);

  if (
    url.origin !== self.location.origin ||
    !url.pathname.startsWith(BASE_URL.pathname)
  ) {
    return;
  }

  // Navigation: network-first, cache fallback
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(req);

        if (response && response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(INDEX_URL, response.clone());
        }

        return response;
      } catch (_) {
        return (await caches.match(INDEX_URL)) || Response.error();
      }
    })());

    return;
  }

  // Core PWA files: network-first, cache fallback
  const core =
    url.pathname.endsWith('/manifest.webmanifest') ||
    /\/icons\/icon-(192|512)\.png$/.test(url.pathname);

  if (core) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);

      try {
        const response = await fetch(req);

        if (response && response.ok) {
          await cache.put(req, response.clone());
        }

        return response;
      } catch (_) {
        return (await cache.match(req)) || Response.error();
      }
    })());

    return;
  }

  // Same-origin static resources: cache-first
  // API and third-party requests are not cached.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(req);

    if (cached) return cached;

    try {
      const response = await fetch(req);

      if (
        response &&
        response.ok &&
        response.type === 'basic'
      ) {
        await cache.put(req, response.clone());
      }

      return response;
    } catch (_) {
      return Response.error();
    }
  })());
});
