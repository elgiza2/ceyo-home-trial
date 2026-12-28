import { createFileRoute } from "@tanstack/react-router";
import { NATIVE_API_VERSION, noStore } from "@/lib/native/voiceApiWire";

/**
 * Voice Control checkout (API v1, Kashier only).
 * POST { plan: "voice" | "pro" } -> server-priced pending order + web
 *   checkout URL. Any price/amount in the body are ignored.
 * GET ?order=<id> (owner, pending only) -> Kashier payment parameters for
 *   the web checkout page. Card data is never collected in the app.
 */
function error(status: number, code: string, message: string) {
  return Response.json({ version: NATIVE_API_VERSION, error: { code, message } }, { status, headers: noStore });
}

async function authUser(request: Request) {
  const { authenticate } = await import("@/lib/ceyo/auth.server");
  return authenticate(request).catch(() => null);
}

async function handlePost(request: Request) {
  const auth = await authUser(request);
  if (!auth) return error(401, "unauthorized", "Please sign in");
  const body = await request.json().catch(() => null);
  const { createVoiceControlCheckout } = await import("@/lib/voiceControl/checkout.server");
  try {
    const result = await createVoiceControlCheckout(auth.userId, body, new URL(request.url).origin);
    if ("error" in result) return error(result.error.status, result.error.code, result.error.message);
    return Response.json(result, { headers: noStore });
  } catch {
    return error(503, "payments_unavailable", "Payments are unavailable right now. Please try again later.");
  }
}

async function handleGet(request: Request) {
  const auth = await authUser(request);
  if (!auth) return error(401, "unauthorized", "Please sign in");
  const orderId = new URL(request.url).searchParams.get("order") || "";
  const { getVoiceControlCheckoutParams } = await import("@/lib/voiceControl/checkout.server");
  try {
    const params = await getVoiceControlCheckoutParams(auth.userId, orderId, new URL(request.url).origin);
    if (!params) return error(404, "order_not_found", "This order was not found or is no longer payable");
    return Response.json(params, { headers: noStore });
  } catch {
    return error(503, "payments_unavailable", "Payments are unavailable right now. Please try again later.");
  }
}

export const Route = createFileRoute("/api/native/voice-control/checkout")({ server: { handlers: {
  GET: ({ request }) => handleGet(request),
  POST: ({ request }) => handlePost(request),
} } });
