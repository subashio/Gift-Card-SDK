import { defineConfig } from "vite";

// Core SDK (ESM + CJS). React is bundled privately for the UI so host apps need nothing installed.
export default defineConfig({
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  build: {
    outDir: "dist", emptyOutDir: false, target: "es2020", sourcemap: true, minify: "esbuild",
    lib: { entry: "src/index.ts", formats: ["es", "cjs"], fileName: (f) => (f === "es" ? "index.js" : "index.cjs") },
    rollupOptions: { output: { exports: "named" } },
  },
});
