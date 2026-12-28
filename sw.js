// 신호가 없어도 장부가 열리게 화면 파일을 폰에 저장해 둠. 장부 내용은 여기 저장하지 않음
const C = 'jangbu-v1', OWN = ['./', 'index.html', 'parse.js', 'firebase-config.js', 'lamb.webp', 'icon.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(OWN))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
const save = (q, r) => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(q, k)); } return r; };
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.origin === location.origin) {            // 새 버전을 먼저 받고, 4초 안에 안 되면 저장본
    e.respondWith((async () => {
      const old = await caches.match(e.request, { ignoreSearch: true });
      const net = fetch(e.request).then(r => save(e.request, r));
      if (!old) return net;
      net.catch(() => {});
      return Promise.race([net.catch(() => old), new Promise(r => setTimeout(r, 4000, old))]);
    })());
  } else if ((u.host === 'www.gstatic.com' && u.pathname.startsWith('/firebasejs/')) || /^fonts\.(googleapis|gstatic)\.com$/.test(u.host)) {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(x => save(e.request, x))));
  }
});
