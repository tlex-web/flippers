import { defineConfig } from "vitest/config";

// Dedicated runner for `npm run record:replays` (plan 07-01). It is the only
// config that includes `*.record.ts`, so an ordinary test run can never write a
// recording. The recorder itself only adds missing files and never overwrites.
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.record.ts"],
  },
});
