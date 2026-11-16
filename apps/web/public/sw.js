// Keep the application shell fresh after each deployment. Older versions
// cached every same-origin response indefinitely, which could leave HTML,
// JavaScript and CSS from different releases mixed together.
const CACHE_NAME = "e-muhurtha-v4";

self.addEventListener("install", (event) => {
  // Do not make installation wait for a large list of icons/assets to download.
  // This lets mobile browsers finish installing the PWA promptly.
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key.startsWith("e-muhurtha-") && key !== CACHE_NAME)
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

  // Always ask the network for the current app shell and assets. Keep a copy
  // only as an offline fallback, and never replace a good copy with an error.
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok && response.type === "basic") {
          const copy = response.clone();
          event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        if (request.mode === "navigate") {
          return (await caches.match("/")) || (await caches.match("/index.html"));
        }
        return Response.error();
      }),
  );
});
