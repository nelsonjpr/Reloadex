/* Reloadex service worker — 100% offline (APK/PWA) */
const VERSION = 'reloadex-v1.2.7-cache1'; // subir con cada release para invalidar la caché
// Precarga mínimo: el logo grande y los iconos pesados se descargan bajo
// demanda (o ya están en el APK), no bloquean el primer render.
const CORE = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/logo-ui.png',
  '/favicon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Todo lo que usa la app está empaquetado localmente: cache-first.
  // Incluye JS/CSS, fuentes woff2, JSON, sprites GIF, iconos PNG y gritos MP3.
  const isLocalAsset = /\.(gif|png|jpg|jpeg|webp|svg|ico|wav|mp3|ogg|js|css|json|woff2?|webmanifest)(\?|$)/.test(url.pathname);
  if (isLocalAsset) {
    const isJsonAsset = /\.json$/.test(url.pathname);
    event.respondWith(
      caches.open(VERSION).then((cache) =>
        cache.match(request).then(async (cached) => {
          const cachedType = cached?.headers.get('content-type') || '';
          const cachedIsHtml = /\btext\/html\b/i.test(cachedType);
          if (cached && !cachedIsHtml && (!isJsonAsset || /\bjson\b/i.test(cachedType))) return cached;
          if (cached) await cache.delete(request);
          return fetch(request).then((res) => {
            const contentType = res.headers.get('content-type') || '';
            const responseIsHtml = /\btext\/html\b/i.test(contentType);
            if (res.ok && !responseIsHtml && (!isJsonAsset || /\bjson\b/i.test(contentType))) {
              cache.put(request, res.clone());
            }
            return res;
          })
        })
      )
    );
    return;
  }

  // Navegación: red primero si hay PWA servida, con fallback al app shell.
  event.respondWith(
    fetch(request).catch(() => caches.match('/index.html').then((r) => r || caches.match('/')))
  );
});
