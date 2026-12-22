import { describe, expect, it } from "vitest";
import { buildSitemapXml } from "./sitemap[.]xml";

describe("sitemap.xml", () => {
  const xml = buildSitemapXml("https://ceyo.si");
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

  it("lists page URLs on the canonical host only", () => {
    expect(locs.length).toBeGreaterThan(100);
    expect(locs).toContain("https://ceyo.si/");
    expect(locs).toContain("https://ceyo.si/pricing");
    expect(locs).toContain("https://ceyo.si/countries/egypt");
    for (const loc of locs) expect(loc.startsWith("https://ceyo.si/") || loc === "https://ceyo.si/").toBe(true);
  });

  it("contains no .svg or other asset URLs and no image entries", () => {
    expect(xml).not.toContain(".svg");
    expect(xml).not.toContain("image:image");
    expect(xml).not.toContain("xmlns:image");
    for (const loc of locs) expect(loc).not.toMatch(/\.(svg|png|jpe?g|webp|gif|ico)$/i);
  });

  it("keeps thin non-market country pages out", () => {
    const countries = locs.filter((l) => l.includes("/countries/"));
    expect(countries).toHaveLength(22);
    expect(locs).not.toContain("https://ceyo.si/countries/japan");
    expect(locs).not.toContain("https://ceyo.si/countries/vatican-city");
  });

  it("has no duplicate URLs", () => {
    expect(new Set(locs).size).toBe(locs.length);
  });
});
