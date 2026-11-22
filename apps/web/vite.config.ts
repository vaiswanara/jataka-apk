import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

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
    target: "es2020",
    chunkSizeWarningLimit: 2048,
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL("index.html", import.meta.url)),
        jataka: fileURLToPath(new URL("jataka.html", import.meta.url)),
      },
    },
  },
});
