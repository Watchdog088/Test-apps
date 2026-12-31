/**
 * LynkApp Service Worker
 *
 * Strategies:
 *  - Navigation (HTML / index.html) → Network-First (prevents stale deploys), fallback to cached shell
 *  - Static hashed assets (JS/CSS/fonts/icons) → Cache-First
 *  - Firebase / Firestore / Auth / API calls → Pass-through to network (never intercept real-time streams)
 *  - Product/media photos → Stale-While-Revalidate
 */

const CACHE_VERSION  = 'lynkapp-v22';
const SHELL_CACHE    = `${CACHE_VERSION}-shell`;
const DATA_CACHE     = `${CACHE_VERSION}-data`;
const PHOTO_CACHE    = `${CACHE_VERSION}-photos`;

const SHELL_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/lynk-icon.svg',
];

// ── Install: pre-cache the shell ─────────────────────────────
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

// ── Activate: delete stale caches (including old connecthub-* caches) ──
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => (k.startsWith('connecthub-') || k.startsWith('lynkapp-')) && k !== SHELL_CACHE && k !== DATA_CACHE && k !== PHOTO_CACHE)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

// ── Fetch: routing strategy ───────────────────────────────────
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // 1. Skip non-GET, extensions, and Firebase/Firestore/Auth/API traffic
  if (request.method !== 'GET') return;
  if (url.protocol === 'chrome-extension:') return;
  if (
    url.hostname.includes('firestore.googleapis.com') ||
    url.hostname.includes('firebase') ||
    url.hostname.includes('identitytoolkit.googleapis.com') ||
    url.hostname.includes('securetoken.googleapis.com') ||
    url.hostname.includes('api.lynkapp.net') ||
    url.hostname.includes('stripe.com') ||
    url.hostname.includes('googlesyndication.com')
  ) {
    return;
  }

  // 2. Product photos → Stale-While-Revalidate
  if (url.hostname === 'picsum.photos') {
    event.respondWith(staleWhileRevalidate(PHOTO_CACHE, request));
    return;
  }

  // 3. App shell navigation (HTML) → Network-First so deploys apply immediately
  if (request.mode === 'navigate') {
    event.respondWith(networkFirstNavigation(request));
    return;
  }

  // 4. Same-origin static assets (hashed JS/CSS/fonts/icons) → Cache-First
  if (
    url.origin === self.location.origin &&
    url.pathname.match(/\.(js|css|woff2?|ttf|otf|svg|png|jpg|jpeg|ico|webp)$/)
  ) {
    event.respondWith(cacheFirst(SHELL_CACHE, request));
    return;
  }
});

// ── Strategy helpers ──────────────────────────────────────────

async function networkFirstNavigation(request) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(SHELL_CACHE);
      cache.put('/index.html', response.clone());
    }
    return response;
  } catch {
    const cached = await caches.match('/index.html');
    return cached || new Response('Offline', { status: 503 });
  }
}

async function cacheFirst(cacheName, request) {
  const cached = await caches.match(request);
  if (cached) {
    const cachedCt = (cached.headers.get('content-type') || '').toLowerCase();
    const isCodeReq = /\.(js|mjs|css)(\?|$)/i.test(request.url);
    if (!isCodeReq || !cachedCt.includes('text/html')) return cached;
  }
  try {
    const response = await fetch(request);
    const ct = (response.headers.get('content-type') || '').toLowerCase();
    const isCodeReq = /\.(js|mjs|css)(\?|$)/i.test(request.url);
    // CRITICAL: Never cache SPA fallback index.html for a deleted hashed JS/CSS chunk!
    if (isCodeReq && ct.includes('text/html')) {
      return new Response('Chunk outdated', { status: 404, statusText: 'Chunk Outdated' });
    }
    if (response.ok) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    return new Response('Offline', { status: 503 });
  }
}

async function staleWhileRevalidate(cacheName, request) {
  const cache  = await caches.open(cacheName);
  const cached = await cache.match(request);
  const fetchPromise = fetch(request).then((response) => {
    if (response.ok) cache.put(request, response.clone());
    return response;
  }).catch(() => null);
  return cached || fetchPromise || new Response('Offline', { status: 503 });
}

// ── Push Notification handler ─────────────────────────────────
self.addEventListener('push', (event) => {
  let data = { title: 'LynkApp', body: 'You have a new notification' };
  try {
    if (event.data) data = event.data.json();
  } catch { /* fallback to default */ }

  event.waitUntil(
    self.registration.showNotification(data.title || 'LynkApp', {
      body: data.body || 'You have a new notification',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-72.png',
      tag: data.tag || 'lynkapp',
      data: { url: data.url || '/feed' },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || '/feed';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.includes(targetUrl) && 'focus' in client) return client.focus();
      }
      if (clients.openWindow) return clients.openWindow(targetUrl);
    })
  );
});
