/**
 * Server-only Kashier webhook for Voice Control orders.
 * Verification mirrors handleKashierWebhook in
 * src/lib/payments/kashier.server.ts exactly:
 *  - x-kashier-signature = HMAC-SHA256 hex (payment API key) over the sorted
 *    signatureKeys as `k=v&k=v` (raw and encodeURIComponent variants tried).
 *  - merchantOrderId + status MUST be pinned in signatureKeys (the list is
 *    attacker-supplied; without pinning, a signature over harmless fields
 *    could be replayed with a modified order/status).
 *  - Only SUCCESS/PAID grants, and only when amount/currency match the
 *    server-priced voice_payment_orders row exactly. A mismatch keeps the
 *    order pending for manual review (never failed, never granted).
 *  - Granting is voice_grant_entitlement: pending -> paid exactly once, so
 *    a duplicate webhook returns granted=false and extends nothing.
 * Policy decisions live in decideWebhook (plans.ts, unit-tested).
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { captureServerError } from "@/lib/observability/server.server";
import { hmacHex, kashierKeys, safeEqual } from "./checkout.server";
import { decideWebhook } from "./plans";

const db = () => supabaseAdmin as any;

export async function handleVoiceControlKashierWebhook(
  raw: string,
  signature: string,
): Promise<{ ok: boolean; status: number; granted?: boolean }> {
  const { apiKey } = await kashierKeys();
  const event = JSON.parse(raw) as { event?: string; data?: Record<string, unknown> };
  const data = event.data ?? {};
  const signed = Array.isArray(data.signatureKeys)
    ? (data.signatureKeys as unknown[]).filter((k): k is string => typeof k === "string").sort()
    : [];
  if (!signed.length || !signature) return { ok: false, status: 401 };
  const pairs = signed.map((k) => [k, String(data[k] ?? "")] as const);
  const candidates = [
    pairs.map(([k, v]) => `${k}=${v}`).join("&"),
    pairs.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&"),
  ];
  let signatureValid = false;
  for (const c of candidates) {
    if (safeEqual(await hmacHex(apiKey, c), signature.toLowerCase())) signatureValid = true;
  }

  const orderId = String(data.merchantOrderId ?? "");
  const { data: order } = signatureValid
    ? await db()
        .from("voice_payment_orders")
        .select("id,amount_egp,currency,status,user_id,plan")
        .eq("id", orderId)
        .maybeSingle()
    : { data: null };

  const decision = decideWebhook({
    signatureValid,
    signedKeys: signed,
    status: String(data.status ?? ""),
    amount: data.amount,
    currency: data.currency,
    order: order
      ? { id: order.id, amountEgp: Number(order.amount_egp), currency: order.currency, status: order.status }
      : null,
  });

  if (decision.action === "reject") return { ok: false, status: 401 };
  if (decision.action === "keep_pending_review") {
    // Money may have moved but does not match the server-priced order:
    // keep pending for manual review/refund and alert. Never settle.
    void captureServerError("[voice-control kashier] SUCCESS webhook amount/currency mismatch; order kept pending for review", {
      order_id: orderId,
      expected_amount: Number(order.amount_egp),
      currency: order.currency,
    });
    return { ok: true, status: 200, granted: false };
  }
  if (decision.action === "grant") {
    const ref = String(data.transactionId ?? data.kashierOrderId ?? orderId);
    const settled = await db().rpc("voice_grant_entitlement", { p_order: orderId, p_ref: ref });
    if (settled.error) throw new Error("Payment settlement failed");
    // granted=false on replay: already paid, nothing extended twice.
    return { ok: true, status: 200, granted: settled.data === true };
  }
  if (decision.action === "mark_failed") {
    await db().from("voice_payment_orders").update({ status: "failed" }).eq("id", orderId).eq("status", "pending");
  }
  return { ok: true, status: 200, granted: false };
}
