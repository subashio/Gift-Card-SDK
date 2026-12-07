import { defineConfig } from "vite";

// Single <script> file for plain HTML sites: exposes window.PixllerGift.
export default defineConfig({
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  build: {
    outDir: "dist", emptyOutDir: false, target: "es2018", minify: "esbuild",
    lib: { entry: "src/standalone.ts", formats: ["iife"], name: "PixllerBundle", fileName: () => "pixller.min.js" },
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});
