import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { httpsCanonicalUrl } from "./lib/security/httpsRedirect";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

/** Security headers on every response, regardless of hosting platform
 *  (vercel.json headers do not apply on Lovable/Cloudflare hosting). */
function withSecurityHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  if (!headers.has("strict-transport-security"))
    headers.set("strict-transport-security", "max-age=63072000; includeSubDomains; preload");
  if (!headers.has("x-content-type-options")) headers.set("x-content-type-options", "nosniff");
  // Full CSP (security audit 1/4 Part A #3): the previous frame-ancestors-only
  // policy left script-src unrestricted on the live SSR path, and the fuller
  // vercel.json policy never reaches browsers on Lovable/Cloudflare hosting.
  // Keep this string identical to vercel.json. 'unsafe-inline' script/style
  // stays until inline boot/tracking scripts move to nonces/hashes.
  if (!headers.has("content-security-policy"))
    headers.set(
      "content-security-policy",
      "default-src 'self'; script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://connect.facebook.net https://www.clarity.ms https://telegram.org https://s.adroll.com https://analytics.tiktok.com https://static.cloudflareinsights.com https://d8j0ntlcm91z4.cloudfront.net; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://db.onlinewebfonts.com https://cdnjs.cloudflare.com; font-src 'self' data: blob: https://fonts.gstatic.com https://res.cloudinary.com https://db.onlinewebfonts.com https://cdnjs.cloudflare.com https://d8j0ntlcm91z4.cloudfront.net; img-src 'self' data: blob: https:; media-src 'self' blob: data: https:; connect-src 'self' https://*.supabase.co wss://*.supabase.co https://www.google-analytics.com https://*.googletagmanager.com https://connect.facebook.net https://graph.facebook.com https://*.clarity.ms https://s.adroll.com https://d.adroll.com https://api.telegram.org https://api.coingecko.com https://api.coinpaprika.com https://api.coinlore.net https://api.binance.com https://analytics.tiktok.com https://static.cloudflareinsights.com https://cloudflareinsights.com https://open.er-api.com https://*.sentry.io https://*.ingest.sentry.io https://d8j0ntlcm91z4.cloudfront.net https://*.livekit.cloud wss://*.livekit.cloud https://api.mixpanel.com https://api.anam.ai wss://*.anam.ai https://*.dodopayments.com; frame-src 'self' blob: https://checkout.kashier.io https://*.kashier.io https://checkout.dodopayments.com https://*.dodopayments.com https://www.youtube.com https://www.youtube-nocookie.com; worker-src 'self' blob:; manifest-src 'self'; frame-ancestors 'self' https://*.lovableproject.com https://*.lovable.dev; object-src 'none'; base-uri 'self'; form-action 'self' https://checkout.kashier.io https://checkout.dodopayments.com",
    );
  if (!headers.has("referrer-policy"))
    headers.set("referrer-policy", "strict-origin-when-cross-origin");
  if (!headers.has("permissions-policy"))
    headers.set(
      "permissions-policy",
      'camera=(self), microphone=(self), geolocation=(), payment=(self "https://checkout.kashier.io" "https://checkout.dodopayments.com")',
    );
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      // http -> https / www -> apex in one 308 hop (Part A #4); 308 keeps
      // method+body. Cloudflare "Always Use HTTPS" is still required for
      // requests that never reach this entry (cache/origin).
      const canonical = httpsCanonicalUrl(request);
      if (canonical) return withSecurityHeaders(Response.redirect(canonical, 308));
      const seo = await import("./lib/seo/hostRouting.server");
      const landing = await seo.landingHostResponse(request);
      if (landing) return withSecurityHeaders(landing);
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return withSecurityHeaders(seo.withRobotsTag(request, await normalizeCatastrophicSsrResponse(response)));
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};
