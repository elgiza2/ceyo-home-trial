import { createFileRoute } from "@tanstack/react-router";

const noStore = { "Cache-Control": "no-store" };

/**
 * GET /api/cross/entitlement — one account, both apps.
 * Auth: the user's Ceyo access token as `Authorization: Bearer <token>`.
 * Any paid Ceyo plan unlocks Shodi Plus free; a linked Shodi Plus purchase
 * shows up here as Ceyo Plus. Contract: docs/cross-shodi-auth.md
 */
async function handle(request: Request) {
  const { authenticate } = await import("@/lib/ceyo/auth.server");
  const auth = await authenticate(request).catch(() => null);
  if (!auth) return Response.json({ error: "Please sign in", code: "unauthorized" }, { status: 401, headers: noStore });
  const { readCrossEntitlement } = await import("@/lib/cross/entitlement.server");
  const e = await readCrossEntitlement(auth.userId).catch(() => null);
  if (!e) return Response.json({ error: "Entitlement unavailable", code: "unavailable" }, { status: 503, headers: noStore });
  return Response.json({
    userId: auth.userId,
    ceyo: { tier: e.ceyoTier, paid: e.ceyoPaid },
    shodi: { plus: e.shodiPlus, source: e.shodiSource },
    expiresAt: e.expiresAt,
  }, { headers: noStore });
}

export const Route = createFileRoute("/api/cross/entitlement")({
  server: { handlers: { GET: async ({ request }) => handle(request), POST: async ({ request }) => handle(request) } },
});
