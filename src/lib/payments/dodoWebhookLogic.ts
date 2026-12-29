/** Pure lifecycle decisions for the Dodo webhook on payment_orders
 * (Dec 30, 2026, owner-approved). The handler in dodo.server.ts owns
 * signature verification, the claim-first payment_events insert and DB
 * writes; everything decidable without I/O lives here for unit tests.
 *
 * Rules: renewal extends only for a positive amount in the order
 * currency that equals the full price or an intro-ladder step for the
 * tier (never an arbitrary cheaper amount); refund/chargeback is
 * terminal and downgrades unless a newer paid order covers the user;
 * cancellation keeps the paid period; a failed payment is past_due
 * grace, never an instant downgrade. */
import { introStepUsd, priceOf } from "./plans";

export type DodoLifecycleKind =
  | "initial_success"
  | "renewal_success"
  | "refund"
  | "payment_failed"
  | "subscription_dead"
  | "neutral";

export function classifyDodoLifecycle(type: string): DodoLifecycleKind {
  const t = String(type ?? "").trim().toLowerCase();
  if (t === "payment.succeeded" || t === "subscription.active") return "initial_success";
  if (t === "subscription.renewed") return "renewal_success";
  if (
    t === "payment.refunded" || t === "refund.succeeded" || t === "refund.created" ||
    t.startsWith("dispute.") || t === "payment.disputed" || t === "payment.chargeback"
  ) return "refund";
  if (t === "payment.failed" || t === "payment.cancelled" || t === "subscription.failed")
    return "payment_failed";
  if (t === "subscription.cancelled" || t === "subscription.expired") return "subscription_dead";
  return "neutral";
}

/** A payment.succeeded on an already-paid order with a new payment id is
 * a renewal charge, not a replay of the first payment. */
export function isRenewalPayment(orderStatus: string | null, orderProviderRef: string | null, paymentId: string): boolean {
  return String(orderStatus ?? "").toLowerCase() === "paid" && !!paymentId && paymentId !== String(orderProviderRef ?? "");
}

/** Deterministic renewal order id: replays of one renewal payment settle
 * the same order row, so settle_payment_order extends exactly once. */
export function renewalOrderId(paymentId: string): string {
  return `ceyo_dodo_renewal_${paymentId.replace(/[^A-Za-z0-9_-]/g, "")}`;
}

export type RenewalDecision = { extend: true; amountUsd: number } | { extend: false; reason: string };

export function decideDodoRenewal(input: {
  tier: string;
  interval: string;
  orderCurrency: string | null;
  eventAmountCents: number | null;
  eventCurrency: string | null;
}): RenewalDecision {
  const orderCurrency = String(input.orderCurrency ?? "USD").toUpperCase();
  if (!input.eventCurrency || input.eventCurrency.toUpperCase() !== orderCurrency)
    return { extend: false, reason: "currency_mismatch" };
  if (input.eventAmountCents === null || !Number.isFinite(input.eventAmountCents) || input.eventAmountCents <= 0)
    return { extend: false, reason: "non_positive_amount" };
  const paidCents = Math.round(input.eventAmountCents);
  const allowed = new Set<number>();
  const full = priceOf(input.tier, input.interval);
  if (full !== null) allowed.add(Math.round(full * 100));
  if (input.interval === "monthly") {
    for (const step of [1, 2, 3] as const) {
      const s = introStepUsd(step, input.tier);
      if (s !== null) allowed.add(Math.round(s * 100));
    }
  }
  if (!allowed.has(paidCents)) return { extend: false, reason: "amount_not_a_plan_price" };
  return { extend: true, amountUsd: paidCents / 100 };
}

/** Refund/chargeback downgrades now unless a newer paid order (the user
 * re-subscribed after this one) still covers the account. */
export function refundDowngrades(hasNewerPaidOrder: boolean): boolean {
  return !hasNewerPaidOrder;
}

/** Cancellation keeps the paid plan until a future period end. */
export function cancellationAction(nextBillingDate: string | null | undefined, periodEnd: string | null | undefined, nowMs: number): "keep_until_period_end" | "downgrade_now" {
  const end = Date.parse(String(nextBillingDate ?? periodEnd ?? ""));
  return Number.isFinite(end) && end > nowMs ? "keep_until_period_end" : "downgrade_now";
}
