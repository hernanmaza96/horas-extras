/* Guardia Reclamos: Service Worker. Primero la red; la copia guardada solo se usa sin conexión. */
const CACHE = 'guardia-app';
const ARCHIVOS = ['./', './index.html', './style.css', './script.js', './firebase-config.js', './manifest.json'];
const clave = url => url.origin + url.pathname; // sin ?v= ni ?act=: una sola copia por archivo

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(ARCHIVOS.map(url => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('guardia') && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.endsWith('/version.json')) return;
  event.respondWith((async () => {
    try {
      const response = await fetch(request, { cache: 'no-store' });
      if (response && response.ok) { const cache = await caches.open(CACHE); await cache.put(clave(url), response.clone()); }
      return response;
    } catch (error) {
      const cached = await caches.match(clave(url));
      if (cached) return cached;
      throw error;
    }
  })());
});