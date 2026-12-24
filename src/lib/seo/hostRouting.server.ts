/**
 * Host-level SEO handling that runs before the app renders:
 * - landing hosts serve "/" as full server-rendered HTML (search engines can read it);
 * - landing hosts send app screens straight to the web app instead of an empty shell;
 * - every HTML response gets the host's X-Robots-Tag (the Android shell and private
 *   web-app screens stay out of search results).
 */
import { bare, isKnownAppPath, isProductionHost, isPublicPath, landingRedirect, requestHostOrigin, robotsTagFor, surfaceFor } from "@/config/domains";

const NON_PAGE = /^\/(api|_|lovable|@|src|node_modules|assets)(\/|$)|\/[^/]+\.[a-z0-9]+$/i;

export async function landingHostResponse(request: Request): Promise<Response | null> {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const { url, host } = requestHostOrigin(request);
  // App hosts must not serve the marketing robots.txt/sitemap (web.ceyo.si
  // previously returned byte-identical copies, inviting duplicate indexing).
  if (surfaceFor(host) !== "landing") {
    if (isProductionHost(host) && url.pathname === "/robots.txt")
      return new Response("User-agent: *\nDisallow: /\n", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
    if (isProductionHost(host) && url.pathname === "/sitemap.xml")
      return new Response("Not found", { status: 404, headers: { "X-Robots-Tag": "noindex, nofollow" } });
    return null;
  }
  // Duplicate-domain canonicalisation: ceyo.app serves the exact same landing
  // as ceyo.si with no redirect, so search engines see two copies of every
  // public page. Public pages on ceyo.app 301 to the same path on ceyo.si
  // (the canonical host). App screens are NOT redirected here — they keep
  // their existing 302 to the web app below. matra.ceyo.app is excluded —
  // it carries marketer attribution (?ref=matra) that a bare host redirect
  // would drop. Asset and API paths (NON_PAGE) are left alone: they are not
  // indexable pages.
  const h = bare(host);
  if ((h === "ceyo.app" || h === "www.ceyo.app") && isPublicPath(url.pathname)) {
    return Response.redirect(`https://ceyo.si${url.pathname}${url.search}`, 301);
  }
  if (url.pathname === "/") {
    const m = await import("@/components/landing/serveLanding.server");
    const { isPageLang } = await import("@/components/landing/localePages");
    const asked = url.searchParams.get("lang");
    const lang = asked && isPageLang(asked) ? asked : m.langFromRequest(request);
    return m.landingResponse(request, { lang, root: true });
  }
  if (NON_PAGE.test(url.pathname)) return null;
  const to = landingRedirect(host, url.pathname, url.search);
  // Only known app screens move to the web app; invented URLs must 404
  // here instead of redirecting to a 200 SPA shell (soft 404, QA
  // fixes-main + SEO merge Dec 24, 2026). Known-app list lives in
  // src/config/domains.ts (isKnownAppPath) so it stays in one place.
  if (to && (url.pathname === "/" || isKnownAppPath(url.pathname))) return Response.redirect(to, 302);
  // Public paths fall through to their routes; everything else 404s.
  if (!isPublicPath(url.pathname)) return notFoundResponse();
  return null;
}

export function withRobotsTag(request: Request, response: Response): Response {
  const type = response.headers.get("content-type") || "";
  if (!type.includes("text/html")) return response;
  const { url, host } = requestHostOrigin(request);
  const tag = robotsTagFor(host, url.pathname);
  if (!tag) return response;
  const out = new Response(response.body, response);
  out.headers.set("X-Robots-Tag", tag);
  return out;
}

/** Minimal, honest 404 page for unknown landing-host URLs. */
export function notFoundResponse(): Response {
  return new Response("<!DOCTYPE html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><meta name=\"robots\" content=\"noindex,nofollow\"><title>Page not found — Ceyo</title></head><body style=\"margin:0;background:#000;color:#fff;font-family:system-ui,sans-serif;padding:64px 24px\"><h1>Page not found</h1><p>That page does not exist. <a style=\"color:#ffb59d\" href=\"/\">Ceyo home</a> · <a style=\"color:#ffb59d\" href=\"/pricing\">Pricing</a> · <a style=\"color:#ffb59d\" href=\"/docs\">Docs</a></p></body></html>", { status: 404, headers: { "Content-Type": "text/html; charset=utf-8", "X-Robots-Tag": "noindex,nofollow" } });
}
