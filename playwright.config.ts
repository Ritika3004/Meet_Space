import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests drive a real Chromium against the PRODUCTION build (`vite preview`, with the real
 * security headers) and a real API on its own database (meetspace_e2e), reseeded on every run.
 */
const E2E_DB = process.env.E2E_DATABASE_URL ?? "postgres://meetspace:meetspace@localhost:5434/meetspace_e2e";
const API_PORT = 4100;
const WEB_PORT = 4173;

export default defineConfig({
  testDir: "e2e/tests",
  fullyParallel: false,
  workers: 1, // one shared, seeded database
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : [["list"], ["html", { open: "never" }]],
  timeout: 45_000,
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    timezoneId: "Asia/Kolkata",
    locale: "en-US",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } }],
  webServer: [
    {
      // Create the e2e database if needed, migrate + seed it, then start the API.
      command: "node e2e/prepare-db.mjs && npm run seed -w @meetspace/api && npx tsx apps/api/src/server.ts",
      url: `http://localhost:${API_PORT}/api/health`,
      env: { DATABASE_URL: E2E_DB, PORT: String(API_PORT), CORS_ORIGIN: `http://localhost:${WEB_PORT}`, NODE_ENV: "test", JWT_SECRET: "e2e-secret-that-is-long-enough-for-hs256-0123456789" },
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: "npm run build -w @meetspace/web && npm run preview -w @meetspace/web -- --strictPort",
      url: `http://localhost:${WEB_PORT}`,
      env: { API_PROXY_TARGET: `http://localhost:${API_PORT}`, VITE_SHOW_DEMO_ACCOUNTS: "true" },
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
});
