/* 顺路 · 校园代拿 / 代拿员双端 —— 轻量离线缓存 */
const CACHE = 'shunlu-v3.0.0';
const ASSETS = [
  './index.html',
  './runner.html',
  './admin.html',
  './manifest.webmanifest',
  './manifest-runner.webmanifest',
  './assets/icon.svg',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/icon-maskable-512.png',
  './assets/css/style.css',
  './assets/css/runner.css',
  './assets/css/admin.css',
  './assets/js/data.js',
  './assets/js/network.js',
  './assets/js/store.js',
  './assets/js/ui.js',
  './assets/js/support-store.js',
  './assets/js/runner-applications.js',
  './assets/js/app.js',
  './assets/js/accounts.js',
  './assets/js/runner-store.js',
  './assets/js/runner.js',
  './assets/js/admin.js',
  './docs/preview.jpg',
  './docs/preview-admin.jpg',
  './docs/preview-mobile.jpg',
  './docs/preview-support.jpg'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  if (req.mode === 'navigate') {
    const fallback = req.url.indexOf('runner.html') > -1
      ? './runner.html'
      : req.url.indexOf('admin.html') > -1 ? './admin.html' : './index.html';
    event.respondWith(
      fetch(req).catch(() => caches.match(fallback))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(hit => {
      if (hit) return hit;
      return fetch(req).then(res => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then(cache => cache.put(req, copy));
        }
        return res;
      }).catch(() => caches.match('./index.html'));
    })
  );
});
