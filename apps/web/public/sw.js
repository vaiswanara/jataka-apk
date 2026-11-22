const CACHE_PREFIX = "e-jataka-";
const CACHE_NAME = CACHE_PREFIX + (/* build revision */ "dev");
const BUILD_ASSETS = /* build assets */ [];
const PRECACHE_ASSETS = [
  "./", "./index.html", "./jataka.html", "./lessons.json",
  "./html2canvas.min.js", "./jspdf.umd.min.js",
  "./manifest.webmanifest", "./manifest.json", "./logo.png",
  "./icon-192.png", "./icon-512.png", "./icon-maskable-192.png",
  "./icon-maskable-512.png", "./favicon.ico", "./icons/chakra.webp", "./chakra.webp",
  ...BUILD_ASSETS,
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(PRECACHE_ASSETS.map((url) => new Request(
        new URL(url, self.registration.scope), { cache: "reload" }
      )))
    )
  );
});

self.addEventListener("message", (event) => {
  if (["SKIP_WAITING", "skipWaiting"].includes(event.data?.type)) {
    event.waitUntil(self.skipWaiting());
  }
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || !url.href.startsWith(self.registration.scope)) return;
  if (url.pathname.endsWith("/version.json") || url.pathname.endsWith("/live-classes.json")) return;

  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(async () => {
      const cache = await caches.open(CACHE_NAME);
      const entry = await cache.match(request, { ignoreSearch: true });
      return entry ?? (await cache.match(new URL("index.html", self.registration.scope))) ?? Response.error();
    }));
    return;
  }

  const cacheAccess = (async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (cached && BUILD_ASSETS.includes("./" + url.href.slice(self.registration.scope.length))) {
      return { cached, refresh: Promise.resolve(cached) };
    }
    const refresh = fetch(request).then(async (response) => {
      if (response.ok && response.type === "basic") {
        await cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    }).catch(() => cached ?? Response.error());
    return { cached, refresh };
  })();
  event.waitUntil(cacheAccess.then(({ refresh }) => refresh));
  event.respondWith(cacheAccess.then(({ cached, refresh }) => cached ?? refresh));
});
