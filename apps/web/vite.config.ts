import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { APP_DISPLAY_NAME } from "./src/lib/appVersion";

const manifestFiles = ["manifest.webmanifest", "manifest.json"];

function renderManifest(file: string) {
  const source = readFileSync(new URL(`./public/${file}`, import.meta.url), "utf8");
  return JSON.stringify({ ...JSON.parse(source), name: APP_DISPLAY_NAME }, null, 2);
}

// The calculation engine lives in the sibling `engine/` package. We consume the
// prebuilt, self-contained (inline WASM) browser bundle directly.
const engineEntry = fileURLToPath(
  new URL("../../engine/lib/browser/panchangam.js", import.meta.url),
);

let gitCommit = "d4876de";
let gitBuild = "7";
let gitDate = new Date().toISOString().slice(0, 10);

try {
  gitCommit = execSync("git rev-parse --short HEAD").toString().trim();
  gitBuild = execSync("git rev-list --count HEAD").toString().trim();
  gitDate = execSync("git log -1 --format=%cd --date=short").toString().trim();
} catch {}

export default defineConfig({
  base: "./",
  plugins: [
    react(),
    {
      name: "app-display-version",
      transformIndexHtml(html) {
        return html.replaceAll("%APP_DISPLAY_NAME%", () => APP_DISPLAY_NAME);
      },
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const path = req.url?.split("?", 1)[0];
          const file = manifestFiles.find((name) => path === `/${name}`);
          if (!file) return next();

          res.setHeader("Content-Type", file.endsWith(".webmanifest")
            ? "application/manifest+json"
            : "application/json");
          res.end(renderManifest(file));
        });
      },
      writeBundle({ dir }) {
        if (!dir) return;
        for (const file of manifestFiles) {
          writeFileSync(resolve(dir, file), renderManifest(file));
        }
      },
    },
    {
      name: "google-drive-profile-proxy",
      configureServer(server) {
        server.middlewares.use(async (req, res, next) => {
          if (!req.url || !req.url.startsWith("/api/fetch-profile")) return next();
          const reqUrl = new URL(req.url, "http://localhost");
          const fileId = (reqUrl.searchParams.get("id") || "").trim();
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          if (!/^[a-zA-Z0-9_-]{10,120}$/.test(fileId)) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: "Invalid or missing Google Drive file ID." }));
            return;
          }
          try {
            const upstream = await fetch(`https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`, {
              redirect: "follow",
              headers: { "User-Agent": "e-Jataka-Profile-Importer/1.0" },
            });
            if (!upstream.ok) {
              res.statusCode = upstream.status === 404 ? 404 : 502;
              res.end(JSON.stringify({ error: `Google Drive returned ${upstream.status} ${upstream.statusText}.` }));
              return;
            }
            const text = await upstream.text();
            const parsed = JSON.parse(text);
            res.statusCode = 200;
            res.end(JSON.stringify(parsed));
          } catch (err) {
            res.statusCode = 502;
            res.end(JSON.stringify({ error: err instanceof Error ? err.message : "Failed to fetch from Google Drive." }));
          }
        });
      },
    },
    {
      name: "generate-version-json",
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (req.url && (req.url === "/version.json" || req.url.startsWith("/version.json?"))) {
            let currentGitCommit = gitCommit;
            let currentGitBuild = gitBuild;
            try {
              currentGitCommit = execSync("git rev-parse --short HEAD").toString().trim();
              currentGitBuild = execSync("git rev-list --count HEAD").toString().trim();
            } catch {}
            res.setHeader("Content-Type", "application/json");
            res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
            res.end(
              JSON.stringify(
                {
                  commit: currentGitCommit,
                  build: currentGitBuild,
                  date: gitDate,
                  builtAt: Date.now(),
                },
                null,
                2,
              ),
            );
            return;
          }
          next();
        });
      },
      writeBundle({ dir }, bundle) {
        if (!dir) return;
        const worker = readFileSync(new URL("./public/sw.js", import.meta.url), "utf8");
        const assets = Object.keys(bundle)
          .filter((file) => file.startsWith("assets/"))
          .sort()
          .map((file) => "./" + file);
        const revision = createHash("sha256")
          .update(JSON.stringify([worker, assets, gitCommit]))
          .digest("hex").slice(0, 12);
        writeFileSync(
          resolve(dir, "sw.js"),
          worker.replace('/* build revision */ "dev"', JSON.stringify(revision))
            .replace("/* build assets */ []", JSON.stringify(assets)),
        );
      },
      generateBundle() {
        this.emitFile({
          type: "asset",
          fileName: "version.json",
          source: JSON.stringify(
            {
              commit: gitCommit,
              build: gitBuild,
              date: gitDate,
              builtAt: Date.now(),
            },
            null,
            2,
          ),
        });
      },
    },
    {
      name: "virtual-changelog",
      resolveId(id) {
        if (id === "virtual:changelog") return "\0virtual:changelog";
      },
      load(id) {
        if (id === "\0virtual:changelog") {
          let raw = "";
          try {
            raw = readFileSync(new URL("../../CHANGELOG.md", import.meta.url), "utf8");
          } catch {}
          return `export default ${JSON.stringify(raw)};`;
        }
      },
    },
  ],
  define: {
    __BUILD_INFO__: JSON.stringify({
      commit: gitCommit,
      build: gitBuild,
      date: gitDate,
    }),
  },
  resolve: {
    alias: {
      "@engine": engineEntry,
    },
  },
  worker: { format: "es" },
  server: {
    port: 5173,
    // Allow Vite to read the engine sources outside this package directory.
    fs: { allow: ["..", "../.."] },
  },
  build: {
    outDir: "dist",
    target: "es2022",
    cssCodeSplit: false,
    chunkSizeWarningLimit: 2048,
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL("index.html", import.meta.url)),
        jataka: fileURLToPath(new URL("jataka.html", import.meta.url)),
        muhurthaFinder: fileURLToPath(new URL("muhurtha-finder.html", import.meta.url)),
      },
    },
  },
});
