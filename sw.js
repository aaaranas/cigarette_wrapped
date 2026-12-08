/* Offline support. Network first for everything from this site, so a new deploy is
   always picked up whole; the cache is only a fallback when offline.
   Bump VERSION (and ?v= in index.html) when you deploy. */
const VERSION = "cw-v7";
const SHELL = [
  "/", "/index.html", "/style.css", "/app.js", "/brands.js", "/manifest.webmanifest",
  "/icons/icon-192.png", "/icons/icon-512.png", "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png", "/icons/favicon-32.png",
  "/fonts/big-shoulders-display-latin-wght-normal.woff2", "/fonts/big-shoulders-display-latin-ext-wght-normal.woff2",
  "/fonts/instrument-serif-latin-400-normal.woff2", "/fonts/instrument-serif-latin-400-italic.woff2",
  "/fonts/martian-mono-latin-wdth-normal.woff2", "/fonts/martian-mono-latin-ext-wdth-normal.woff2",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  const key = req.mode === "navigate" ? "/index.html" : url.pathname; // ignore ?v= when caching
  e.respondWith(
    fetch(req, { cache: "no-cache" })
      .then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(key, copy)); }
        return res;
      })
      .catch(() => caches.match(key).then((hit) => hit || caches.match("/index.html")))
  );
});
