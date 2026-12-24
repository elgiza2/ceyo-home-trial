import { describe, expect, it } from "vitest";
import { httpsCanonicalUrl } from "./httpsRedirect";

const req = (url: string, headers: Record<string, string> = {}) =>
  new Request(url, { headers });

describe("httpsCanonicalUrl", () => {
  it("redirects http production hosts to https, preserving path+query", () => {
    expect(httpsCanonicalUrl(req("http://ceyo.si/pricing?x=1"))).toBe("https://ceyo.si/pricing?x=1");
    expect(httpsCanonicalUrl(req("http://web.ceyo.si/chat"))).toBe("https://web.ceyo.si/chat");
  });
  it("collapses www + http into one hop to the https apex", () => {
    expect(httpsCanonicalUrl(req("http://www.ceyo.si/pricing"))).toBe("https://ceyo.si/pricing");
    expect(httpsCanonicalUrl(req("https://www.ceyo.si/pricing"))).toBe("https://ceyo.si/pricing");
    expect(httpsCanonicalUrl(req("http://www.ceyo.app/"))).toBe("https://ceyo.app/");
  });
  it("uses x-forwarded-proto/host behind the proxy", () => {
    expect(httpsCanonicalUrl(req("https://ceyo.vercel.app/chat", {
      "x-forwarded-host": "web.ceyo.si", "x-forwarded-proto": "http",
    }))).toBe("https://web.ceyo.si/chat");
    expect(httpsCanonicalUrl(req("http://ceyo.vercel.app/chat", {
      "x-forwarded-host": "web.ceyo.si", "x-forwarded-proto": "https",
    }))).toBeNull();
  });
  it("never touches https apex, localhost, previews, or spoofed hosts", () => {
    expect(httpsCanonicalUrl(req("https://ceyo.si/pricing"))).toBeNull();
    expect(httpsCanonicalUrl(req("http://localhost:5173/chat"))).toBeNull();
    expect(httpsCanonicalUrl(req("http://ceyo.vercel.app/chat"))).toBeNull();
    expect(httpsCanonicalUrl(req("http://evil.example/chat", {
      "x-forwarded-host": "evil.example", "x-forwarded-proto": "http",
    }))).toBeNull();
  });
});
