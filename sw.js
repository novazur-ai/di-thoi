// Service worker : garde l'app (et les fonds de carte déjà vus) disponibles sans réseau.
// Les données du voyage, elles, sont mises en cache par Firestore.
const VERSION = "di-thoi-v25";
const SHELL = [
  "./", "./index.html", "./css/app.css", "./manifest.webmanifest",
  "./js/app.js", "./js/config.js", "./js/store.js", "./js/utils.js", "./js/ui.js", "./js/parts.js",
  "./js/map.js", "./js/photos.js", "./js/views-trip.js", "./js/views-plan.js", "./js/views-money.js", "./js/bible.js", "./js/nav.js", "./js/sheet.js", "./js/voice.js", "./js/presence.js", "./js/geo.js", "./js/places.js", "./js/version.js", "./js/countdown.js", "./js/driver.js", "./js/transit.js", "./js/share.js", "./js/lifecycle.js", "./js/weather.js", "./js/offline.js", "./js/notify.js", "./js/recap.js", "./js/book.js", "./js/wrapped.js", "./js/net.js", "./js/drag.js", "./js/search.js", "./js/backup.js", "./js/guide.js", "./js/inbox.js", "./js/hotel.js", "./js/hotels-cmp.js",
  "./icons/icon-192.png", "./icons/icon-512.png",
  "./vendor/leaflet/leaflet.js", "./vendor/leaflet/leaflet.css", "./vendor/leaflet/images/marker-icon.png", "./vendor/leaflet/images/marker-shadow.png", "./vendor/leaflet/images/layers.png",
  "./fonts/plus-jakarta-sans-latin-wght-normal.woff2", "./fonts/plus-jakarta-sans-latin-ext-wght-normal.woff2", "./fonts/plus-jakarta-sans-vietnamese-wght-normal.woff2",
];
const CDN = /^https:\/\/(unpkg\.com|cdn\.jsdelivr\.net|www\.gstatic\.com\/firebasejs|fonts\.(googleapis|gstatic)\.com)\//;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION && !k.startsWith("dithoi-docs")).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const same = url.origin === location.origin;
  if (!same && !CDN.test(req.url)) return; // Firebase, Nominatim, taux… : toujours en direct
  // Fichiers de l'app : réseau d'abord (pour avoir les mises à jour), cache si hors ligne
  if (same) {
    e.respondWith(
      // « no-cache » : on redemande toujours au serveur s'il y a du neuf (réponse légère si rien n'a changé)
      fetch(new Request(req.url, { cache: "no-cache", credentials: "same-origin" })).then((r) => { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); return r; })
        .catch(() => caches.match(req).then((r) => r || caches.match("./index.html")))
    );
    return;
  }
  // Bibliothèques et fonds de carte : cache d'abord
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((r) => {
      if (r.ok || r.type === "opaque") { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return r;
    }))
  );
});

// Notifications (envoyées par la tâche planifiée Firebase) : affichage et ouverture au bon endroit
self.addEventListener("push", (e) => {
  let p = {};
  try { p = e.data ? e.data.json() : {}; } catch { p = { data: { body: e.data && e.data.text() } }; }
  const d = p.data || p.notification || {};
  e.waitUntil(self.registration.showNotification(d.title || "Đi Thôi !", {
    body: d.body || "", icon: "./icons/icon-192.png", badge: "./icons/icon-192.png",
    tag: d.tag || undefined, renotify: !!d.tag, data: { url: d.url || "./" },
  }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "./", self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => {
    const c = cs.find((x) => x.url.startsWith(self.registration.scope));
    if (c) { c.navigate(url).catch(() => {}); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
