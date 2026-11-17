// e-Jataka PWA Service Worker
// Enables 100% offline astrological calculations & standalone app experience
const CACHE_NAME = "e-jataka-v1.0";

const CORE_ASSETS = [
  "/",
  "/index.html",
  "/jataka.html",
  "/manifest.webmanifest",
  "/manifest.json",
  "/logo.png",
  "/icon.png",
  "/icon-192.png",
  "/icon-512.png",
  "/icon-maskable-192.png",
  "/icon-maskable-512.png",
  "/favicon.ico"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(CORE_ASSETS).catch((err) => {
        console.warn("Core assets pre-caching notice:", err);
      });
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key)),
      ))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Cache-first / Network-fallback with automatic background update
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      const fetchPromise = fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.ok && networkResponse.type === "basic") {
            const clone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return networkResponse;
        })
        .catch(() => {
          // Network failed, we rely on cache
          if (cachedResponse) return cachedResponse;
          if (request.mode === "navigate") {
            return caches.match("/") || caches.match("/index.html");
          }
          return Response.error();
        });

      return cachedResponse || fetchPromise;
    })
  );
});
