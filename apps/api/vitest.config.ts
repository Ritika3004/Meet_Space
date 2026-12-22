import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globalSetup: ["./test/global-setup.ts"],
    // Files share one test database and truncate it between tests, so run them one at a time.
    fileParallelism: false,
    env: {
      NODE_ENV: "test",
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? "postgres://meetspace:meetspace@localhost:5434/meetspace_test",
      JWT_SECRET: "test-secret-that-is-long-enough-for-hs256-signing-0123456789",
      OFFICE_TIME_ZONE: "Asia/Kolkata",
    },
  },
});
