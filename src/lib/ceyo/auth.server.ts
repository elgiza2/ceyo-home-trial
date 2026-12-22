import { createClient } from "@supabase/supabase-js";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/api/supabaseServerConfig";

/** True when the account has a verified MFA factor but this token only
 *  proved the first factor (aal1). The browser challenge alone is not a
 *  gate: a stolen password must not reach the API by skipping the UI. */
export function mfaChallengeRequired(
  user: { factors?: Array<{ status?: string }> | null },
  token: string,
): boolean {
  const hasVerifiedFactor = (user.factors ?? []).some((f) => f?.status === "verified");
  if (!hasVerifiedFactor) return false;
  try {
    const payload = token.split(".")[1];
    if (!payload) return true;
    const json = JSON.parse(Buffer.from(payload.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8")) as { aal?: string };
    return json.aal !== "aal2";
  } catch {
    return true;
  }
}

export async function authenticate(request: Request) {
  const auth = request.headers.get("authorization") || "";
  const token = /^Bearer\s+(.+)$/i.exec(auth.trim())?.[1]?.trim() || "";
  if (!token) throw new Error("Please sign in");
  // The project URL and publishable key are public values already shipped in
  // the browser bundle (see supabaseServerConfig), so a host that only set
  // the browser VITE_* vars must not break every /api route (chat, billing,
  // usage, integrations). Server env vars still win when present.
  const url = (process.env.SUPABASE_URL || process.env.CEYO_SUPABASE_URL) || SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY || SUPABASE_PUBLISHABLE_KEY;
  const db = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) throw new Error("Please sign in");
  if (mfaChallengeRequired(data.user, token)) throw new Error("MFA verification required");
  return { db, userId: data.user.id, appMetadata: (data.user.app_metadata ?? {}) as Record<string, unknown> };
}
