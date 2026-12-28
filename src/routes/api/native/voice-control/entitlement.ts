import { createFileRoute } from "@tanstack/react-router";
import { NATIVE_API_VERSION, noStore } from "@/lib/native/voiceApiWire";

/**
 * GET /api/native/voice-control/entitlement (API v1)
 * Auth: `Authorization: Bearer <Supabase access token>`.
 * Server-truth plan/status/catalogue; the client never supplies any of it.
 */
async function handle(request: Request) {
  const { authenticate } = await import("@/lib/ceyo/auth.server");
  const auth = await authenticate(request).catch(() => null);
  if (!auth) {
    return Response.json(
      { version: NATIVE_API_VERSION, error: { code: "unauthorized", message: "Please sign in" } },
      { status: 401, headers: noStore },
    );
  }
  const { getEntitlementRow, getFreeCallsUsedToday, entitlementPayload } =
    await import("@/lib/voiceControl/entitlement.server");
  const [row, freeUsed] = await Promise.all([
    getEntitlementRow(auth.userId),
    getFreeCallsUsedToday(auth.userId).catch(() => 0),
  ]);
  return Response.json(entitlementPayload(row, process.env, new Date(), freeUsed), { headers: noStore });
}

export const Route = createFileRoute("/api/native/voice-control/entitlement")({ server: { handlers: {
  GET: ({ request }) => handle(request),
} } });
