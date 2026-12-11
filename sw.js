// Hors ligne : réseau d'abord, cache en secours (même principe que Geoquiz).
// Tout nouveau fichier de l'appli doit être ajouté à CORE (vérifié par tools/check.mjs).
const CACHE = 'envelop-v20';
const CORE = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/styles.css',
  'js/app.js',
  'js/bascule.js',
  'js/calc.js',
  'js/crypto.js',
  'js/stats.js',
  'js/store.js',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((cles) => Promise.all(cles.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(
    // no-cache : toujours redemander au serveur (sans attendre l'expiration du cache du navigateur),
    // pour qu'une mise à jour arrive dès la réouverture.
    fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' })
      .then((rep) => {
        const copie = rep.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copie));
        return rep;
      })
      .catch(() => caches.match(e.request).then((r) => r || caches.match('index.html'))),
  );
});
