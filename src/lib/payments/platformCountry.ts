import { DEPLOYMENT_HOSTS, isProductionHost, requestHostOrigin } from "@/config/domains";

const isoCountry = (value: string | null): string | null => {
  const h = (value ?? "").trim().toUpperCase();
  return /^[A-Z]{2}$/.test(h) && h !== "XX" ? h : null;
};

/**
 * Visitor country from platform headers only.
 *
 * cf-ipcountry is trustworthy on *.ceyo.si (Cloudflare overwrites it) and
 * behind ceyo-proxy: the worker sets it from request.cf.country and forwards
 * the visitor host as x-forwarded-host, while the origin URL is the Vercel
 * alias. A direct *.vercel.app hit can spoof cf-ipcountry, so that header is
 * ignored unless the worker also named one of our production hosts.
 * x-vercel-ip-country is the Vercel fallback (and is also overwritten by
 * ceyo-proxy with the real visitor country).
 */
export function platformCountry(request: Request): string | null {
  const urlHost = new URL(request.url).hostname.toLowerCase();
  const visitorHost = requestHostOrigin(request).host;
  const onCloudflareZone = urlHost === "ceyo.si" || urlHost.endsWith(".ceyo.si");
  const workerForwarded = (DEPLOYMENT_HOSTS as readonly string[]).includes(urlHost) && isProductionHost(visitorHost);
  const cf = isoCountry(request.headers.get("cf-ipcountry"));
  if ((onCloudflareZone || workerForwarded) && cf) return cf;
  return isoCountry(request.headers.get("x-vercel-ip-country"));
}
