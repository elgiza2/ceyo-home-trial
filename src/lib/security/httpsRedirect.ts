/**
 * http -> https + www -> apex canonicalisation for production hosts only
 * (security audit 1/4 Part A #4, Dec 24 2026). Returns the absolute https
 * URL to 308-redirect to, or null when no redirect applies.
 * - localhost / preview / deployment-alias hosts are never touched.
 * - x-forwarded-host is trusted only when it names a production host
 *   (same rule as requestHostOrigin in @/config/domains); the redirect
 *   target host is always derived from that allowlist, never reflected.
 * - Scheme comes from x-forwarded-proto (Cloudflare/Vercel terminate TLS),
 *   falling back to the request URL scheme. A spoofed "http" only causes
 *   a same-host https redirect; a spoofed "https" can suppress the
 *   redirect, so Cloudflare "Always Use HTTPS" is still required.
 */
const PRODUCTION_HOSTS = new Set([
  "ceyo.si", "www.ceyo.si", "web.ceyo.si", "app.ceyo.si",
  "telegram.ceyo.si", "api.ceyo.si", "startups.ceyo.si", "computer.ceyo.si",
  "ceyo.app", "www.ceyo.app", "matra.ceyo.app",
]);

const WWW_TO_APEX: Record<string, string> = {
  "www.ceyo.si": "ceyo.si",
  "www.ceyo.app": "ceyo.app",
};

export function httpsCanonicalUrl(request: Request): string | null {
  const url = new URL(request.url);
  const forwarded = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim().toLowerCase();
  const host = forwarded && PRODUCTION_HOSTS.has(forwarded.replace(/:\d+$/, ""))
    ? forwarded.replace(/:\d+$/, "")
    : url.hostname.toLowerCase();
  if (!PRODUCTION_HOSTS.has(host)) return null;
  const proto = (request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase()
    || url.protocol.replace(/:$/, ""));
  const apex = WWW_TO_APEX[host];
  if (proto !== "http" && !apex) return null;
  return `https://${apex ?? host}${url.pathname}${url.search}`;
}


export function httpsRedirect(request: Request): Response | null {
  const target = httpsCanonicalUrl(request);
  return target ? Response.redirect(target, 308) : null;
}

export const SECURITY_CSP =
  "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://challenges.cloudflare.com https://telegram.org https://connect.facebook.net https://www.googletagmanager.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob: https:; media-src 'self' blob: https:; connect-src 'self' https: wss:; worker-src 'self' blob:; frame-src 'self' https://challenges.cloudflare.com https://www.youtube.com https://www.youtube-nocookie.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self' https://accounts.google.com; object-src 'none'; upgrade-insecure-requests";
