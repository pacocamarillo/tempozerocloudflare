import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";

const config = defineCloudflareConfig({
  incrementalCache: r2IncrementalCache,
});

export default {
  ...config,
  // OpenNext invoca `npm run build` por defecto. `build` ya es el adaptador,
  // así que el build de Next.js vive en `build:next`.
  buildCommand: "npm run build:next",
};
