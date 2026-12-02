import { defineConfig } from "vite";

/**
 * Two pages share one build: the manager app at the root and the public song wheel at /wheel/. They are separate entry
 * points on purpose, so the public wheel never loads the manager's storage code and cannot reach the saved session.
 */
export default defineConfig({
  build: {
    rollupOptions: {
      input: { main: "index.html", wheel: "wheel/index.html" },
    },
  },
});
