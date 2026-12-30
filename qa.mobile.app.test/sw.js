/* Corpus terrain : l'application s'ouvre sans réseau. Aucune donnée n'est envoyée. */
'use strict';
/* Canal « qa » (copie d'essai à une autre adresse du même domaine, enregistrée par « sw.js?channel=qa ») : son cache porte un
   autre nom, et chaque version ne nettoie que ses propres anciens caches. Le préfixe « qa- » est devant : la version 0.2.4
   du carnet principal efface tout ce qui commence par « corpus-terrain- ». */
const QA = new URL(self.location.href).searchParams.get('channel') === 'qa';
const CACHE = (QA ? 'qa-' : '') + 'corpus-terrain-0.3.5';
const mine = (k) => (QA ? k.startsWith('qa-corpus-terrain-') : k.startsWith('corpus-terrain-') && !k.startsWith('corpus-terrain-qa-'));
const ASSETS = [
  './', 'index.html', 'app.css?v=0.3.5', 'app.js?v=0.3.5', 'manifest.json',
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
      .then((keys) => Promise.all(keys.filter((k) => mine(k) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* Le téléphone peut effacer le cache (iPhone : place insuffisante, panne du système). Alors :
   1) avec du réseau, chaque fichier de l'application est remis dans le cache dès qu'il est relu ;
   2) sans réseau, on affiche une page claire, jamais une réponse vide (« Returned response is null »). */
const PATHS = new Set(ASSETS.map((a) => new URL(a, self.location.href).pathname));

function offlinePage() {
  const line = (lang, title, text, again) => '<section lang="' + lang + '"><h1>' + title + '</h1><p>' + text + '</p><p><a href="./">' + again + '</a></p></section>';
  return new Response('<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Corpus terrain</title>' +
    '<style>:root{color-scheme:light dark}body{font:17px/1.5 system-ui,sans-serif;max-width:34rem;margin:0 auto;padding:4rem 1.25rem}h1{font-size:1.2rem;margin:2rem 0 .25rem}p{margin:.25rem 0}a{display:inline-block;padding:.65rem 0;color:inherit}</style></head><body>' +
    line('fr', 'Pas de connexion', 'Le carnet doit se recharger une fois avec du réseau. N’effacez pas l’icône ni les données du site : vos notes y sont rangées.', 'Réessayer') +
    line('en', 'No connection', 'The notebook needs to reload once with a connection. Do not delete the icon or the site data: your notes are kept there.', 'Try again') +
    line('ru', 'Нет соединения', 'Блокноту нужно один раз загрузиться с интернетом. Не удаляйте значок и данные сайта: заметки хранятся там.', 'Попробовать снова') +
    '</body></html>', {status: 503, headers: {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store'}});
}

/* Un fichier n'entre dans le cache que s'il est bien ce qu'on attend : le bon type, et pour la page, celle du carnet.
   Une page d'attente de l'hébergeur ou d'un proxy, servie avec le code 200, n'y entre jamais. */
const KINDS = {js: 'javascript', css: 'text/css', json: 'json', png: 'image/png', svg: 'image/svg', woff2: 'font'};
async function sound(asset, res) {
  if (!res || !res.ok || res.redirected) return false;
  const type = (res.headers.get('Content-Type') || '').toLowerCase();
  const ext = (new URL(asset, self.location.href).pathname.match(/\.([a-z0-9]+)$/) || [])[1] || 'html';
  if (ext !== 'html') return KINDS[ext] === 'font' ? /font|octet-stream/.test(type) : type.includes(KINDS[ext] || '\u0000');
  if (!type.includes('text/html')) return false;
  const text = await res.clone().text();
  return text.includes('app.js?v=') && text.includes('Corpus terrain');
}
/* Le cache a été vidé : dès qu'il y a du réseau, tout ce qui manque y revient, une fois, sous ses propres adresses. */
let refilling = null;
function refill() {
  if (refilling) return refilling;
  refilling = (async () => {
    const cache = await caches.open(CACHE);
    for (const asset of ASSETS) {
      try {
        if (await cache.match(asset)) continue;
        const res = await fetch(new Request(asset, {cache: 'reload'}));
        if (await sound(asset, res)) await cache.put(asset, res);
      } catch (e) { /* pas de réseau ou pas de place : au prochain passage */ }
    }
  })().then(() => { refilling = null; }, () => { refilling = null; });
  return refilling;
}

async function answer(event) {
  const req = event.request;
  const nav = req.mode === 'navigate';
  let cache = null;
  try {
    cache = await caches.open(CACHE);
    const hit = await cache.match(req, {ignoreSearch: nav});
    if (hit) return hit;
  } catch (e) { /* cache illisible : on passe par le réseau */ }
  let res = null;
  try { res = await fetch(req); } catch (e) { res = null; }
  if (res) {
    try { if (res.ok && PATHS.has(new URL(req.url).pathname)) event.waitUntil(refill()); } catch (e) { /* la réponse part quand même */ }
    return res;
  }
  if (!nav) return Response.error();
  let page = null;
  try { page = cache && (await cache.match('index.html') || await cache.match('./')); } catch (e) { page = null; }
  return page || offlinePage();
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(answer(event));
});
