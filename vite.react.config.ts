import { defineConfig } from "vite";

// React wrapper: uses the host's React and the already-installed core package.
export default defineConfig({
  build: {
    outDir: "dist", emptyOutDir: false, target: "es2020", sourcemap: true, minify: false,
    lib: { entry: "src/react/index.ts", formats: ["es", "cjs"], fileName: (f) => (f === "es" ? "react.js" : "react.cjs") },
    rollupOptions: {
      external: ["react", "react/jsx-runtime", "@pixller/web-sdk"],
      output: { banner: '"use client";' },
    },
  },
});
