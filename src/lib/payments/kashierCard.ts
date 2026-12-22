/** Browser-only request assembly; never persist or log card details. */
type Order = { orderId: string; merchantId: string; amount: number; currency: string; redirect: string; webhookUrl: string; saveCard?: boolean };
type Card = { number: string; name: string; exp: string; cvv: string };

export function kashierCardPayload(order: Order, card: Card, customerReference: string, description: string) {
  if (!customerReference) throw new Error("Please sign in first");
  const [month, year] = card.exp.split("/");
  return {
    apiOperation: "PAY", merchantId: order.merchantId, interactionSource: "ECOMMERCE",
    // Mandatory for the current Kashier 3DS iframe flow (Direct API card-form docs).
    newPaymentUI: true,
    customer: { reference: customerReference },
    paymentMethod: { type: "CARD", card: { number: card.number, nameOnCard: card.name.trim(), expiry: { month, year }, securityCode: card.cvv, enable3DS: true, ...(order.saveCard ? { save: true } : {}) } },
    order: { reference: order.orderId, amount: String(order.amount), currency: order.currency, description },
    merchantRedirect: order.redirect, serverWebhook: order.webhookUrl,
    reconciliation: { webhookUrl: order.webhookUrl, merchantRedirect: order.redirect, redirect: false },
  };
}
export type CardOutcome =
  | { kind: "redirect"; url: string }
  | { kind: "waiting" }
  | { kind: "declined"; message: string }
  | { kind: "unknown" };

/** Classify Kashier's Direct API card response. Only an explicit failure
 * is a decline the user may safely retry; anything ambiguous is
 * "unknown" — the charge may have landed, so the client must poll the
 * existing order instead of creating a second one (double charge). */
export function classifyCardOutcome(p: unknown): CardOutcome {
  const r = (p ?? {}) as { status?: string; message?: string; messages?: { en?: string };
    response?: { status?: string; result?: string; authentication?: { redirectUrl?: string } } };
  const url = r.response?.authentication?.redirectUrl;
  if (url && /^https:\/\/([a-z0-9-]+\.)*kashier\.io\//.test(url)) return { kind: "redirect", url };
  const states = [r.status, r.response?.status, r.response?.result]
    .map((v) => String(v ?? "").toUpperCase());
  if (states.some((v) => v === "SUCCESS" || v === "CAPTURED")) return { kind: "waiting" };
  if (states.some((v) => v === "FAILURE" || v === "FAILED" || v === "DECLINED" || v === "REJECTED")) {
    return { kind: "declined", message: r.messages?.en || r.message || "The card was declined." };
  }
  return { kind: "unknown" };
}
