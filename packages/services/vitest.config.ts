import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Provide env defaults BEFORE any test file imports modules that touch
    // `process.env` at import time (services/env.ts requires APP_SECRET, the
    // database package requires DATABASE_URL). Setting them here keeps the
    // unit tests hermetic — no .env file required.
    setupFiles: ["./vitest.setup.ts"],
    environment: "node",
  },
});
