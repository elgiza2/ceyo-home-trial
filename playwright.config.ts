import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

/**
 * E2E regression gate (22 Dec 2026 audit §15).
 *
 * Safety rules, enforced here:
 * - Default target is a local dev/preview server. Production (ceyo.si and
 *   subdomains) is refused unless E2E_ALLOW_PROD_READONLY=1 is set
 *   deliberately, and even then the suites are read-only: no accounts, no
 *   real OTP, no checkout submission (checkout is network-intercepted).
 * - No production secrets; any future authed suite uses CI-secret
 *   storageState for a dedicated test account, never a real user.
 */
const baseURL = process.env.E2E_BASE_URL ?? "http://127.0.0.1:5173";
if (
  /(^|\.)ceyo\.si($|\/)/.test(new URL(baseURL).hostname) &&
  process.env.E2E_ALLOW_PROD_READONLY !== "1"
) {
  throw new Error(
    `Refusing to run e2e against production (${baseURL}). ` +
      "Use a local/preview URL, or set E2E_ALLOW_PROD_READONLY=1 for a read-only smoke.",
  );
}

// Local runs are self-contained: when the target is the default local
// server, Playwright starts (or reuses) the Vite dev server itself, so
// `npm run test:e2e` needs no second terminal. A non-local E2E_BASE_URL
// (preview / deliberate prod-readonly) never spawns a local server.
const isLocalTarget = ["127.0.0.1", "localhost"].includes(
  new URL(baseURL).hostname,
);
const localPort = new URL(baseURL).port || "5173";

// The SSR entry throws at import time when the Supabase bootstrap vars are
// absent (verified 22 Dec 2026: every route 500s, webServer never becomes
// ready), so a fresh checkout / CI runner with no .env cannot run the gate
// at all. When (and only when) no .env file and no real vars are present,
// hand the dev server inert placeholders: public pages render, backend
// calls fail against a non-existent host, and no real project is touched.
// A developer .env or CI secrets always win — placeholders never override.
const needsPlaceholders =
  isLocalTarget &&
  !existsSync(".env") &&
  !process.env.SUPABASE_URL &&
  !process.env.VITE_SUPABASE_URL;
const placeholderEnv = needsPlaceholders
  ? {
      SUPABASE_URL: "https://e2e-placeholder.supabase.co",
      SUPABASE_PUBLISHABLE_KEY: "e2e-placeholder-publishable-key",
      VITE_SUPABASE_URL: "https://e2e-placeholder.supabase.co",
      VITE_SUPABASE_PUBLISHABLE_KEY: "e2e-placeholder-publishable-key",
    }
  : {};

export default defineConfig({
  testDir: "./e2e",
  webServer: isLocalTarget
    ? {
        command: `npm run dev -- --host 127.0.0.1 --port ${localPort}`,
        env: placeholderEnv,
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 180_000,
      }
    : undefined,
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    // Phone widths are covered per-test in responsive.spec.ts; webkit adds
    // the iOS-engine check for the base phone layout.
    {
      name: "webkit-phone",
      use: { ...devices["iPhone 14"] },
      testMatch: /responsive\.spec\.ts/,
    },
  ],
});
