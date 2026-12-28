/**
 * Server-only Voice Control checkout (Kashier only, owner decision Dec 28).
 *
 * Follows src/lib/payments/kashier.server.ts patterns exactly:
 *  - keys() loads the signing pair from Supabase Vault RPC
 *    read_kashier_credentials, falling back to the provider_api_keys pool
 *    (kashier_merchant_id / kashier_api_key). NOTE: keys()/hmacHex are not
 *    exported from kashier.server.ts, so they are duplicated here verbatim
 *    in behaviour to avoid modifying that file; exporting them from
 *    kashier.server.ts and importing here is the preferred cleanup at apply
 *    time (see APPLY.md).
 *  - EGP amount via the existing usdToEgp() (live FX, sane-band fallback).
 *  - Order hash: HMAC-SHA256 hex over `/?payment=<merchant>.<order>.<amount>.EGP`,
 *    same string createKashierOrder signs for card checkout.
 *  - FEP endpoint https://fep.kashier.io/v3/orders/ (Direct API PAY).
 *
 * The client only names a plan. Price comes from plans.ts; any
 * price/amount in the request body are never read.
 * No card data is collected in the app or stored/logged anywhere here:
 * payment happens on the web page /voice-control/checkout.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { getProviderKey } from "@/lib/keys/providerKey.server";
import { PaymentsUnavailable, usdToEgp } from "@/lib/payments/kashier.server";
import { decideCheckout, priceForPlan, type CheckoutDecision } from "./plans";

const db = () => supabaseAdmin as any;
export const KASHIER_FEP = "https://fep.kashier.io/v3/orders/";

export async function hmacHex(secret: string, message: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Same loader as kashier.server.ts keys(): Vault first, provider pool fallback. */
export async function kashierKeys() {
  const { data, error } = await supabaseAdmin.rpc("read_kashier_credentials");
  if (error) throw new PaymentsUnavailable("Kashier credential storage is unavailable");
  if (data && typeof data === "object" && !Array.isArray(data)) {
    const merchantId = typeof data.KASHIER_MERCHANT_ID === "string" ? data.KASHIER_MERCHANT_ID.trim() : "";
    const apiKey = typeof data.KASHIER_PAYMENT_API_KEY === "string" ? data.KASHIER_PAYMENT_API_KEY.trim() : "";
    if (merchantId && apiKey) return { merchantId, apiKey };
  }
  if (data && typeof data === "object" && !Array.isArray(data) && Object.keys(data).length) {
    throw new PaymentsUnavailable("Kashier Vault configuration is incomplete");
  }
  const [merchantId, apiKey] = await Promise.all([getProviderKey("kashier_merchant_id"), getProviderKey("kashier_api_key")]);
  if (!merchantId?.trim() || !apiKey?.trim()) throw new PaymentsUnavailable("Kashier is not configured");
  return { merchantId: merchantId.trim(), apiKey: apiKey.trim() };
}

export type CheckoutCreated = {
  version: 1;
  orderId: string;
  checkoutUrl: string;
  amountEgp: number;
  currency: "EGP";
  usd: number;
};

/** POST /api/native/voice-control/checkout — create a pending server-priced order. */
export async function createVoiceControlCheckout(
  userId: string,
  body: unknown,
  origin: string,
): Promise<CheckoutCreated | { error: { status: number; code: string; message: string } }> {
  // decideCheckout reads ONLY body.plan; the EGP amount is server-computed
  // below from the catalogue USD price, so a tampered body cannot move it.
  const planId = (body as { plan?: unknown } | null)?.plan;
  const priced = priceForPlan(planId);
  if (!priced) {
    return { error: { status: 400, code: "invalid_plan", message: "Choose the voice or pro plan" } };
  }
  const amountEgp = await usdToEgp(priced.usd);
  const decision = decideCheckout(body, () => amountEgp);
  if (!decision.ok) {
    // Extract<> cast: repo tsconfig (strict: false) disables union narrowing.
    const f = decision as Extract<CheckoutDecision, { ok: false }>;
    return { error: { status: f.status, code: f.code, message: f.message } };
  }

  const orderId = `ceyo_vc_${crypto.randomUUID().replace(/-/g, "")}`;
  const { error } = await db().from("voice_payment_orders").insert({
    id: orderId,
    user_id: userId,
    plan: decision.plan,
    amount_egp: decision.amountEgp,
    currency: decision.currency,
    usd_price: decision.usd,
    status: "pending",
  });
  if (error) throw new Error("Order could not be created");
  return {
    version: 1,
    orderId,
    checkoutUrl: `${origin}/voice-control/checkout?order=${orderId}`,
    amountEgp: decision.amountEgp,
    currency: "EGP",
    usd: decision.usd,
  };
}

export type CheckoutParams = {
  version: 1;
  orderId: string;
  merchantId: string;
  amount: number;
  currency: string;
  hash: string;
  endpoint: string;
  redirect: string;
  webhookUrl: string;
  plan: string;
  usd: number;
};

export type CheckoutParamsResult =
  | { kind: "ok"; params: CheckoutParams }
  | { kind: "not_found" }
  | { kind: "wrong_account"; ownerEmailMasked: string }
  | { kind: "not_payable"; status: string };

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "";
  return `${local.slice(0, 2)}***@${domain}`;
}

/**
 * GET /api/native/voice-control/checkout?order=<id> — payment parameters for
 * the web checkout page. Owner only, pending orders only. A foreign order
 * returns wrong_account (with only a masked owner email) so the page can
 * tell the buyer to switch accounts instead of a misleading "not found"
 * (Dec 28: the owner's phone was signed in with a different Ceyo account).
 * A settled order can never be paid again from this page.
 */
export async function getVoiceControlCheckoutParams(
  userId: string,
  orderId: string,
  origin: string,
): Promise<CheckoutParamsResult> {
  if (!/^ceyo_vc_[0-9a-f]{32}$/.test(orderId)) return { kind: "not_found" };
  const { data: order } = await db()
    .from("voice_payment_orders")
    .select("id,user_id,plan,amount_egp,currency,usd_price,status")
    .eq("id", orderId)
    .maybeSingle();
  if (!order) return { kind: "not_found" };
  if (order.user_id !== userId) {
    let ownerEmailMasked = "";
    try {
      const { data } = await supabaseAdmin.auth.admin.getUserById(order.user_id);
      ownerEmailMasked = maskEmail(data?.user?.email || "");
    } catch { /* masked email is a hint only */ }
    return { kind: "wrong_account", ownerEmailMasked };
  }
  if (order.status !== "pending") return { kind: "not_payable", status: String(order.status) };
  const { merchantId, apiKey } = await kashierKeys();
  const amount = Number(order.amount_egp);
  const hash = await hmacHex(apiKey, `/?payment=${merchantId}.${orderId}.${amount}.${order.currency}`);
  return {
    kind: "ok",
    params: {
      version: 1,
      orderId,
      merchantId,
      amount,
      currency: order.currency,
      hash,
      endpoint: KASHIER_FEP,
      redirect: `${origin}/voice-control/checkout?order=${orderId}&done=1`,
      webhookUrl: `${origin}/api/public/voice-control-kashier-webhook`,
      plan: order.plan,
      usd: Number(order.usd_price),
    },
  };
}
