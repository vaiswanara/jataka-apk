import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

const source = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");
const scope = "https://example.test/ejataka/";

function worker({ production = true, network = fetch, expire = false } = {}) {
  const events = new Map();
  const stored = new Map();
  runInNewContext(production ? source
    .replace('/* build revision */ "dev"', '"new"')
    .replace("/* build assets */ []", '["./assets/main-new.js"]') : source, {
    URL, Request, Response, AbortController, clearTimeout,
    setTimeout: expire ? (callback) => callback() : setTimeout,
    fetch: network,
    self: {
      registration: { scope },
      addEventListener: (name, handler) => events.set(name, handler),
    },
    caches: {
      keys: async () => [...stored.keys()],
      open: async (name) => ({
        match: async (request, options) => {
          const url = new URL(request.url ?? request);
          if (options?.ignoreSearch) url.search = "";
          return stored.get(name)?.get(url.href);
        },
      }),
    },
  });
  return {
    store(name, path, response) {
      if (!stored.has(name)) stored.set(name, new Map());
      stored.get(name).set(new URL(path, scope).href, response);
    },
    request(path, mode) {
      let response;
      events.get("fetch")({
        request: { url: new URL(path, scope).href, method: "GET", mode },
        respondWith: (promise) => { response = promise; },
      });
      return response;
    },
  };
}

test("development workers leave source and worker module requests to Vite", () => {
  const app = worker({ production: false });
  assert.equal(app.request("./src/lib/calculation.worker.ts?worker_file&type=module", "cors"), undefined);
  assert.equal(app.request("./?page=research", "navigate"), undefined);
});

test("navigation revalidates online and falls back to the cached shell after a timeout", async () => {
  const fresh = new Response("fresh shell");
  const saved = new Response("offline shell");
  const online = worker({ network: async (_, { cache }) => {
    assert.equal(cache, "no-cache");
    return fresh;
  } });
  online.store("e-jataka-new", "./index.html", saved);
  assert.equal(await online.request("./?page=research", "navigate"), fresh);

  const slow = worker({ expire: true, network: async (_, { signal }) => {
    assert.equal(signal.aborted, true);
    signal.throwIfAborted();
  } });
  slow.store("e-jataka-new", "./index.html", saved);
  assert.equal(await slow.request("./?page=research", "navigate"), saved);
});

test("an already-open tab can load a hashed chunk from the preceding build", async () => {
  const app = worker({ network: async () => new Response("missing", { status: 404 }) });
  const oldChunk = new Response("old code");
  app.store("e-jataka-old", "./assets/ResearchPage-old.js", oldChunk);
  assert.equal(await app.request("./assets/ResearchPage-old.js", "cors"), oldChunk);
  assert.equal((await app.request("./assets/ResearchPage-unknown.js", "cors")).status, 404);
});
