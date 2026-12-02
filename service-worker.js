'use strict';
const VERSION = '20261202.2';
const PREFIX = 'flag-game-i18n:' + self.registration.scope;
const CACHE = PREFIX + ':' + VERSION;
const FILES = ['./', './index.html', ...['neon.css', 'assets.js', 'flags.js', 'i18n.js', 'game.js'].map(file => './' + file + '?v=' + VERSION), './manifest.webmanifest', './manifest-pl.webmanifest', './manifest-en.webmanifest', './manifest.json', './icon-48.png', './icon-180.png', './icon-192.png', './icon-512.png', './maskable-512.png'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key =>
    (key.startsWith(PREFIX) && key !== CACHE) || key.startsWith('flag-game-v2:' + self.registration.scope) || key.startsWith('odgadnij-flage-')
  ).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;
  const scopePath = new URL(self.registration.scope).pathname;
  const relativePath = url.pathname.slice(scopePath.length);
  const isDocument = relativePath === '' || relativePath === 'index.html';
  const resourcePaths = new Set(FILES.map(file => file.slice(2).split('?')[0]).filter(Boolean));
  // Downloads and unrelated routes must never replace the offline HTML shell.
  if (!isDocument && !resourcePaths.has(relativePath)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      // Revalidate online so changed translations cannot be trapped behind old cache entries.
      const response = await fetch(event.request, {cache: 'no-cache'});
      if (!response.ok) throw new Error('Resource unavailable');
      if (isDocument) {
        if (!(response.headers.get('Content-Type') || '').includes('text/html')) throw new Error('Not HTML');
        await cache.put('./index.html', response.clone());
      } else await cache.put(event.request, response.clone());
      return response;
    } catch { return (await cache.match(isDocument ? './index.html' : event.request)) || Response.error(); }
  })());
});
