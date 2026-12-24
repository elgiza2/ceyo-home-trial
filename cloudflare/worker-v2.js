// ceyo-proxy v2 — PREPARED LOCALLY, NOT DEPLOYED (2026-12-22 review)
// Fixes vs v1 (worker.py): CTA/body links that point at ceyo.vercel.app are
// rewritten to the host the visitor actually used; Set-Cookie Domain for the
// Vercel host is stripped so sessions stick on ceyo.si; www 301s to apex.
// Deploying this + adding the www route/DNS is a production change and needs
// Hamza's go (see RUNBOOK-AR.md). No secrets in this file.
const ORIGIN = "ceyo.vercel.app";
const APEX = "ceyo.si";

export default {
  async fetch(request) {
    const url = new URL(request.url);

    if (url.hostname === "www." + APEX) {
      url.hostname = APEX;
      return Response.redirect(url.toString(), 301);
    }

    const target = new URL(url.pathname + url.search, "https://" + ORIGIN);
    const headers = new Headers(request.headers);
    headers.set("x-forwarded-host", url.hostname);
    headers.set("x-forwarded-proto", "https");
    headers.delete("host");
    const init = { method: request.method, headers, redirect: "manual" };
    if (request.method !== "GET" && request.method !== "HEAD") init.body = request.body;

    const res = await fetch(target.toString(), init);
    const out = new Headers(res.headers);

    const loc = out.get("location");
    if (loc) {
      try {
        const l = new URL(loc, target);
        if (l.hostname === ORIGIN) { l.hostname = url.hostname; out.set("location", l.toString()); }
      } catch (e) {}
    }

    const cookies = typeof out.getSetCookie === "function" ? out.getSetCookie() : [];
    if (cookies.length) {
      out.delete("set-cookie");
      for (const c of cookies) {
        out.append("set-cookie", c.replace(new RegExp(";\\s*Domain=" + ORIGIN.replace(/\./g, "\\."), "i"), ""));
      }
    }

    const type = out.get("content-type") || "";
    const textual = /^(text\/|application\/(json|javascript|xml))/.test(type);
    if (!textual || !res.body) {
      return new Response(res.body, { status: res.status, statusText: res.statusText, headers: out });
    }
    const body = (await res.text())
      .split("https://" + ORIGIN).join("https://" + url.hostname)
      .split("//" + ORIGIN).join("//" + url.hostname);
    out.delete("content-length");
    out.delete("content-encoding");
    return new Response(body, { status: res.status, statusText: res.statusText, headers: out });
  },
};
