import { describe, expect, it } from "vitest";
import { countriesIndexResponse, countryPageResponse } from "./serveCountry.server";

describe("countryPageResponse", () => {
  it("returns 404 for an unknown slug", async () => {
    const res = await countryPageResponse(new Request("https://ceyo.si/countries/nowhere"), "nowhere");
    expect(res.status).toBe(404);
  });
  it("redirects a country code to its slug", async () => {
    const res = await countryPageResponse(new Request("https://ceyo.si/countries/eg"), "eg");
    expect(res.status).toBe(301);
    expect(res.headers.get("Location")).toBe("https://ceyo.si/countries/egypt");
  });
  it("serves the Egypt page", async () => {
    const res = await countryPageResponse(new Request("https://ceyo.si/countries/egypt"), "egypt");
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("text/html");
    const html = await res.text();
    expect(html).toContain("Egypt");
    expect(html).toContain("<!DOCTYPE html>");
  });
  it("serves the France page in French", async () => {
    const res = await countryPageResponse(new Request("https://ceyo.si/countries/france"), "france");
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('lang="fr"');
  });
});

describe("countriesIndexResponse", () => {
  it("lists only real-market countries, with OG image and alt", async () => {
    const res = countriesIndexResponse(new Request("https://ceyo.si/countries"));
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain("/countries/egypt");
    expect(html).toContain("/countries/france");
    expect(html).toContain("Egypt");
    expect(html).not.toContain("/countries/japan");
    expect(html).toContain('property="og:image" content="https://ceyo.si/og-image.jpg"');
    expect(html).toContain('property="og:image:alt"');
    expect(html).toContain('rel="canonical" href="https://ceyo.si/countries"');
  });
});

describe("thin country pages are noindex, markets stay indexable", () => {
  it("Egypt (market) has no noindex meta or header", async () => {
    const res = await countryPageResponse(new Request("https://ceyo.si/countries/egypt"), "egypt");
    expect(res.headers.get("X-Robots-Tag")).toBeNull();
    const html = await res.text();
    expect(html).not.toContain('name="robots" content="noindex');
    expect(html).toContain('rel="canonical" href="https://ceyo.si/countries/egypt"');
    expect(html).not.toMatch(/3-day|three-day|\btokens?\b/i);
  });
  it("Japan (non-market) is noindex in meta and header, canonical stays ceyo.si", async () => {
    const res = await countryPageResponse(new Request("https://ceyo.si/countries/japan"), "japan");
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Robots-Tag")).toBe("noindex, follow");
    const html = await res.text();
    expect(html).toContain('<meta name="robots" content="noindex,follow">');
    expect(html).toContain('rel="canonical" href="https://ceyo.si/countries/japan"');
    expect(html).not.toContain("hreflang=");
    expect(html).not.toMatch(/3-day|three-day|\btokens?\b/i);
  });
  it("duplicate hosts canonicalise country pages to ceyo.si", async () => {
    const res = await countryPageResponse(new Request("https://ceyo.lovable.app/countries/egypt"), "egypt");
    const html = await res.text();
    expect(html).toContain('rel="canonical" href="https://ceyo.si/countries/egypt"');
    expect(html).not.toContain('rel="canonical" href="https://ceyo.lovable.app');
  });
});
