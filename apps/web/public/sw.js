// e-Jataka PWA Service Worker
// Enables 100% offline astrological calculations & instant app installation
const CACHE_NAME = "e-jataka-v1.6";

const PRECACHE_ASSETS = [
  "./",
  "./index.html",
  "./jataka.html",
  "./lessons.json",
  "./html2canvas.min.js",
  "./jspdf.umd.min.js",
  "./manifest.webmanifest",
  "./manifest.json",
  "./logo.png",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-192.png",
  "./icon-maskable-512.png",
  "./favicon.ico",
  "./icons/chakra.webp",
  "./chakra.webp"
];

// CRITICAL FOR ANDROID WEBAPK:
// Never make installation wait for large network downloads.
// Calling skipWaiting() immediately allows Android Chrome to finish WebAPK installation promptly without hanging!
self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("message", (event) => {
  if (event.data && (event.data.type === "SKIP_WAITING" || event.data === "skipWaiting")) {
    self.skipWaiting();
  }
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    Promise.all([
      // Clean up old caches
      caches.keys().then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
        )
      ),
      // Background pre-cache without blocking install/activation
      caches.open(CACHE_NAME).then((cache) => {
        return cache.addAll(PRECACHE_ASSETS).catch((err) => {
          console.warn("Background pre-cache note:", err);
        });
      }),
      self.clients.claim(),
    ])
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Stale-While-Revalidate / Cache First with background refresh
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
          if (cachedResponse) return cachedResponse;
          if (request.mode === "navigate") {
            return caches.match(request) || caches.match("./") || caches.match("./index.html");
          }
          return Response.error();
        });

      return cachedResponse || fetchPromise;
    })
  );
});
