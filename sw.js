/* Guardia Reclamos: actualización inmediata y limpieza de cachés anteriores */
const CACHE = 'guardia-26';
const ARCHIVOS = ['./', 'index.html', 'style.css', 'script.js', 'firebase-config.js', 'manifest.json', 'icon-192.png', 'version.json'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting())));
self.addEventListener('message', e => {
  if (e.data && e.data.tipo === 'ACTIVAR_ACTUALIZACION') self.skipWaiting();
});
self.addEventListener('activate', e => e.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter(k => k.startsWith('guardia-') && k !== CACHE).map(k => caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || (u.origin !== location.origin && u.hostname !== 'www.gstatic.com')) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok && e.request.method === 'GET') { const copia = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copia)); }
    return r;
  }).catch(() => caches.match(e.request)));
});
