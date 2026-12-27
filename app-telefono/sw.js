/* App Telefono — service worker: guscio statico in cache, API sempre in rete. */
const CACHE = "telefono-v2";
const FILE = ["./", "./index.html", "./style.css", "./app.js", "./manifest.webmanifest",
  "./logo.png", "./icon-192.png", "./icon-512.png", "./firma-gb-medaglione.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((nomi) => Promise.all(nomi.filter((n) => n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (url.pathname.includes("/api-telefono/")) return; // API: mai in cache
  if (e.request.method !== "GET") return;
  e.respondWith(
    caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => {
      const copia = r.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copia));
      return r;
    }).catch(() => caches.match("./index.html")))
  );
});
