// Nebula Cloud service worker: offline app shell + Google Drive streaming with auth + Range support
const C='nebula-v3',SHELL=['./','index.html','manifest.json','icon-192.png','icon-512.png'];
let token = '';
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(SHELL)).catch(()=>{})); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data && e.data.token) token = e.data.token; });

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), m = u.pathname.match(/\/stream\/([\w-]+)$/);
  if (m) return e.respondWith((async () => {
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
  if (e.request.method === 'GET' && u.origin === location.origin) e.respondWith(
    fetch(e.request).then(r => { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); return r; })
      .catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
});
