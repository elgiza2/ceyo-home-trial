import { createFileRoute } from "@tanstack/react-router";

const noStore = { "Cache-Control": "no-store" };

/**
 * POST /api/cross/shodi-purchase — vice versa.
 * Auth: the user's Ceyo access token as `Authorization: Bearer <token>`.
 * Body: { purchaseToken: string, productId?: "plus_monthly" | "plus_yearly" }
 * The Shodi Plus purchase is verified server-side against Google Play
 * (package si.ceyo.waneesa) and grants Ceyo Plus free until the Play period
 * ends. Safe to call on every purchase, restore and app launch.
 * Contract: docs/cross-shodi-auth.md
 */
async function handle(request: Request) {
  const { authenticate } = await import("@/lib/ceyo/auth.server");
  const auth = await authenticate(request).catch(() => null);
  if (!auth) return Response.json({ error: "Please sign in", code: "unauthorized" }, { status: 401, headers: noStore });
  const body = (await request.json().catch(() => null)) as { purchaseToken?: unknown; productId?: unknown } | null;
  const purchaseToken = typeof body?.purchaseToken === "string" ? body.purchaseToken.trim() : "";
  const productId = typeof body?.productId === "string" ? body.productId.trim() : "";
  if (purchaseToken.length < 10 || purchaseToken.length > 4096 || (productId && !["plus_monthly", "plus_yearly"].includes(productId))) {
    return Response.json({ error: "Invalid purchase", code: "invalid_purchase" }, { status: 400, headers: noStore });
  }
  const { linkShodiPurchase } = await import("@/lib/cross/entitlement.server");
  const { PaymentsUnavailable } = await import("@/lib/payments/kashier.server");
  try {
    const result = await linkShodiPurchase(auth.userId, purchaseToken, productId);
    if (!result.ok) {
      return Response.json({ ok: false, code: result.reason }, { status: 402, headers: noStore });
    }
    return Response.json({
      ok: true,
      granted: result.granted,
      productId: result.productId,
      expiresAt: result.expiresAt,
      ceyo: { tier: result.entitlement.ceyoTier, paid: result.entitlement.ceyoPaid },
      shodi: { plus: result.entitlement.shodiPlus, source: result.entitlement.shodiSource },
    }, { headers: noStore });
  } catch (e) {
    if (e instanceof PaymentsUnavailable) {
      return Response.json({ ok: false, code: "play_not_configured" }, { status: 503, headers: noStore });
    }
    return Response.json({ ok: false, code: "unavailable" }, { status: 503, headers: noStore });
  }
}

export const Route = createFileRoute("/api/cross/shodi-purchase")({
  server: { handlers: { POST: async ({ request }) => handle(request) } },
});
