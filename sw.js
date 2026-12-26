// Nebula Cloud service worker: offline app shell + Google Drive streaming with auth + Range support
const C='nebula-v7',SHELL=['./','index.html','manifest.json','icon-192.png','icon-512.png'];
let token = '';
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(SHELL)).catch(()=>{})); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('nebula-v') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data && e.data.token) token = e.data.token; });

self.addEventListener('fetch', e => {
  if (e.request.method === 'POST' && new URL(e.request.url).pathname.endsWith('/share-target')) return e.respondWith((async () => {
    const fs = (await e.request.formData()).getAll('files'), c = await caches.open('nebula-share');
    await Promise.all(fs.map((f, i) => c.put(new URL('shared/' + i, self.registration.scope).href, new Response(f, { headers: { 'Content-Type': f.type, 'X-Name': encodeURIComponent(f.name) } }))));
    return Response.redirect('./?shared=' + fs.length, 303);
  })());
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
    const r = await fetch('https://www.googleapis.com/drive/v3/files/' + m[1] + '?alt=media', { headers: h });
    return r.status === 200 || r.headers.get('content-range') ? new Response(r.body, { status: r.status, headers: r.headers }) : r;
  })());
  if (e.request.method === 'GET' && u.origin === location.origin) e.respondWith(
    fetch(e.request).then(r => { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); return r; })
      .catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
});
