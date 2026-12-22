import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { securityHeaders } from "./security-headers";

// Where /api is forwarded in dev and preview. The e2e run points this at its own API instance.
const apiTarget = process.env.API_PROXY_TARGET ?? "http://localhost:4000";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // Same-origin /api in development, so the session cookie is first-party.
    proxy: { "/api": apiTarget },
  },
  // `vite preview` serves the production build with the same security headers as production.
  preview: { port: 4173, proxy: { "/api": apiTarget }, headers: securityHeaders },
  build: { sourcemap: true },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    css: false,
    testTimeout: 15_000, // user-event typing is slow when all files run in parallel
  },
});
