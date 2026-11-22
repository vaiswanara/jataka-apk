const CACHE_PREFIX = "e-jataka-";
const CACHE_NAME = CACHE_PREFIX + (/* build revision */ "dev");
const BUILD_ASSETS = /* build assets */ [];
const BUILD_URLS = new Set(BUILD_ASSETS.map((path) => new URL(path, self.registration.scope).href));
const PRECACHE_ASSETS = [
  "./", "./index.html", "./jataka.html", "./lessons.json",
  "./html2canvas.min.js", "./jspdf.umd.min.js",
  "./manifest.webmanifest", "./manifest.json", "./logo.png",
  "./icon-192.png", "./icon-512.png", "./icon-maskable-192.png",
  "./icon-maskable-512.png", "./favicon.ico", "./icons/chakra.webp", "./chakra.webp",
  ...BUILD_ASSETS,
];

self.addEventListener("install", (event) => {
  if (!BUILD_URLS.size) {
    event.waitUntil(self.skipWaiting());
    return;
  }
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.allSettled(
        PRECACHE_ASSETS.map(async (url) => {
          try {
            const req = new Request(
              new URL(url, self.registration.scope), { cache: "reload" }
            );
            const res = await fetch(req);
            if (res.ok) {
              await cache.put(req, res);
            }
          } catch {}
        })
      );
      await self.skipWaiting();
    })
  );
});

self.addEventListener("message", (event) => {
  if (["SKIP_WAITING", "skipWaiting"].includes(event.data?.type)) {
    event.waitUntil(self.skipWaiting());
  }
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    if (!BUILD_URLS.size) {
      await self.clients.claim();
      return;
    }
    const keys = await caches.keys();
    // A tab from the previous build may still open a lazy-loaded page after an update.
    const previous = keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME);
    await Promise.all(previous.slice(0, -1).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

async function serveNavigation(request) {
  const cache = await caches.open(CACHE_NAME);
  const scope = self.registration.scope;
  let saved = await cache.match(request, { ignoreSearch: true })
    ?? await cache.match(new URL("index.html", scope))
    ?? await cache.match(new URL("./index.html", scope))
    ?? await cache.match(new URL("jataka.html", scope))
    ?? await cache.match(new URL("./", scope));

  if (!saved) {
    const keys = await caches.keys();
    for (const key of keys) {
      if (key.startsWith(CACHE_PREFIX)) {
        const c = await caches.open(key);
        saved = await c.match(request, { ignoreSearch: true })
          ?? await c.match(new URL("index.html", scope))
          ?? await c.match(new URL("./index.html", scope))
          ?? await c.match(new URL("./", scope));
        if (saved) break;
      }
    }
  }

  const controller = new AbortController();
  const timeout = saved ? setTimeout(() => controller.abort(), 4000) : undefined;
  try {
    const response = await fetch(request, { cache: "no-cache", signal: controller.signal });
    return response.status >= 500 && saved ? saved : response;
  } catch {
    return saved ?? Response.error();
  } finally {
    clearTimeout(timeout);
  }
}

async function serveBuildAsset(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) return cached;
  if (!BUILD_URLS.has(request.url)) {
    // Only a matching, hashed URL can be recovered from an earlier build.
    const previous = (await caches.keys()).filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME);
    for (const key of previous.reverse()) {
      const oldAsset = await (await caches.open(key)).match(request);
      if (oldAsset) return oldAsset;
    }
  }
  return fetch(request);
}

self.addEventListener("fetch", (event) => {
  if (!BUILD_URLS.size) return;
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || !url.href.startsWith(self.registration.scope)) return;
  if (url.pathname.endsWith("/version.json") || url.pathname.endsWith("/live-classes.json")) return;

  if (request.mode === "navigate") {
    event.respondWith(serveNavigation(request));
    return;
  }
  if (url.href.startsWith(new URL("assets/", self.registration.scope).href)) {
    event.respondWith(serveBuildAsset(request));
    return;
  }

  const cacheAccess = (async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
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
