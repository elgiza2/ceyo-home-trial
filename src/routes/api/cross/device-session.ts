import { createFileRoute } from "@tanstack/react-router";

const noStore = { "Cache-Control": "no-store" };

/**
 * POST /api/cross/device-session — auth gateway handoff for the Shodi app.
 * Called only by the signed-in /auth/shodi page with a FRESH Ceyo session;
 * returns a separate refreshable session for the Shodi app (so neither app
 * rotates the other's refresh token) plus the cross entitlement.
 * Contract: docs/cross-shodi-auth.md
 */
function issuedRecently(header: string) {
  try {
    const payload = header.replace(/^Bearer\s+/i, "").split(".")[1] ?? "";
    const { iat } = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/"))) as { iat?: number };
    return typeof iat === "number" && Date.now() / 1000 - iat < 20 * 60;
  } catch {
    return false;
  }
}

async function handle(request: Request) {
  const { authenticate } = await import("@/lib/ceyo/auth.server");
  const auth = await authenticate(request).catch(() => null);
  if (!auth) return Response.json({ error: "Please sign in", code: "unauthorized" }, { status: 401, headers: noStore });
  if (!issuedRecently(request.headers.get("authorization") ?? "")) {
    return Response.json({ error: "Please sign in again", code: "stale_session" }, { status: 401, headers: noStore });
  }
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: user, error: userError } = await supabaseAdmin.auth.admin.getUserById(auth.userId);
  const email = user?.user?.email;
  if (userError || !email) return Response.json({ error: "This account cannot use Shodi sign-in yet", code: "no_email" }, { status: 409, headers: noStore });
  const { data: link, error: linkError } = await supabaseAdmin.auth.admin.generateLink({ type: "magiclink", email });
  const tokenHash = link?.properties?.hashed_token;
  if (linkError || !tokenHash || link.user?.id !== auth.userId) {
    return Response.json({ error: "Could not start the Shodi session", code: "unavailable" }, { status: 502, headers: noStore });
  }
  const { createClient } = await import("@supabase/supabase-js");
  const { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } = await import("@/lib/api/supabaseServerConfig");
  const url = process.env.SUPABASE_URL || process.env.CEYO_SUPABASE_URL || SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY || SUPABASE_PUBLISHABLE_KEY;
  const anon = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await anon.auth.verifyOtp({ token_hash: tokenHash, type: "magiclink" });
  const session = data?.session;
  if (error || !session || session.user.id !== auth.userId) {
    return Response.json({ error: "Could not start the Shodi session", code: "unavailable" }, { status: 502, headers: noStore });
  }
  const { readCrossEntitlement } = await import("@/lib/cross/entitlement.server");
  const e = await readCrossEntitlement(auth.userId).catch(() => null);
  return Response.json({
    userId: auth.userId,
    email,
    accessToken: session.access_token,
    refreshToken: session.refresh_token,
    expiresAt: session.expires_at ?? Math.floor(Date.now() / 1000) + 3000,
    ceyo: { tier: e?.ceyoTier ?? null, paid: e?.ceyoPaid ?? false },
    shodi: { plus: e?.shodiPlus ?? false, source: e?.shodiSource ?? null },
    entitlementExpiresAt: e?.expiresAt ?? null,
  }, { headers: noStore });
}

export const Route = createFileRoute("/api/cross/device-session")({
  server: { handlers: { POST: async ({ request }) => handle(request) } },
});
