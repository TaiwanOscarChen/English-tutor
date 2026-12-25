// FSE Semiconductor English PWA Service Worker
// Version-bumped Network-First strategy: auto-deletes all stale caches on upgrade
const SW_CACHE_VERSION = 'v26';
const STATIC_CACHE_NAME = `fse-semiconductor-static-${SW_CACHE_VERSION}`;
const RUNTIME_CACHE_NAME = `fse-semiconductor-runtime-${SW_CACHE_VERSION}`;
const MAX_RUNTIME_CACHE_ENTRIES = 120;

const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon.svg',
  '/favicon.svg',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/pwa-maskable-512x512.png',
  '/apple-touch-icon.png'
];

async function trimRuntimeCache(cacheName, maxEntries) {
  try {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    if (keys.length > maxEntries) {
      const overflowCount = keys.length - maxEntries;
      for (let i = 0; i < overflowCount; i++) {
        await cache.delete(keys[i]);
      }
    }
  } catch {
    // Ignore cache trim errors
  }
}

// Install Event - Precache App Shell and activate immediately
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch((err) => {
        console.warn('[SW] Precache partial error (ignored):', err);
      });
    })
  );
  self.skipWaiting();
});

// Activate Event - Auto-delete all previous version caches immediately
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== STATIC_CACHE_NAME && key !== RUNTIME_CACHE_NAME) {
            return caches.delete(key);
          }
          return Promise.resolve(false);
        })
      );
    })
  );
  self.clients.claim();
});

// Support client control messages (force activate / manual clear caches preserving localStorage)
self.addEventListener('message', (event) => {
  if (!event.data || typeof event.data !== 'object') return;
  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  } else if (event.data.type === 'CLEAR_CACHES') {
    event.waitUntil(
      caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
    );
  }
});

// Fetch Event - Strict Network-First for HTML, API, and static assets (fallback to cache offline)
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Skip non-GET requests, external protocols, or Vite dev/HMR endpoints
  if (
    event.request.method !== 'GET' ||
    !url.protocol.startsWith('http') ||
    url.pathname.startsWith('/@vite') ||
    url.pathname.startsWith('/@react-refresh') ||
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/node_modules/')
  ) {
    return;
  }

  // API Requests: Network First, fallback to cached GET response or structured offline JSON
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      (async () => {
        try {
          const networkResponse = await fetch(event.request);
          return networkResponse;
        } catch {
          const cached = await caches.match(event.request);
          if (cached) return cached;
          return new Response(
            JSON.stringify({
              offline: true,
              message: '無塵室離線保護中，請查閱離線晶圓知識庫'
            }),
            {
              status: 503,
              headers: { 'Content-Type': 'application/json' }
            }
          );
        }
      })()
    );
    return;
  }

  // HTML Navigation Requests: Network First (prevents stale chunk hashes after upgrades) with offline fallback
  if (event.request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const networkResponse = await fetch(event.request);
          if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
            const cache = await caches.open(STATIC_CACHE_NAME);
            cache.put('/index.html', networkResponse.clone()).catch(() => {});
          }
          return networkResponse;
        } catch {
          return (
            (await caches.match(event.request)) ||
            (await caches.match('/index.html')) ||
            (await caches.match('/')) ||
            new Response(
              '<!DOCTYPE html><html lang="zh-TW"><head><meta charset="UTF-8"><title>離線模式</title></head><body style="background:#0B0F19;color:#F8FAFC;font-family:sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0"><div style="text-align:center;padding:24px"><h1>目前處於離線狀態</h1><p>請檢查網路連線後重新整理頁面。</p></div></body></html>',
              {
                status: 503,
                headers: { 'Content-Type': 'text/html; charset=utf-8' }
              }
            )
          );
        }
      })()
    );
    return;
  }

  // Static & Runtime Assets: Network-First (always loads latest JS/CSS when online, instant offline fallback)
  event.respondWith(
    (async () => {
      try {
        const networkResponse = await fetch(event.request);
        const contentType = networkResponse.headers.get('content-type') || '';
        const isCodeAsset =
          url.pathname.startsWith('/assets/') ||
          /\.(?:js|mjs|css)$/i.test(url.pathname);
        const isValidAssetResponse =
          networkResponse &&
          networkResponse.status === 200 &&
          networkResponse.type === 'basic' &&
          (!isCodeAsset || !contentType.includes('text/html'));
        if (isValidAssetResponse) {
          const responseToCache = networkResponse.clone();
          const cache = await caches.open(RUNTIME_CACHE_NAME);
          cache.put(event.request, responseToCache).catch(() => {});
          trimRuntimeCache(RUNTIME_CACHE_NAME, MAX_RUNTIME_CACHE_ENTRIES);
        }
        return networkResponse;
      } catch {
        const cachedResponse = await caches.match(event.request);
        if (cachedResponse) return cachedResponse;
        return new Response('', { status: 504, statusText: 'Offline' });
      }
    })()
  );
});
