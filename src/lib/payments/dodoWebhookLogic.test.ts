import { describe, expect, it } from "vitest";
import {
  cancellationAction,
  classifyDodoLifecycle,
  decideDodoRenewal,
  isRenewalPayment,
  refundDowngrades,
  renewalOrderId,
} from "./dodoWebhookLogic";

/** Dec 30, 2026: full Dodo lifecycle decisions after a valid signature. */

describe("classifyDodoLifecycle", () => {
  it.each([
    ["payment.succeeded", "initial_success"],
    ["subscription.active", "initial_success"],
    ["subscription.renewed", "renewal_success"],
    ["payment.refunded", "refund"],
    ["refund.succeeded", "refund"],
    ["dispute.created", "refund"],
    ["payment.chargeback", "refund"],
    ["payment.failed", "payment_failed"],
    ["subscription.failed", "payment_failed"],
    ["subscription.cancelled", "subscription_dead"],
    ["subscription.expired", "subscription_dead"],
    ["subscription.updated", "neutral"],
    ["payment.processing", "neutral"],
    ["something.else", "neutral"],
  ])("%s -> %s", (type, kind) => expect(classifyDodoLifecycle(type)).toBe(kind));
});

describe("isRenewalPayment", () => {
  it("paid order + new payment id is a renewal", () =>
    expect(isRenewalPayment("paid", "pay_1", "pay_2")).toBe(true));
  it("same payment id is a replay", () =>
    expect(isRenewalPayment("paid", "pay_1", "pay_1")).toBe(false));
  it("pending order is initial", () =>
    expect(isRenewalPayment("pending", null, "pay_1")).toBe(false));
});

describe("renewalOrderId", () => {
  it("is deterministic per payment", () =>
    expect(renewalOrderId("pay_2")).toBe(renewalOrderId("pay_2")));
  it("sanitizes", () => expect(renewalOrderId("a/b c")).toBe("ceyo_dodo_renewal_abc"));
});

describe("decideDodoRenewal", () => {
  const base = { tier: "plus", interval: "monthly", orderCurrency: "USD", eventCurrency: "USD" };
  it("full price extends", () =>
    expect(decideDodoRenewal({ ...base, eventAmountCents: 2000 })).toEqual({ extend: true, amountUsd: 20 }));
  it("ladder steps extend", () => {
    expect(decideDodoRenewal({ ...base, eventAmountCents: 200 })).toEqual({ extend: true, amountUsd: 2 });
    expect(decideDodoRenewal({ ...base, eventAmountCents: 600 })).toEqual({ extend: true, amountUsd: 6 });
  });
  it("arbitrary cheaper amount refused", () =>
    expect(decideDodoRenewal({ ...base, eventAmountCents: 500 })).toEqual({ extend: false, reason: "amount_not_a_plan_price" }));
  it("currency mismatch refused", () =>
    expect(decideDodoRenewal({ ...base, eventAmountCents: 2000, eventCurrency: "EUR" }).extend).toBe(false));
  it("missing amount refused", () =>
    expect(decideDodoRenewal({ ...base, eventAmountCents: null }).extend).toBe(false));
  it("yearly full price extends, ladder does not apply", () => {
    const y = { ...base, interval: "yearly" };
    expect(decideDodoRenewal({ ...y, eventAmountCents: 19900 })).toEqual({ extend: true, amountUsd: 199 });
    expect(decideDodoRenewal({ ...y, eventAmountCents: 200 }).extend).toBe(false);
  });
});

describe("refundDowngrades / cancellationAction", () => {
  it("refund downgrades without newer paid order", () => {
    expect(refundDowngrades(false)).toBe(true);
    expect(refundDowngrades(true)).toBe(false);
  });
  it("cancel keeps future period, downgrades after", () => {
    const now = Date.parse("2026-12-30T00:00:00Z");
    expect(cancellationAction("2027-01-15T00:00:00Z", null, now)).toBe("keep_until_period_end");
    expect(cancellationAction(null, "2026-12-01T00:00:00Z", now)).toBe("downgrade_now");
    expect(cancellationAction(null, null, now)).toBe("downgrade_now");
  });
});
