/* sw.js — كاش التطبيق: الملفات الأساسية بتتخزن مرة واحدة، والمحتوى بييجي من طبقة البيانات */
const V = 'tott-v1';
const SHELL = [
  './', './index.html', './manifest.webmanifest',
  './assets/styles.css', './assets/app.js', './assets/data.js',
  './assets/logo.jpg', './assets/fonts/almarai-400.woff2', './assets/fonts/almarai-700.woff2',
  './icons/icon-192.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== V).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      const net = fetch(req).then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(V).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
