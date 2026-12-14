/* Offline support: the app shell is cached on install; the ideas endpoint always goes to the network. */
const CACHE = "three-breaths-v6";
const SHELL = ["./", "index.html", "css/style.css", "js/verses.js", "js/generator.js", "js/music.js", "js/scene.js", "js/ideas.js", "js/keepsake.js", "js/help.js", "js/app.js",
  "manifest.webmanifest", "icons/icon.svg", "icons/icon-192.png", "icons/icon-512.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.pathname.includes("/api/")) return;
  // Fonts and the app: serve from cache, refresh in the background.
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(e.request);
    const net = fetch(e.request).then(r => { if (r.ok && (url.origin === location.origin || url.hostname.endsWith("gstatic.com") || url.hostname.endsWith("googleapis.com"))) c.put(e.request, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});
