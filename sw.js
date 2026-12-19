// Service worker: precache the whole app for offline use (cache-first, network update in background).
const VERSION = 'ascend-v3.0.0';
const ASSETS = [
  './', 'index.html', 'manifest.webmanifest', 'app.css',
  'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'maskable-512.png',
  'three.module.js', 'three.core.js', 'OrbitControls.js',
  'app.js', 'util.js', 'db.js', 'store.js', 'ui.js', 'charts.js', 'ics.js', 'notify.js', 'three-scenes.js',
  'eng-metrics.js', 'eng-strength.js', 'eng-hoops.js', 'eng-planner.js', 'eng-goals.js', 'eng-live.js', 'eng-game.js', 'eng-weekplan.js',
  'data-exercises.js', 'data-drills.js', 'data-meals.js', 'data-care.js', 'data-school.js', 'data-resources.js', 'data-glow.js',
  'view-shared.js', 'view-today.js', 'view-calendar.js', 'view-train.js', 'view-hoops.js', 'view-study.js',
  'view-care.js', 'view-fuel.js', 'view-goals.js', 'view-progress.js', 'view-coaches.js', 'view-alerts.js',
  'view-library.js', 'view-settings.js', 'view-now.js', 'view-you.js', 'view-season.js', 'view-glow.js', 'view-popups.js', 'view-wins.js',
];

self.addEventListener('install', (e) => {
  // take over right away so an update reaches the phone on the next launch
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', (e) => { if (e.data === 'skipWaiting') self.skipWaiting(); });
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => {
    const net = fetch(req).then((res) => { if (res.ok) caches.open(VERSION).then((c) => c.put(req, res.clone())); return res; }).catch(() => hit || caches.match('index.html'));
    return hit || net;
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then((cs) => (cs[0] ? cs[0].focus() : self.clients.openWindow('./'))));
});
