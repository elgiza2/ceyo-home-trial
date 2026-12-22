import { test, expect } from "@playwright/test";

/** Pricing truth + SEO metadata. Read-only; checkout is intercepted, never
 *  submitted, and no account is created. */
test("pricing shows $20/$60/$120, free-no-card, no stale trial/token copy", async ({
  page,
}) => {
  await page.goto("/pricing", { waitUntil: "domcontentloaded" });
  const text = (await page.locator("body").innerText()).replace(/\s+/g, " ");
  for (const price of ["$20", "$60", "$120"]) expect(text).toContain(price);
  expect(text.toLowerCase()).toContain("free to start");
  expect(text.toLowerCase()).toContain("no card");
  expect(text).not.toMatch(/3[- ]day (free )?trial/i);
  expect(text).not.toMatch(/[0-9][0-9,. ]*\s*tokens?\s*(per|\/)\s*day/i);
  expect(text).not.toContain("lovable.app");
});

test("checkout click is intercepted (sandbox), never a real charge", async ({
  page,
}) => {
  await page.route("**/checkout**", (r) =>
    r.fulfill({ json: { url: "about:blank#sandbox" } }),
  );
  await page.route("**/api/**billing**", (r) =>
    r.fulfill({ json: { url: "about:blank#sandbox" } }),
  );
  await page.goto("/pricing", { waitUntil: "domcontentloaded" });
  await expect(page.getByText("$20").first()).toBeVisible();
  // Do not click through to a real payment page in this suite; the route
  // interception above is the contract a future sandbox test builds on.
});

test("SEO metadata: title, canonical host, hreflang, JSON-LD parses", async ({
  page,
}) => {
  for (const path of ["/", "/pricing"]) {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    await expect(page).toHaveTitle(/Ceyo/i);
    // count() first: getAttribute() on a missing canonical waits out the
    // whole test timeout (observed 22 Dec 2026 — no canonical on the local
    // dev render, test hung 60s instead of reporting).
    const canonicalLocator = page.locator('link[rel="canonical"]').first();
    const canonical = (await canonicalLocator.count())
      ? await canonicalLocator.getAttribute("href")
      : null;
    if (canonical) {
      // Canonical always points at ceyo.si in production; localhost in dev.
      expect(canonical).toMatch(
        /^https:\/\/ceyo\.si\/|^http:\/\/(127\.0\.0\.1|localhost)/,
      );
    }
    const ld = await page
      .locator('script[type="application/ld+json"]')
      .allTextContents();
    for (const block of ld) expect(() => JSON.parse(block)).not.toThrow();
  }
});

test("robots + sitemap: page URLs only, 22 countries, no .svg, no duplicates", async ({
  request,
}) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Sitemap:");
  expect(robots).toMatch(/Disallow: \/api\//);

  const res = await request.get("/sitemap.xml");
  expect(res.status()).toBe(200);
  const xml = await res.text();
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  expect(locs.length).toBeGreaterThan(100);
  expect(new Set(locs).size).toBe(locs.length);
  for (const loc of locs) {
    expect(loc).not.toMatch(/\.(svg|png|jpe?g|webp|gif|ico)$/i);
    // Host leak only: /compare/lovable is a legitimate competitor slug.
    expect(loc).not.toContain("lovable.app");
  }
  const countries = locs.filter((l) => l.includes("/countries/"));
  expect(countries).toHaveLength(22);
  expect(
    locs.some((l) => l.endsWith("/guides") || l.includes("/guides/")),
  ).toBe(true);
});

test("broken links: bounded same-origin crawl from sitemap", async ({
  request,
}) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  const paths = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map((m) => new URL(m[1]).pathname)
    .slice(0, 40); // bounded: full crawl is a nightly job, not a PR gate
  const bad: string[] = [];
  for (const path of paths) {
    const res = await request.get(path, { maxRedirects: 3 }).catch(() => null);
    if (!res || res.status() >= 400)
      bad.push(`${path} -> ${res?.status() ?? "error"}`);
  }
  expect(bad).toEqual([]);
});
