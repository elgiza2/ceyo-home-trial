import { describe, expect, it } from "vitest";
import { buildSitemapXml } from "./sitemap[.]xml";
import guidePages from "@/components/guides/pages.json";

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

  it("lists every guide in the repo (publishing must not drop guide URLs)", () => {
    const guides = locs.filter((l) => l.includes("/guides/"));
    expect(guides).toHaveLength(guidePages.length);
    for (const g of guidePages) expect(locs).toContain(`https://ceyo.si/guides/${g.slug}`);
  });

  it("has no duplicate URLs", () => {
    expect(new Set(locs).size).toBe(locs.length);
  });
});
