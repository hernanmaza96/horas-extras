/* Guardia Reclamos: instalación y activación confiable */
const CACHE = 'guardia-31';
const ARCHIVOS = ['./', 'index.html', 'style.css', 'script.js', 'firebase-config.js', 'manifest.json', 'version.json'];
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(ARCHIVOS);
    await self.skipWaiting();
  })());
});
self.addEventListener('message', event => {
  if (event.data && event.data.tipo === 'ACTIVAR_ACTUALIZACION') self.skipWaiting();
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('guardia-') && key !== CACHE).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || (url.origin !== self.location.origin && url.hostname !== 'www.gstatic.com')) return;
  if (url.origin === self.location.origin && url.pathname.endsWith('/version.json')) {
    event.respondWith(fetch(request, { cache: 'no-store' }));
    return;
  }
  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      if (response && response.ok) {
        const copy = response.clone();
        caches.open(CACHE).then(cache => cache.put(request, copy)).catch(() => {});
      }
      return response;
    } catch (error) {
      const cached = await caches.match(request);
      if (cached) return cached;
      throw error;
    }
  })());
});
