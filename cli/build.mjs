import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { createRequire } from "node:module";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, "..");
const require = createRequire(resolve(rootDir, "apps/web/package.json"));
const { build } = require("vite");

const engineEntry = resolve(rootDir, "engine/lib/browser/panchangam.js");

await build({
  configFile: false,
  root: __dirname,
  resolve: {
    alias: {
      "@engine": engineEntry,
    },
  },
  define: {
    "import.meta.env": "{}",
  },
  build: {
    outDir: resolve(__dirname, "dist"),
    emptyOutDir: true,
    target: "node20",
    minify: false,
    lib: {
      entry: resolve(__dirname, "src/index.ts"),
      formats: ["es"],
      fileName: () => "ejataka.mjs",
    },
    rollupOptions: {
      external: [/^node:/],
      output: {
        banner: "#!/usr/bin/env node",
        inlineDynamicImports: true,
      },
    },
  },
});

console.log("Standalone CLI built at cli/dist/ejataka.mjs");
