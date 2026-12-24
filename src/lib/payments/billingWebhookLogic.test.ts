import { describe, expect, it } from "vitest";
import {
  classifyDodoEvent,
  decideDodoGrant,
  dodoCancellationAction,
  dodoCreditGrantKey,
  fallbackPeriodEndIso,
  kashierNextStatus,
  kashierTransitionFrom,
} from "../../../supabase/functions/_shared/billingWebhookLogic";

/** Part B audit (Dec 24, 2026): mocked webhook payloads, test mode only.
 *  Signature verification itself is covered by kashierWebhook.tables.test
 *  (HMAC) and the Standard Webhooks verify() in the Dodo edge function;
 *  here we pin the grant/transition decisions made AFTER a valid signature. */

const order = {
  user_id: "user-1",
  amount: 20,
  currency: "USD",
  plan: "plus",
  credits: 1000,
  status: "pending",
};

describe("classifyDodoEvent", () => {
  it.each([
    ["payment.succeeded", "success_initial"],
    ["subscription.active", "success_initial"],
    ["subscription.renewed", "success_renewal"],
    ["payment.failed", "payment_failed"],
    ["subscription.failed", "payment_failed"],
    ["subscription.cancelled", "subscription_dead"],
    ["subscription.expired", "subscription_dead"],
    ["payment.refunded", "refund"],
    ["refund.succeeded", "refund"],
    ["dispute.created", "refund"],
    ["payment.processing", "neutral"],
    ["subscription.updated", "neutral"],
    ["credit.added", "neutral"],
    ["payment.something_new", "unknown"],
    ["", "unknown"],
  ])("%s -> %s", (type, kind) => {
    expect(classifyDodoEvent(type)).toBe(kind);
  });
});

describe("decideDodoGrant — server order row is the authority", () => {
  it("grants plan/credits from the order row on an exact-amount success", () => {
    expect(
      decideDodoGrant({
        kind: "success_initial",
        order,
        metadataUserId: "user-1",
        eventAmountCents: 2000,
        eventCurrency: "USD",
      }),
    ).toEqual({ grant: true, plan: "plus", credits: 1000, userId: "user-1" });
  });

  it("grants nothing for an unknown order (metadata alone never grants)", () => {
    expect(
      decideDodoGrant({
        kind: "success_initial",
        order: null,
        metadataUserId: "user-1",
        eventAmountCents: 2000,
        eventCurrency: "USD",
      }),
    ).toEqual({ grant: false, reason: "unknown_order" });
  });

  it("refuses a cheaper-product amount (catalogue drift / coupon)", () => {
    expect(
      decideDodoGrant({
        kind: "success_initial",
        order,
        metadataUserId: "user-1",
        eventAmountCents: 100,
        eventCurrency: "USD",
      }).grant,
    ).toBe(false);
  });

  it("refuses a currency mismatch", () => {
    expect(
      decideDodoGrant({
        kind: "success_initial",
        order,
        metadataUserId: "user-1",
        eventAmountCents: 2000,
        eventCurrency: "EGP",
      }),
    ).toEqual({ grant: false, reason: "currency_mismatch" });
  });

  it("refuses when metadata user differs from the order owner", () => {
    expect(
      decideDodoGrant({
        kind: "success_initial",
        order,
        metadataUserId: "user-2",
        eventAmountCents: 2000,
        eventCurrency: "USD",
      }).grant,
    ).toBe(false);
  });

  it("never resurrects a refunded order on a replayed success", () => {
    expect(
      decideDodoGrant({
        kind: "success_initial",
        order: { ...order, status: "refunded" },
        metadataUserId: "user-1",
        eventAmountCents: 2000,
        eventCurrency: "USD",
      }).grant,
    ).toBe(false);
  });

  it("renewal may differ from an intro first order but must be positive/USD", () => {
    const intro = { ...order, amount: 1, status: "paid" };
    expect(
      decideDodoGrant({
        kind: "success_renewal",
        order: intro,
        metadataUserId: "user-1",
        eventAmountCents: 2000,
        eventCurrency: "USD",
      }).grant,
    ).toBe(true);
    expect(
      decideDodoGrant({
        kind: "success_renewal",
        order: intro,
        metadataUserId: "user-1",
        eventAmountCents: 0,
        eventCurrency: "USD",
      }).grant,
    ).toBe(false);
  });

  it("subscription.active without an amount still pins to the order row", () => {
    expect(
      decideDodoGrant({
        kind: "success_initial",
        order,
        metadataUserId: "user-1",
        eventAmountCents: null,
        eventCurrency: null,
      }).grant,
    ).toBe(true);
  });
});

describe("dodoCreditGrantKey — credits once per payment", () => {
  it("only payment.succeeded moves credits, keyed by payment id", () => {
    expect(dodoCreditGrantKey("payment.succeeded", "pay_1", "ord_1")).toBe("dodo:payment:pay_1");
    expect(dodoCreditGrantKey("subscription.active", "pay_1", "ord_1")).toBeNull();
    expect(dodoCreditGrantKey("subscription.renewed", "pay_2", "ord_1")).toBeNull();
  });
});

describe("cancellation / period end", () => {
  const now = Date.parse("2026-12-24T00:00:00Z");
  it("keeps the plan until a future period end, downgrades after", () => {
    expect(dodoCancellationAction("2027-01-24T00:00:00Z", now)).toBe("keep_until_period_end");
    expect(dodoCancellationAction("2026-12-01T00:00:00Z", now)).toBe("downgrade_now");
    expect(dodoCancellationAction(null, now)).toBe("downgrade_now");
  });
  it("fallback period end is bounded (31d monthly / 366d yearly), never null", () => {
    expect(Date.parse(fallbackPeriodEndIso("monthly", now)) - now).toBe(31 * 86_400_000);
    expect(Date.parse(fallbackPeriodEndIso("yearly", now)) - now).toBe(366 * 86_400_000);
  });
});

describe("Kashier status transitions", () => {
  it.each([
    ["SUCCESS", "paid"],
    ["PAID", "paid"],
    ["FAILURE", "failed"],
    ["REFUNDED", "refunded"],
    ["CHARGEBACK", "refunded"],
    ["REVERSED", "refunded"],
    ["PENDING", "pending"],
    ["WHATEVER", "pending"],
  ])("%s -> %s", (raw, next) => {
    expect(kashierNextStatus(raw)).toBe(next);
  });

  it("terminal states cannot be overwritten by replays", () => {
    expect(kashierTransitionFrom("paid")).toEqual(["pending", "failed"]); // not refunded
    expect(kashierTransitionFrom("failed")).toEqual(["pending"]); // not paid
    expect(kashierTransitionFrom("pending")).toEqual(["pending"]); // not paid/failed
    expect(kashierTransitionFrom("refunded")).toContain("paid");
  });
});
