// Ceyo edge worker v2 (Dec 24) — routes EXACTLY:
//   ceyo.si/*   www.ceyo.si/*   web.ceyo.si/*
// Do NOT add *.ceyo.si (frontdesk/shodi/agency = own Vercel projects;
// booking.ceyo.si is a separate pending decision, untouched here).
// 1) www -> apex https in ONE hop, any scheme, path+query preserved, port stripped
// 2) http -> https same host (apex + web)
// 3) web.ceyo.si: X-Robots-Tag noindex on every response,
//    /robots.txt = Disallow: /, /sitemap.xml = 404
// 4) x-forwarded-host/-proto set (not appended) so origin host-routing
//    can tell apex from web and clients cannot spoof them.
// Redirect status: 301 for GET/HEAD (SEO canonical), 308 for other
// methods so a POST body/method is never silently downgraded to GET.
const APEX = "ceyo.si", WWW = "www.ceyo.si", WEB = "web.ceyo.si";
const NOINDEX = "noindex, nofollow";
function redirect(url, method) {
  url.protocol = "https:";
  url.port = "";
  return Response.redirect(url.toString(), method === "GET" || method === "HEAD" ? 301 : 308);
}
export default {
  async fetch(request) {
    const url = new URL(request.url);
    const host = url.hostname.toLowerCase();
    // Defense in depth: if a route is ever added too broadly, other
    // hosts pass through completely untouched.
    if (host !== APEX && host !== WWW && host !== WEB) return fetch(request);
    if (host === WWW) { url.hostname = APEX; return redirect(url, request.method); }
    if (url.protocol === "http:") return redirect(url, request.method);
    if (host === WEB && url.pathname === "/robots.txt") {
      return new Response("User-agent: *\nDisallow: /\n", {
        headers: { "content-type": "text/plain; charset=utf-8",
                   "x-robots-tag": NOINDEX, "cache-control": "no-store" } });
    }
    if (host === WEB && url.pathname === "/sitemap.xml") {
      return new Response("Not found", { status: 404,
        headers: { "content-type": "text/plain; charset=utf-8",
                   "x-robots-tag": NOINDEX, "cache-control": "no-store" } });
    }
    const headers = new Headers(request.headers);
    headers.set("x-forwarded-host", host);
    headers.set("x-forwarded-proto", "https");
    const origin = await fetch(new Request(request, { headers }));
    if (host !== WEB) return origin;
    // WebSocket upgrade: body must be null and the socket passed through,
    // otherwise chat realtime breaks. Header still applies.
    if (origin.webSocket) {
      const h = new Headers(origin.headers); h.set("x-robots-tag", NOINDEX);
      return new Response(null, { status: origin.status, headers: h, webSocket: origin.webSocket });
    }
    // Null-body statuses throw if constructed with a body.
    const nullBody = [101, 204, 205, 304].includes(origin.status);
    const res = new Response(nullBody ? null : origin.body, origin);
    res.headers.set("x-robots-tag", NOINDEX);
    return res;
  },
};
