// ─── Service Worker PWA — Misión Gota - EPAS ───
// Estrategia Network-First con respaldo offline:
// - Cuando hay conexión, siempre trae la versión más reciente del sitio y actualiza el caché.
// - Cuando la tablet o celular queda sin conexión (ej. en una escuela o evento), sirve la app desde el caché.
// - Las llamadas a Supabase u otros orígenes externos nunca se interceptan.

const CACHE_NAME = 'mision-gota-epas-pwa-v2';
const PRECACHE_ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/favicon.ico',
  '/favicon-64x64.png',
  '/icon-192.png',
  '/icon-512.png',
  '/icon-maskable-512.png',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/pwa-maskable-512x512.png',
  '/apple-touch-icon.png',
  '/assets/sounds/correct.mp3',
  '/assets/sounds/incorrect.mp3',
  '/assets/sounds/tick.ogg',
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_ASSETS).catch(() => {}))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((oldKey) => caches.delete(oldKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Solo cachear recursos del mismo origen (no interceptar APIs de Supabase ni fuentes remotas)
  if (url.origin !== self.location.origin) return;

  const fetchOpts = request.mode === 'navigate' ? { cache: 'no-cache' } : undefined;

  event.respondWith(
    fetch(request, fetchOpts)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const copy = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return networkResponse;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        if (request.mode === 'navigate') {
          return caches.match('/index.html');
        }
        throw new Error('Offline resource unavailable');
      })
  );
});
