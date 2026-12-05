// Offline-Hülle der Einkaufs-App: Seite, Manifest und Icons liegen im Handy-Cache
const C = 'einkauf-v1';
const SHELL = ['/einkauf/', '/einkauf/icon-192.png', '/einkauf/icon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(C).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== C).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || !u.pathname.startsWith('/einkauf/')) return;
  if (u.pathname === '/einkauf/api' || u.pathname === '/einkauf/events') return; // Daten nie aus dem Cache
  // Seite: erst Netz (max. 2,5 s), sonst Cache → startet auch ohne WLAN
  if (e.request.mode === 'navigate' || u.pathname === '/einkauf/' || u.pathname === '/einkauf/manifest.json') {
    e.respondWith((async () => {
      const cache = await caches.open(C);
      try {
        const net = await Promise.race([fetch(e.request), new Promise((_, rej) => setTimeout(() => rej(new Error('langsam')), 2500))]);
        if (net.ok) cache.put(u.pathname === '/einkauf/manifest.json' ? e.request : '/einkauf/', net.clone());
        return net;
      } catch (_) {
        return (await cache.match(u.pathname === '/einkauf/manifest.json' ? e.request : '/einkauf/', { ignoreSearch: true })) || new Response('Offline', { status: 503 });
      }
    })());
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r || fetch(e.request)));
});
