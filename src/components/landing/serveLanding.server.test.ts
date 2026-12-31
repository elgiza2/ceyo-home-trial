import { describe, expect, it } from "vitest";
import { langFromRequest, landingResponse } from "./serveLanding.server";

describe("langFromRequest", () => {
  it("defaults to English even for Arabic browsers", () => {
    // Dec 7, 2026: the site defaults to English; the browser's
    // Accept-Language header no longer switches the landing to Arabic RTL.
    const req = new Request("https://ceyo.si/", {
      headers: { "accept-language": "ar-EG,ar;q=0.9,en;q=0.8" },
    });
    expect(langFromRequest(req)).toBe("en");
  });
  it("defaults to English with no Accept-Language header", () => {
    expect(langFromRequest(new Request("https://ceyo.si/"))).toBe("en");
  });
});

describe("landingResponse on the home page", () => {
  it("serves the English landing to an Arabic browser", async () => {
    const res = landingResponse(
      new Request("https://ceyo.si/", {
        headers: { "accept-language": "ar-EG,ar;q=0.9" },
      }),
      { lang: langFromRequest(new Request("https://ceyo.si/", { headers: { "accept-language": "ar-EG,ar;q=0.9" } })), root: true },
    );
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('<html lang="en" dir="ltr">');
    expect(html).not.toContain('dir="rtl"');
  });
});

describe("campaign attribution through app links", () => {
  it("echoes sanitized UTM/click IDs into signup and pricing links", async () => {
    const res = landingResponse(
      new Request("https://ceyo.si/pricing?utm_source=facebook&utm_campaign=launch&fbclid=fb123&email=a@b.com&next=/evil"),
      { lang: "en", mode: "pricing" },
    );
    const html = await res.text();
    expect(html).toContain("utm_source=facebook");
    expect(html).toContain("utm_campaign=launch");
    expect(html).toContain("fbclid=fb123");
    expect(html).not.toContain("a@b.com");
    expect(html).not.toContain("next=/evil");
    // Consent-gated capture script for returning visitors.
    expect(html).toContain("ceyo_attribution_v1");
    expect(html).toContain('navigator.doNotTrack==="1"');
  });
});

describe("Start links behind the Cloudflare proxy", () => {
  // Regression (Dec 24, 2026): the origin only sees the deployment alias,
  // so Start buttons pointed at ceyo.vercel.app/auth — a different
  // origin from web.ceyo.si, without its session/seen-welcome state.
  it("pricing Start buttons go to web.ceyo.si/auth?mode=signup, not the deployment host", async () => {
    const res = landingResponse(
      new Request("https://ceyo.vercel.app/pricing", { headers: { "x-forwarded-host": "ceyo.si" } }),
      { lang: "en", mode: "pricing", canonicalPath: "/pricing" },
    );
    const html = await res.text();
    expect(html).toContain("https://web.ceyo.si/auth?mode=signup");
    expect(html).not.toContain("ceyo.vercel.app/auth");
  });

  it("landing Start buttons go to web.ceyo.si/auth?mode=signup behind the proxy too", async () => {
    const res = landingResponse(
      new Request("https://ceyo.vercel.app/", { headers: { "x-forwarded-host": "web.ceyo.si" } }),
      { lang: "en", root: true },
    );
    const html = await res.text();
    expect(html).toContain("https://web.ceyo.si/auth?mode=signup");
    expect(html).not.toContain("ceyo.vercel.app/auth");
  });

  it("ignores a spoofed non-production forwarded host", async () => {
    const res = landingResponse(
      new Request("https://ceyo.vercel.app/pricing", { headers: { "x-forwarded-host": "evil.example" } }),
      { lang: "en", mode: "pricing", canonicalPath: "/pricing" },
    );
    const html = await res.text();
    expect(html).not.toContain("evil.example");
  });
});
