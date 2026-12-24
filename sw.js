/* ============================================================================
   NoxAlgo PWA Service Worker — Fast Offline Shell + Always-Fresh Updates
   ============================================================================ */
const CACHE_NAME = 'noxalgo-pwa-v12-12';
const CORE_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './engine.js',
  './chart.js',
  './app.js',
  './firebase-config.js',
  './riya-bridge.js',
  './nox-cursor-ai.js',
  './35314.png',
  './favicon.png',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Never cache external APIs (Firebase, Binance, TwelveData, ForexFactory, GitHub, CDNs)
  if (url.origin !== self.location.origin) return;

  // Network-first with cache fallback so Cloudflare Pages updates show up immediately
  event.respondWith(
    fetch(req)
      .then((resp) => {
        if (resp && resp.status === 200 && resp.type === 'basic') {
          const clone = resp.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
        }
        return resp;
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html')))
  );
});
