import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The calculation engine lives in the sibling `engine/` package. We consume the
// prebuilt, self-contained (inline WASM) browser bundle directly.
const engineEntry = fileURLToPath(
  new URL("../../engine/lib/browser/panchangam.js", import.meta.url),
);

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@engine": engineEntry,
    },
  },
  server: {
    port: 5173,
    // Allow Vite to read the engine sources outside this package directory.
    fs: { allow: ["..", "../.."] },
  },
  build: {
    outDir: "dist",
    target: "esnext",
    chunkSizeWarningLimit: 2048,
  },
});
