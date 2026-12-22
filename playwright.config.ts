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

export default defineConfig({
  testDir: "./e2e",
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
