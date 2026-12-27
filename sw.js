// 通信を優先し、つながらないときだけ控えを使う。更新が古いまま残らないようにするため、控えを先に出すことはしない
const C = 'kazami-1', EXT = /^https:\/\/(cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com)\//;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('kazami-') && n !== C).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const q = e.request; if (q.method !== 'GET' || q.headers.has('range')) return; const own = q.url.startsWith(self.registration.scope); if (!own && !EXT.test(q.url)) return;
  e.respondWith(fetch(q).then(r => { if (r.status === 200 && r.type !== 'opaque') { const c = r.clone(); e.waitUntil(caches.open(C).then(o => o.put(q, c)).catch(() => { })); } return r; }).catch(async () => await caches.match(q, { ignoreSearch: own }) || Response.error()));
});
