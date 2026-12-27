/* Offline copy for the Aarah map.
   Answers requests for files of this folder from the browser cache first,
   refreshes the cached copy whenever the server can be reached,
   and tells the open page to reload when the refreshed copy differs. */
const CACHE = 'aarah-map-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', event => {
  const req = event.request;
  // Satellite tiles and fonts live on other hosts: leave those to the network.
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, {ignoreSearch: true});
    const before = hit && req.mode === 'navigate' ? hit.clone() : null;   // kept to compare with the fresh copy
    const fresh = fetch(req).then(async res => {
      if (res.status !== 200) return res;
      const after = before ? res.clone() : null;
      await cache.put(req, res.clone());
      if (before && await before.text() !== await after.text()) {
        const pages = await self.clients.matchAll({type: 'window'});
        pages.forEach(page => page.postMessage({type: 'aarah-updated'}));
      }
      return res;
    });
    if (hit) {
      event.waitUntil(fresh.catch(() => {}));   // update in the background; ignore "server is off"
      return hit;
    }
    return fresh;
  })());
});
