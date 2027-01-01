import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/worker.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    assets: {
      htmlHandling: "auto-trailing-slash",
      notFoundHandling: "404-page",
      // Run the Worker before static assets, except for hashed build files
      runWorkerFirst: ["/*", "!/_astro/*"],
    },
    compatibilityDate: "2026-12-17",
    entrypoint,
    env: {
      ASSETS: bindings.assets(),
    },
    name: "portfolio",
  },
});
