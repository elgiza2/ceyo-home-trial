import { describe, expect, it } from "vitest";
import { landingHostResponse, withRobotsTag } from "./hostRouting.server";

const html = (body = "<p>x</p>") =>
  new Response(body, { headers: { "content-type": "text/html; charset=utf-8" } });
const json = (body = "{}") =>
  new Response(body, { headers: { "content-type": "application/json" } });

describe("landingHostResponse — method and host gates", () => {
  it.each(["POST", "PUT", "DELETE", "PATCH", "OPTIONS"])(
    "returns null for a %s request",
    async (method) => {
      expect(await landingHostResponse(new Request("https://ceyo.si/", { method }))).toBeNull();
    },
  );
  it("handles GET and HEAD", async () => {
    expect(await landingHostResponse(new Request("https://ceyo.si/"))).not.toBeNull();
    const head = await landingHostResponse(new Request("https://ceyo.si/", { method: "HEAD" }));
    expect(head).not.toBeNull();
  });
  it("returns null for non-landing hosts", async () => {
    for (const url of [
      "https://web.ceyo.si/",
      "https://web.ceyo.si/chat",
      "https://app.ceyo.si/",
      "https://localhost:3000/",
      "https://preview.vercel.app/chat",
      "https://example.com/",
    ]) {
      expect(await landingHostResponse(new Request(url))).toBeNull();
    }
  });
  it("www.ceyo.si is a landing host too (bare() strips www.)", async () => {
    const res = await landingHostResponse(new Request("https://www.ceyo.si/chat"));
    expect(res?.status).toBe(302);
    expect(res?.headers.get("location")).toBe("https://web.ceyo.si/chat");
  });
});

describe("landingHostResponse — ceyo.app canonicalisation", () => {
  it("301s every public path on ceyo.app to ceyo.si", async () => {
    for (const [from, to] of [
      ["https://ceyo.app/", "https://ceyo.si/"],
      ["https://ceyo.app/terms", "https://ceyo.si/terms"],
      ["https://ceyo.app/pricing?x=1", "https://ceyo.si/pricing?x=1"],
      ["https://ceyo.app/en", "https://ceyo.si/en"],
      ["https://www.ceyo.app/privacy", "https://ceyo.si/privacy"],
    ] as Array<[string, string]>) {
      const res = await landingHostResponse(new Request(from));
      expect(res?.status).toBe(301);
      expect(res?.headers.get("location")).toBe(to);
    }
  });
  it("does NOT 301 app screens on ceyo.app — they 302 to the web app instead", async () => {
    const res = await landingHostResponse(new Request("https://ceyo.app/chat"));
    expect(res?.status).toBe(302);
    expect(res?.headers.get("location")).toBe("https://web.ceyo.si/chat");
  });
  it("does not redirect matra (marketer attribution must survive)", async () => {
    expect(await landingHostResponse(new Request("https://matra.ceyo.app/"))).not.toBeNull();
    // matra "/" serves the landing page, not a redirect.
    const res = await landingHostResponse(new Request("https://matra.ceyo.app/"));
    expect(res?.status).toBe(200);
    expect(await landingHostResponse(new Request("https://matra.ceyo.app/privacy"))).toBeNull();
    const chat = await landingHostResponse(new Request("https://matra.ceyo.app/chat"));
    expect(chat?.status).toBe(302);
    expect(chat?.headers.get("location")).toBe("https://web.ceyo.si/chat?ref=matra");
  });
});

describe("landingHostResponse — landing pages and redirects", () => {
  it("serves the landing page at / on ceyo.si", async () => {
    const res = await landingHostResponse(new Request("https://ceyo.si/"));
    expect(res?.status).toBe(200);
    const text = await res!.text();
    expect(text).toContain("ceyo.si");
  });
  it("serves the landing page for a ?lang=ar request", async () => {
    const res = await landingHostResponse(new Request("https://ceyo.si/?lang=ar"));
    expect(res?.status).toBe(200);
  });
  it("serves the landing page for an unknown lang value", async () => {
    const res = await landingHostResponse(new Request("https://ceyo.si/?lang=xx"));
    expect(res?.status).toBe(200);
  });
  it("leaves public pages on ceyo.si alone", async () => {
    for (const path of ["/privacy", "/terms", "/pricing", "/about", "/docs", "/en", "/sitemap.xml"]) {
      expect(await landingHostResponse(new Request(`https://ceyo.si${path}`))).toBeNull();
    }
  });
  it("302s app screens on ceyo.si to the web app, keeping the query", async () => {
    const res = await landingHostResponse(new Request("https://ceyo.si/settings?a=1&b=2"));
    expect(res?.status).toBe(302);
    expect(res?.headers.get("location")).toBe("https://web.ceyo.si/settings?a=1&b=2");
  });
  it.each([
    "/api/users",
    "/api",
    "/_next/static.js",
    "/lovable/x",
    "/@/pkg",
    "/src/main.ts",
    "/node_modules/pkg/index.js",
    "/assets/app.js",
    "/file.css",
    "/photo.png",
    "/a/b/c.jpg",
  ])("leaves non-page path %s alone", async (path) => {
    expect(await landingHostResponse(new Request(`https://ceyo.si${path}`))).toBeNull();
    expect(await landingHostResponse(new Request(`https://ceyo.app${path}`))).toBeNull();
  });
  it("a scoped path like /@scope/pkg is NOT treated as non-page (the @ branch needs / or end after it)", async () => {
    const res = await landingHostResponse(new Request("https://ceyo.si/@scope/pkg"));
    expect(res?.status).toBe(302);
    expect(res?.headers.get("location")).toBe("https://web.ceyo.si/@scope/pkg");
  });
  it("redirects a path with a dot in a middle segment but no file extension", async () => {
    // /v1.2/chat has no trailing extension, so NON_PAGE does not match it.
    const res = await landingHostResponse(new Request("https://ceyo.si/v1.2/chat"));
    expect(res?.status).toBe(302);
    expect(res?.headers.get("location")).toBe("https://web.ceyo.si/v1.2/chat");
  });
});

describe("withRobotsTag", () => {
  it("tags the Android shell noindex, nofollow", () => {
    const res = withRobotsTag(new Request("https://app.ceyo.si/"), html());
    expect(res.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  });
  it("tags private web-app screens noindex", () => {
    const res = withRobotsTag(new Request("https://web.ceyo.si/chat"), html());
    expect(res.headers.get("x-robots-tag")).toBe("noindex");
  });
  it("tags public web-app pages noindex (duplicates of ceyo.si)", () => {
    const res = withRobotsTag(new Request("https://web.ceyo.si/terms"), html());
    expect(res.headers.get("x-robots-tag")).toBe("noindex");
  });
  it("tags Lovable duplicate hosts noindex, nofollow", () => {
    const res = withRobotsTag(new Request("https://ceyo.lovable.app/pricing"), html());
    expect(res.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  });
  it("does not tag landing pages", () => {
    const res = withRobotsTag(new Request("https://ceyo.si/"), html());
    expect(res.headers.get("x-robots-tag")).toBeNull();
  });
  it("does not tag public pages proxied through the deployment alias", () => {
    for (const p of ["/", "/pricing", "/terms"]) {
      const res = withRobotsTag(new Request(`https://ceyo.vercel.app${p}`), html());
      expect(res.headers.get("x-robots-tag")).toBeNull();
    }
    const fwd = withRobotsTag(
      new Request("https://ceyo.vercel.app/pricing", { headers: { "x-forwarded-host": "ceyo.si" } }),
      html(),
    );
    expect(fwd.headers.get("x-robots-tag")).toBeNull();
  });
  it("still tags private screens proxied through the deployment alias", () => {
    for (const p of ["/chat", "/settings", "/auth"]) {
      const res = withRobotsTag(new Request(`https://ceyo.vercel.app${p}`), html());
      expect(res.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    }
    const web = withRobotsTag(
      new Request("https://ceyo.vercel.app/terms", { headers: { "x-forwarded-host": "web.ceyo.si" } }),
      html(),
    );
    expect(web.headers.get("x-robots-tag")).toBe("noindex");
  });
  it("does not tag non-HTML responses", () => {
    const res = withRobotsTag(new Request("https://app.ceyo.si/api/x"), json());
    expect(res.headers.get("x-robots-tag")).toBeNull();
  });
  it("does not tag HTML without a content-type header", () => {
    const res = withRobotsTag(new Request("https://app.ceyo.si/"), new Response("<p>x</p>"));
    expect(res.headers.get("x-robots-tag")).toBeNull();
  });
  it("tags HTML with a charset in the content type", () => {
    const res = withRobotsTag(new Request("https://app.ceyo.si/"), html());
    expect(res.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  });
  it("returns the same response object when no tag applies", () => {
    const original = html();
    expect(withRobotsTag(new Request("https://ceyo.si/"), original)).toBe(original);
  });
  it("preserves the response body when tagging", async () => {
    const res = withRobotsTag(new Request("https://app.ceyo.si/"), html("<p>hello</p>"));
    expect(await res.text()).toBe("<p>hello</p>");
    expect(res.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  });
});
