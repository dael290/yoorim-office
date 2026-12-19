/* 유림 오피스 서비스워커 — 앱 껍질 오프라인 캐시 */
const CACHE = 'yoorim-office-v31';
const SHELL = [
  './',
  './index.html',
  './icon-512.png',
  './icon-192.png',
  './apple-touch-icon.png',
  './hero-yoorim.png',
  './manifest.json',
  './data.enc.json',
  './assets/floor-5f.png',
  './assets/floor-4f.png',
  './assets/floor-3f.png',
  './assets/floor-2f.png',
  './assets/floor-1f.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(SHELL).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const isDoc = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('index.html');
  const isData = url.pathname.endsWith('data.enc.json');

  if (isData) {
    // 암호화 데이터는 항상 네트워크에서 새로 (오염된 캐시 방지)
    event.respondWith(fetch(req, { cache: 'no-store' }).catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || Response.error())));
    return;
  }

  if (isDoc) {
    // 문서·암호화 데이터는 네트워크 우선(갱신 즉시 반영) → 오프라인이면 캐시
    const key = isData ? './data.enc.json' : './index.html';
    event.respondWith(
      fetch(req, { cache: 'no-store' })
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(key, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(key).then((hit) => hit || caches.match('./index.html')))
    );
    return;
  }

  // 나머지는 캐시 우선 → 없으면 네트워크 후 캐시
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      });
    })
  );
});
