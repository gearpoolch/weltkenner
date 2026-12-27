const CACHE = 'weltkenner-__VERSION__', FILES = __FILES__;
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('weltkenner-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
// Fotos (gross) werden erst beim Anzeigen gespeichert; ihr Name enthält eine Prüfsumme, sie veralten nicht
const photo = r => caches.open('fotos').then(c => c.match(r).then(hit => hit || fetch(r).then(res => { if (res.ok) c.put(r, res.clone()); return res; })));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  if (new URL(e.request.url).pathname.includes('/fotos/')) return void e.respondWith(photo(e.request));
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
