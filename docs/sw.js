// Keeps the app shell available so Dapple opens quickly and can be installed.
// Only the app's own files are cached; photos and data always come fresh from the server.
const CACHE = 'dapple-v18';
const SHELL = ['./', 'index.html', 'app.js', 'colour.js', 'api.js', 'mock.js', 'config.js', 'manifest.webmanifest', 'icons/icon-192.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // Network first, so updates arrive straight away; fall back to the cache when offline.
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request).then((r) => r || caches.match('index.html'))));
});

// Daily drop alert. The message never names the colour, so the reveal still happens in the app.
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = {}; }
  e.waitUntil(self.registration.showNotification(d.title || "Today's colour is here", {
    body: d.body || 'Tap to reveal it.',
    icon: 'icons/icon-192.png',
    badge: 'icons/icon-192.png',
    tag: 'dapple-drop',
    renotify: true,
    data: { url: './' },
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    const open = list.find((c) => new URL(c.url).origin === location.origin);
    if (open) { open.focus(); open.postMessage('dapple-drop'); return; }
    return self.clients.openWindow('./');
  }));
});
