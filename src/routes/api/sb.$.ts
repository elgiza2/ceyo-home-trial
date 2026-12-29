import { createFileRoute } from "@tanstack/react-router";

// Same-origin relay to the public Supabase API for browsers whose network blocks *.supabase.co.
// It only forwards public API paths; the caller's own apikey/bearer decide what Supabase allows.
const ALLOWED = /^(auth|rest|storage|functions)\/v1\//;
const DROP = new Set(["host", "cookie", "connection", "content-length", "accept-encoding", "origin", "referer"]);

// Relay errors must be JSON in the shape Supabase clients parse (msg), never
// plain text: a bare "Forbidden" body made supabase-js throw
// `Unexpected token 'F', "Forbidden" is not valid JSON` in the auth UI.
function jsonError(status: number, msg: string) {
  return new Response(JSON.stringify({ code: status, error_code: msg.toLowerCase().replace(/[^a-z]+/g, "_"), msg }), {
    status, headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

async function relay({ request, params }: { request: Request; params: { _splat?: string } }) {
  let path = params._splat || "";
  try { path = decodeURIComponent(path); } catch { return jsonError(404, "Not found"); }
  if (!ALLOWED.test(path) || path.split("/").some((seg) => seg === ".." || seg === ".") || path.includes("\\")) {
    return jsonError(404, "Not found");
  }
  // Browser calls must come from our own origins (native clients send no
  // Origin); a cross-site page must not use this as an open Supabase proxy.
  const origin = request.headers.get("origin");
  if (origin) {
    try {
      const o = new URL(origin);
      // No wildcard *.vercel.app / *.lovable.app: anyone can deploy there,
      // which would turn this into an open Supabase proxy for arbitrary
      // apps. Only our exact deployment hosts are allowed.
      const ok = o.hostname === "ceyo.si" || o.hostname.endsWith(".ceyo.si")
        || o.hostname === "localhost" || o.hostname === "127.0.0.1"
        || o.hostname === "ceyo.vercel.app"
        || o.hostname === "ceyo-review-aghh.vercel.app";
      if (!ok) return jsonError(403, "Forbidden");
    } catch { return jsonError(403, "Forbidden"); }
  }
  if (Number(request.headers.get("content-length") || 0) > 25 * 1024 * 1024) {
    return jsonError(413, "Payload too large");
  }
  // Public project URL (already in the browser bundle): the relay must keep
  // working on hosts where only the browser VITE_* vars were configured,
  // otherwise browsers that once fell back to the relay stay broken forever.
  const base = ((process.env["SUPABASE_URL"] || process.env["CEYO_SUPABASE_URL"]) || "https://kcrssdgsefhpzoidlhhm.supabase.co").replace(/\/+$/, "");
  const target = `${base}/${path}${new URL(request.url).search}`;
  const headers = new Headers();
  request.headers.forEach((v, k) => { if (!DROP.has(k.toLowerCase()) && !k.toLowerCase().startsWith("cf-") && !k.toLowerCase().startsWith("x-forwarded")) headers.set(k, v); });
  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  const res = await fetch(target, { method: request.method, headers, body: hasBody ? request.body : undefined, // @ts-expect-error duplex required for streaming bodies in Node fetch
    duplex: hasBody ? "half" : undefined, redirect: "manual" });
  const out = new Headers(res.headers);
  out.delete("content-encoding"); out.delete("content-length"); out.delete("set-cookie");
  out.set("cache-control", "no-store");
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: out });
}

export const Route = createFileRoute("/api/sb/$")({ server: { handlers: {
  GET: relay, POST: relay, PUT: relay, PATCH: relay, DELETE: relay, HEAD: relay, OPTIONS: relay,
} } });
