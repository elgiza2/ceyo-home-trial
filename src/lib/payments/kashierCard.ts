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
  const result = String(p?.response?.result ?? p?.response?.card?.result ?? p?.result ?? "").toUpperCase();
  const status = String(p?.response?.status ?? p?.response?.card?.status ?? "").toUpperCase();
  const code = String(p?.response?.transactionResponseCode ?? p?.response?.card?.transactionResponseCode ?? "");
  const failed = ["FAILURE", "FAILED", "DECLINED", "REJECTED", "ERROR", "CANCELLED", "CANCELED"].includes(result) || (code !== "" && code !== "00" && result !== "SUCCESS" && result !== "PENDING" && result !== "PROCESSING" && !authUrl && !authHtml);
  const { url: authUrl, html: authHtml } = kashierAuth(p);
  const reason = p?.response?.transactionResponseMessage?.en || p?.response?.card?.transactionResponseMessage?.en || p?.messages?.en || p?.response?.message || "";
  if ((result === "PENDING" || result === "PROCESSING") && !authUrl && !authHtml) {
    return "Kashier did not start card authentication (result " + result + (reason ? ": " + reason : "") + "). Please try another card.";
  }
  if (!result && !authUrl && !authHtml && !p?.response?.transactionId && !p?.response?.card?.transactionId) {
    return "Kashier returned no payment result" + (reason ? ": " + reason : "") + ". Please try again.";
  }
  if (!failed) return null;
  return code && code !== "00" ? `${reason} (${code})` : String(reason);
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
export function kashierAuth(p: any): { url: string | null; html: string | null } {
  let url: string | null = null;
  let html: string | null = null;
  const seen = new Set<any>();
  const walk = (v: any): void => {
    if (!v || typeof v !== "object" || seen.has(v)) return;
    seen.add(v);
    for (const [key, val] of Object.entries(v)) {
      const keyLc = key.toLowerCase();
      if (typeof val === "string") {
        if (!html && (keyLc.includes("redirecthtml") || keyLc.includes("authhtml")) && val.includes("<")) html = val;
        if (!url && val.startsWith("https://") && (keyLc.includes("redirect") || keyLc.includes("auth") || keyLc.includes("acs")) && (val.includes("kashier") || keyLc.includes("auth") || keyLc.includes("redirect") || keyLc.includes("acs"))) url = val;
      } else {
        walk(val);
      }
    }
  };
  walk(p);
  return { url, html };
}
