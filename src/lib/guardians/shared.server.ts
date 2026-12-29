import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "@/lib/api/supabaseServerConfig";

/** Shared Guardian server helpers: service DB, probes, owner gate. */

export function serviceDb(): SupabaseClient | null {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.CEYO_SERVICE_ROLE_KEY;
  const url = process.env.SUPABASE_URL || process.env.CEYO_SUPABASE_URL || SUPABASE_URL;
  return key ? createClient(url, key, { auth: { persistSession: false } }) : null;
}

export type HttpProbe = {
  ok: boolean; status: number | null; latencyMs: number;
  headers: Record<string, string | null>; error: string | null; bodyStart: string;
};

export async function httpProbe(url: string, init?: RequestInit): Promise<HttpProbe> {
  const started = performance.now();
  try {
    const res = await fetch(url, {
      redirect: "follow",
      ...init,
      headers: { "user-agent": "CeyoGuardians/1.0", ...(init?.headers ?? {}) },
      signal: AbortSignal.timeout(15_000),
    });
    const text = await res.text().catch(() => "");
    const headers: Record<string, string | null> = {};
    for (const h of ["strict-transport-security", "content-security-policy", "x-frame-options", "x-content-type-options", "cache-control", "cf-cache-status"]) {
      headers[h] = res.headers.get(h);
    }
    return {
      ok: res.status < 400, status: res.status,
      latencyMs: performance.now() - started, headers, error: null,
      bodyStart: text.slice(0, 200),
    };
  } catch (error) {
    return {
      ok: false, status: null, latencyMs: performance.now() - started,
      headers: {}, error: error instanceof Error ? error.message : "probe failed", bodyStart: "",
    };
  }
}

/** Count-only table probe. Errors are reported, never hidden as zero. */
export async function tableCount(
  db: SupabaseClient | null, table: string,
): Promise<{ count: number | null; error: string | null; latencyMs: number | null }> {
  if (!db) return { count: null, error: "service key missing on this deployment", latencyMs: null };
  const started = performance.now();
  const { count, error } = await db.from(table).select("id", { head: true, count: "exact" }).limit(1);
  if (error) return { count: null, error: error.message, latencyMs: null };
  return { count: count ?? 0, error: null, latencyMs: performance.now() - started };
}

const OWNER_EMAILS = new Set([
  "mrelgizas@gmail.com", "elgizaoffical@gmail.com", "support@megsyai.com",
  "elgizanewio@gmail.com", "hello@ceyo.si", "support@ceyo.si",
]);

export async function requireOwner(request: Request): Promise<boolean> {
  const token = /^Bearer\s+(.+)$/i.exec(request.headers.get("authorization") || "")?.[1]?.trim();
  if (!token) return false;
  const { SUPABASE_PUBLISHABLE_KEY } = await import("@/lib/api/supabaseServerConfig");
  const db = createClient(
    process.env.SUPABASE_URL || SUPABASE_URL,
    process.env.SUPABASE_PUBLISHABLE_KEY || SUPABASE_PUBLISHABLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const { data, error } = await db.auth.getUser(token);
  const email = (data.user?.email || "").toLowerCase();
  const envOwner = (process.env.CEYO_OWNER_EMAIL || "").toLowerCase();
  return !error && !!email && (OWNER_EMAILS.has(email) || email === envOwner);
}

export const guardianJson = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
