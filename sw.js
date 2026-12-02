// Nebula Cloud service worker: streams Google Drive media with auth + Range support
let token = '';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('message', e => { if (e.data && e.data.token) token = e.data.token; });

self.addEventListener('fetch', e => {
  const m = new URL(e.request.url).pathname.match(/\/stream\/([\w-]+)$/);
  if (!m) return;
  e.respondWith((async () => {
    if (!token) {
      const cs = await self.clients.matchAll();
      cs.forEach(c => c.postMessage('need-token'));
      for (let i = 0; i < 15 && !token; i++) await new Promise(r => setTimeout(r, 100));
    }
    const h = new Headers({ Authorization: 'Bearer ' + token });
    const range = e.request.headers.get('range');
    if (range) h.set('Range', range);
    return fetch('https://www.googleapis.com/drive/v3/files/' + m[1] + '?alt=media', { headers: h });
  })());
});
