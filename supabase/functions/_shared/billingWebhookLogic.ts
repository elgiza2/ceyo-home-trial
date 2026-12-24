/**
 * Pure decision logic for the Kashier/Dodo billing webhooks (Part B audit,
 * Dec 24 2026). No Deno/DB imports so vitest can unit-test it with mocked
 * payloads; the edge functions own signature verification and DB writes.
 *
 * Money rules encoded here:
 * - A grant (plan/credits) is decided from the server-priced order row,
 *   never from webhook metadata alone.
 * - Amount/currency carried by the event must match that order row for an
 *   initial payment; a renewal may legitimately differ from an intro/trial
 *   first order, so it must merely be positive and in the order currency.
 * - Refund/chargeback is terminal: it downgrades and can never be
 *   overwritten back to paid/pending by a later or replayed event.
 * - A failed renewal payment is past_due (grace until period end), not an
 *   instant downgrade; a cancellation with a future period end keeps the
 *   paid plan until that date.
 */

export type DodoEventKind =
  | "success_initial"
  | "success_renewal"
  | "payment_failed"
  | "subscription_dead"
  | "refund"
  | "neutral"
  | "unknown";

export function classifyDodoEvent(type: string): DodoEventKind {
  const t = String(type ?? "").trim().toLowerCase();
  if (t === "payment.succeeded" || t === "subscription.active") return "success_initial";
  if (t === "subscription.renewed") return "success_renewal";
  if (
    t === "payment.refunded" ||
    t === "refund.succeeded" ||
    t === "refund.created" ||
    t.startsWith("dispute.") ||
    t === "payment.disputed" ||
    t === "payment.chargeback"
  )
    return "refund";
  if (t === "payment.failed" || t === "payment.cancelled" || t === "subscription.failed")
    return "payment_failed";
  if (t === "subscription.cancelled" || t === "subscription.expired") return "subscription_dead";
  if (
    t === "subscription.updated" ||
    t === "subscription.plan_changed" ||
    t.startsWith("credit.") ||
    t === "payment.processing"
  )
    return "neutral";
  return "unknown";
}

export interface ServerOrder {
  user_id: string | null;
  amount: number | string | null; // major units (USD dollars for Dodo)
  currency: string | null;
  plan: string | null;
  credits: number | string | null;
  status: string | null;
}

export type GrantDecision =
  | { grant: true; plan: string; credits: number; userId: string }
  | { grant: false; reason: string };

/**
 * Decide a Dodo success grant from the server order row.
 * `eventAmountCents`/`eventCurrency` are what the signed event carries
 * (null when the event omits them — e.g. subscription.active may carry no
 * total; then the order row alone pins plan/credits/user, and credits are
 * additionally gated by the caller to money events only).
 */
export function decideDodoGrant(input: {
  kind: DodoEventKind;
  order: ServerOrder | null;
  metadataUserId: string;
  eventAmountCents: number | null;
  eventCurrency: string | null;
}): GrantDecision {
  const { kind, order } = input;
  if (kind !== "success_initial" && kind !== "success_renewal")
    return { grant: false, reason: "not_a_success_event" };
  if (!order) return { grant: false, reason: "unknown_order" };
  const userId = String(order.user_id ?? "");
  if (!userId) return { grant: false, reason: "order_has_no_user" };
  if (input.metadataUserId && input.metadataUserId !== userId)
    return { grant: false, reason: "metadata_user_mismatch" };
  const status = String(order.status ?? "").toLowerCase();
  if (status === "refunded" || status === "chargeback")
    return { grant: false, reason: "order_refunded" };
  const orderCurrency = String(order.currency ?? "USD").toUpperCase();
  if (input.eventCurrency && input.eventCurrency.toUpperCase() !== orderCurrency)
    return { grant: false, reason: "currency_mismatch" };
  if (input.eventAmountCents !== null) {
    if (!Number.isFinite(input.eventAmountCents) || input.eventAmountCents <= 0)
      return { grant: false, reason: "non_positive_amount" };
    if (kind === "success_initial") {
      const expectedCents = Math.round(Number(order.amount ?? 0) * 100);
      if (expectedCents <= 0) return { grant: false, reason: "order_amount_missing" };
      if (Math.round(input.eventAmountCents) !== expectedCents)
        return { grant: false, reason: "amount_mismatch" };
    }
    // Renewal: amount may differ from an intro/trial first order; positive
    // + currency match (above) is the pin. Plan/credits still come from
    // the order row, so a cheaper renewal product cannot upgrade anyone.
  }
  const plan = String(order.plan ?? "").trim().toLowerCase();
  const credits = Math.max(0, Math.floor(Number(order.credits ?? 0)) || 0);
  if (!plan && credits <= 0) return { grant: false, reason: "order_grants_nothing" };
  return { grant: true, plan, credits, userId };
}

/** Credits move only on the money event, once per payment id. */
export function dodoCreditGrantKey(type: string, paymentId: string, orderId: string): string | null {
  if (String(type).toLowerCase() !== "payment.succeeded") return null;
  const ref = String(paymentId ?? "").trim() || String(orderId ?? "").trim();
  return ref ? `dodo:payment:${ref}` : null;
}

/**
 * Cancellation/expiry: keep the paid plan until a future period end
 * (cancel-at-period-end); downgrade only once that date has passed.
 */
export function dodoCancellationAction(
  nextBillingDate: string | null | undefined,
  nowMs: number,
): "keep_until_period_end" | "downgrade_now" {
  const end = nextBillingDate ? Date.parse(nextBillingDate) : NaN;
  return Number.isFinite(end) && end > nowMs ? "keep_until_period_end" : "downgrade_now";
}

/** Fallback period end when the provider omits next_billing_date: bounded, never null/forever. */
export function fallbackPeriodEndIso(intervalHint: string, nowMs: number): string {
  const yearly = /year|annual/.test(String(intervalHint ?? "").toLowerCase());
  return new Date(nowMs + (yearly ? 366 : 31) * 86_400_000).toISOString();
}

/* ------------------------------------------------------------------ */
/* Kashier (legacy kashier_orders path)                                */
/* ------------------------------------------------------------------ */

export type KashierNextStatus = "paid" | "failed" | "refunded" | "pending";

export function kashierNextStatus(rawStatus: string): KashierNextStatus {
  const s = String(rawStatus ?? "").trim().toUpperCase();
  if (s === "SUCCESS" || s === "PAID" || s === "CAPTURED") return "paid";
  if (s === "REFUNDED" || s === "REFUND" || s === "CHARGEBACK" || s === "REVERSED" || s === "REVERSAL")
    return "refunded";
  if (s === "FAILURE" || s === "FAILED" || s === "DECLINED" || s === "REJECT") return "failed";
  return "pending";
}

/**
 * Which current order statuses a transition may overwrite. Terminal
 * states win: refunded is never resurrected by a replayed SUCCESS, paid
 * is never rewritten by FAILURE/unknown, failed may still settle on a
 * late genuine SUCCESS (superseded-order payments must activate).
 */
export function kashierTransitionFrom(next: KashierNextStatus): string[] {
  switch (next) {
    case "paid":
      return ["pending", "failed"];
    case "refunded":
      return ["paid", "pending", "failed"];
    case "failed":
      return ["pending"];
    case "pending":
      return ["pending"];
  }
}
