/* Service worker: membuat aplikasi bisa dibuka tanpa internet.
 * Naikkan VERSION setiap kali mengubah file aplikasi agar HP mengambil versi baru. */
const VERSION = 'ck-v1.12.0';
const FONT_CACHE = 'ck-fonts';
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './js/xlsx-mini.js',
  './js/data.js',
  './js/app.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== FONT_CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  // Font Google: simpan sekali, pakai terus (agar tampilan tetap cantik saat offline)
  if (req.method === 'GET' && /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    e.respondWith(caches.open(FONT_CACHE).then(c => c.match(req).then(hit => hit || fetch(req).then(res => { c.put(req, res.clone()); return res; }))));
    return;
  }
  // Jangan cache panggilan ke Apps Script / domain lain
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  // Network-first: ambil versi terbaru bila online, pakai cache bila offline
  e.respondWith(
    fetch(req)
      .then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('./index.html')))
  );
});
