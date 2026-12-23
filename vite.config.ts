import { defineConfig, loadEnv } from "vite";

import { parseBallRadius } from "./src/physics/ball-radius.ts";

// Sandbox dev server + production bundle config.
// The physics sandbox entry is index.html -> src/sandbox/main.ts.
// Vite transpiles TypeScript with esbuild and does NOT type-check;
// `tsc --noEmit` (npm run typecheck / build) is the separate type gate.
export default defineConfig(({ mode }) => {
  // Only a check: src/physics/constants.ts reads the setting itself. A bad value
  // stops the dev server or the build here, instead of giving a blank page.
  parseBallRadius(loadEnv(mode, ".", "VITE_").VITE_BALL_RADIUS_M);

  return {
    root: ".",
    // GitHub Pages serves the site from the /flippers/ subpath, so asset URLs
    // must be relative.
    base: "./",
    build: {
      outDir: "dist",
      target: "es2022",
      sourcemap: true,
    },
  };
});
