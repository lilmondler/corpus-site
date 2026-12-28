/* Corpus terrain : l'application s'ouvre sans réseau. Aucune donnée n'est envoyée. */
'use strict';
const CACHE = 'corpus-terrain-0.2.3';
const ASSETS = [
  './', 'index.html', 'app.css?v=0.2.3', 'app.js?v=0.2.3', 'manifest.json',
  'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', '../img/terrain/qr.svg',
  '../fonts/onest-latin-wght-normal.woff2', '../fonts/onest-cyrillic-wght-normal.woff2',
  '../fonts/ibm-plex-mono-latin-500-normal.woff2', '../fonts/ibm-plex-mono-cyrillic-500-normal.woff2'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('corpus-terrain-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.open(CACHE).then((c) => c.match(req, {ignoreSearch: req.mode === 'navigate'}).then((hit) => {
      if (hit) return hit;
      return fetch(req).catch(() => (req.mode === 'navigate' ? c.match('index.html') : Response.error()));
    }))
  );
});
