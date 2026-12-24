import { describe, expect, it } from "vitest";
import { landingHostResponse, withRobotsTag } from "./hostRouting.server";

describe("landing host routing", () => {
  it("serves the home page as full HTML with its own canonical link", async () => {
    const res = await landingHostResponse(new Request("https://ceyo.si/"));
    expect(res?.status).toBe(200);
    const html = await res!.text();
    expect(html).toContain('<link rel="canonical" href="https://ceyo.si/">');
  });
  it("sends app screens on the landing to the web app", async () => {
    const res = await landingHostResponse(new Request("https://ceyo.app/settings?a=1"));
    expect(res?.headers.get("location")).toBe("https://web.ceyo.si/settings?a=1");
  });
  it("301s public pages on ceyo.app to the canonical host ceyo.si", async () => {
    const home = await landingHostResponse(new Request("https://ceyo.app/"));
    expect(home?.status).toBe(301);
    expect(home?.headers.get("location")).toBe("https://ceyo.si/");
    const page = await landingHostResponse(new Request("https://ceyo.app/privacy"));
    expect(page?.status).toBe(301);
    expect(page?.headers.get("location")).toBe("https://ceyo.si/privacy");
    const compare = await landingHostResponse(new Request("https://ceyo.app/compare/chatgpt"));
    expect(compare?.headers.get("location")).toBe("https://ceyo.si/compare/chatgpt");
  });
  it("leaves files and the canonical host's public pages alone", async () => {
    expect(await landingHostResponse(new Request("https://ceyo.app/assets/app.js"))).toBeNull();
    expect(await landingHostResponse(new Request("https://ceyo.si/privacy"))).toBeNull();
  });
  it("keeps marketer subdomains (matra) instead of redirecting them", async () => {
    expect(await landingHostResponse(new Request("https://matra.ceyo.app/privacy"))).toBeNull();
  });
  it("404s invented URLs on the landing host instead of a soft-404 shell", async () => {
    const res = await landingHostResponse(new Request("https://ceyo.si/this-page-should-404-xyz"));
    expect(res?.status).toBe(404);
    expect(res?.headers.get("x-robots-tag")).toContain("noindex");
    const app = await landingHostResponse(new Request("https://ceyo.si/chat"));
    expect(app?.headers.get("location")).toBe("https://web.ceyo.si/chat");
  });
  it("serves disallow-all robots and no sitemap on app hosts", async () => {
    const robots = await landingHostResponse(new Request("https://web.ceyo.si/robots.txt"));
    expect(await robots!.text()).toContain("Disallow: /");
    const sitemap = await landingHostResponse(new Request("https://web.ceyo.si/sitemap.xml"));
    expect(sitemap?.status).toBe(404);
  });
  it("does nothing on the web app host", async () => expect(await landingHostResponse(new Request("https://web.ceyo.si/"))).toBeNull());
  it("tags every web.ceyo.si page noindex (canonical lives on ceyo.si)", () => {
    for (const path of ["/", "/pricing", "/docs", "/chat"]) {
      const res = withRobotsTag(new Request(`https://web.ceyo.si${path}`), new Response("<p>x</p>", { headers: { "content-type": "text/html" } }));
      expect(res.headers.get("x-robots-tag"), path).toBe("noindex");
    }
    const landing = withRobotsTag(new Request("https://ceyo.si/"), new Response("<p>x</p>", { headers: { "content-type": "text/html" } }));
    expect(landing.headers.get("x-robots-tag")).toBeNull();
  });
  it("tags Android app pages as not indexable", () => {
    const res = withRobotsTag(new Request("https://app.ceyo.si/"), new Response("<p>x</p>", { headers: { "content-type": "text/html" } }));
    expect(res.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  });
});

describe("telegram host routing", () => {
  it("does not serve the landing or redirect on telegram.ceyo.si", async () => {
    expect(await landingHostResponse(new Request("https://telegram.ceyo.si/"))).toBeNull();
    expect(await landingHostResponse(new Request("https://telegram.ceyo.si/settings"))).toBeNull();
  });
  it("tags telegram pages as not indexable", () => {
    const res = withRobotsTag(new Request("https://telegram.ceyo.si/"), new Response("<p>x</p>", { headers: { "content-type": "text/html" } }));
    expect(res.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  });
});

describe("refund + real 404 (Dec 24 13:55 check)", () => {
  it("serves /refund as static policy HTML, not the SPA error page", async () => {
    for (const host of ["ceyo.si", "ceyo.vercel.app"]) {
      const res = await landingHostResponse(new Request(`https://${host}/refund`));
      expect(res?.status, host).toBe(200);
      const html = await res!.text();
      expect(html).toContain("Refund Policy");
      expect(html).toContain("hello@ceyo.si");
      expect(html).toContain('rel="canonical" href="https://ceyo.si/refund"');
      expect(html).not.toContain("Something went wrong");
    }
  });
  it("301s /refund-policy to /refund", async () => {
    const res = await landingHostResponse(new Request("https://ceyo.si/refund-policy?x=1"));
    expect(res?.status).toBe(301);
    expect(res?.headers.get("location")).toBe("https://ceyo.si/refund?x=1");
  });
  it("404s invented URLs on the deployment alias too, app screens fall through", async () => {
    const res = await landingHostResponse(new Request("https://ceyo.vercel.app/this-page-does-not-exist-xyz123"));
    expect(res?.status).toBe(404);
    expect(await res!.text()).toContain("Page not found");
    expect(await landingHostResponse(new Request("https://ceyo.vercel.app/settings/plans"))).toBeNull();
    expect(await landingHostResponse(new Request("https://ceyo.vercel.app/pricing"))).toBeNull();
  });
});
