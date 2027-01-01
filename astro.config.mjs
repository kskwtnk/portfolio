import cloudflare from "@astrojs/cloudflare";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

// The adapter drops the Worker from a fully static build, so the site builds in
// "server" mode and this integration prerenders every page under src/pages.
// The Worker in src/worker.ts only serves the prerendered files.
const prerenderAllPages = {
  hooks: {
    "astro:route:setup": ({ route }) => {
      if (route.component.startsWith("src/pages/")) {
        route.prerender = true;
      }
    },
  },
  name: "prerender-all-pages",
};

// https://astro.build/config
export default defineConfig({
  adapter: cloudflare({
    imageService: "compile",
    prerenderEnvironment: "node",
  }),
  integrations: [prerenderAllPages],
  output: "server",
  // A dedicated route such as /thoughts/ is meant to win over [...page].astro
  prerenderConflictBehavior: "ignore",
  session: false,
  site: "https://kskwtnk.com",
  trailingSlash: "always",
  vite: {
    plugins: [tailwindcss()],
  },
});
