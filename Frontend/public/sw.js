/* Reloadex service worker — 100% offline (APK/PWA) */
const VERSION = 'reloadex-v1.2.8-cache2'; // cambiar cuando cambie la estrategia o el shell
const CACHE_PREFIX = 'reloadex-v';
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
      // Conserva las dos cachés anteriores: una pestaña abierta con un índice
      // viejo puede pedir chunks con hash viejo después de desplegar una versión.
      .then(async (keys) => {
        const previous = keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== VERSION)
          .sort()
          .reverse();
        await Promise.all(previous.slice(2).map((key) => caches.delete(key)));
      })
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Las rutas de JS/CSS llevan hash. Red primero obtiene la versión publicada;
  // si una pestaña vieja pide un hash retirado, buscamos ese archivo en cachés
  // anteriores antes de devolver el 404 de Vercel.
  const isLocalAsset = /\.(gif|png|jpg|jpeg|webp|svg|ico|wav|mp3|ogg|js|css|json|woff2?|webmanifest)(\?|$)/.test(url.pathname);
  if (isLocalAsset) {
    const isJsonAsset = /\.json$/.test(url.pathname);
    const isHashedCode = /\.(js|css)$/.test(url.pathname);
    event.respondWith(
      (async () => {
        const currentCache = await caches.open(VERSION);
        if (!isHashedCode) {
          const cached = await currentCache.match(request);
          const type = cached?.headers.get('content-type') || '';
          if (cached && !/\btext\/html\b/i.test(type) && (!isJsonAsset || /\bjson\b/i.test(type))) return cached;
        }

        try {
          const response = await fetch(request);
          const type = response.headers.get('content-type') || '';
          const isHtml = /\btext\/html\b/i.test(type);
          if (response.ok && !isHtml && (!isJsonAsset || /\bjson\b/i.test(type))) {
            await currentCache.put(request, response.clone());
            return response;
          }
          if (isHashedCode && response.status === 404) {
            const keys = (await caches.keys()).filter((key) => key.startsWith(CACHE_PREFIX)).sort().reverse();
            for (const key of keys) {
              const cached = await (await caches.open(key)).match(request);
              if (cached && !/\btext\/html\b/i.test(cached.headers.get('content-type') || '')) return cached;
            }
          }
          return response;
        } catch (error) {
          const keys = (await caches.keys()).filter((key) => key.startsWith(CACHE_PREFIX)).sort().reverse();
          for (const key of keys) {
            const cached = await (await caches.open(key)).match(request);
            const type = cached?.headers.get('content-type') || '';
            if (cached && !/\btext\/html\b/i.test(type) && (!isJsonAsset || /\bjson\b/i.test(type))) return cached;
          }
          throw error;
        }
      })()
    );
    return;
  }

  // Navegación: red primero si hay PWA servida, con fallback al app shell.
  event.respondWith(
    fetch(request).catch(() => caches.match('/index.html').then((r) => r || caches.match('/')))
  );
});
