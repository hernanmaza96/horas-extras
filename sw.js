/* Guardia Reclamos: Service Worker PWA, sin notificaciones manuales de actualización. */
const CACHE = 'guardia-pwa-33';
const ARCHIVOS = ['./','./index.html','./style.css?v=33','./script.js?v=33','./firebase-config.js','./manifest.json'];
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(ARCHIVOS.map(url => new Request(url, {cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('guardia-pwa-') && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request=event.request, url=new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  event.respondWith((async () => {
    try {
      const response=await fetch(request,{cache:'no-store'});
      if(response && response.ok){const cache=await caches.open(CACHE);await cache.put(request,response.clone());}
      return response;
    } catch(error) { const cached=await caches.match(request); if(cached)return cached; throw error; }
  })());
});
