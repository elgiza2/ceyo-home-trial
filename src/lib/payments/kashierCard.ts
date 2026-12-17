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

/** Kashier's top-level status SUCCESS only means the API call worked; the
 * payment itself can already be FAILURE (issuer decline / failed 3DS) with
 * no redirectUrl. Surface Kashier's own reason instead of waiting forever. */
export function kashierFailureMessage(p: any): string | null {
  const result = String(p?.response?.result ?? "").toUpperCase();
  const status = String(p?.response?.status ?? "").toUpperCase();
  const failed = result === "FAILURE" || result === "FAILED" || status === "FAILURE" || status === "FAILED" || status === "AUTHENTICATION_FAILED" || String(p?.status ?? "").toUpperCase() === "FAILURE";
  if (!failed) return null;
  const raw = String(p?.response?.transactionResponseMessage?.en || p?.messages?.en || p?.message || "The card was declined.");
  const code = p?.response?.transactionResponseCode;
  // A long/technical upstream reason gets collapsed to the generic
  // "Something went wrong" by userErrorText downstream; replace it here
  // with a plain decline that keeps the bank's code for support.
  const reason = raw.length > 120 || /[{}<>]|https?:\/\/|\b[45]\d\d\b|undefined|null|exception/i.test(raw)
    ? "The bank declined this card. Please try another card or Vodafone Cash."
    : raw;
  return code && code !== "00" ? `${reason} (${code})` : reason;
}

/** 3DS iframe completion message (reconciliation.redirect=false path):
 * { message: "merchantStoreRedirect", params: { status, response } }. */
export function kashier3dsOutcome(data: unknown): "success" | "failure" | null {
  const d = data as any;
  if (!d || d.message !== "merchantStoreRedirect" || !d.params) return null;
  const status = String(d.params.status ?? "").toUpperCase();
  if (status === "SUCCESS") return String(d.params.response?.card?.result ?? "SUCCESS").toUpperCase() === "SUCCESS" ? "success" : "failure";
  return "failure";
}