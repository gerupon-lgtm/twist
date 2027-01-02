// Network only: no CacheStorage, no offline fallback, no retained game files.
// Songs are large and keep their name, so the browser's ordinary cache may hold them.
self.addEventListener('install',event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event => {
  if (event.request.method === 'GET' && new URL(event.request.url).origin === self.location.origin && !/\/songs\/[^/]+\.mp3$/i.test(new URL(event.request.url).pathname)) {
    event.respondWith(fetch(event.request,{cache:'no-store'}));
  }
});
