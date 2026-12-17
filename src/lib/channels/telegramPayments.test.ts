// @vitest-environment node
import { describe, expect, it } from "vitest";
import { isTelegramPaymentHost, matchTonPayment, starsNetEstimateUsd, telegramPlans, tonAmountNano } from "./telegramPayments";
import { starsInvoiceLink } from "./telegramStars";

const UID = "123e4567-e89b-12d3-a456-426614174000";
describe("telegram payments isolation/pricing", () => {
  it("host gate excludes main surfaces", () => {
    expect(isTelegramPaymentHost("telegram.ceyo.si")).toBe(true);
    for (const h of ["ceyo.si", "web.ceyo.si", "app.ceyo.si"]) expect(isTelegramPaymentHost(h)).toBe(false);
  });
  it("plans keep $20/$60/$120 and 1000/3000/6000 Stars", () => {
    expect(telegramPlans()).toEqual([
      { tier: "plus", usd: 20, stars: 1000 },
      { tier: "pro", usd: 60, stars: 3000 },
      { tier: "ultra", usd: 120, stars: 6000 },
    ]);
    expect(starsNetEstimateUsd(1000)).toBe(13);
  });
  it("invoice link is XTR recurring without chat_id", () => {
    const inv = starsInvoiceLink(UID, "plus", "monthly")!;
    expect(inv.currency).toBe("XTR");
    expect(inv.subscription_period).toBe(2592000);
    expect(inv).not.toHaveProperty("chat_id");
  });
  it("TON amount is USD/market ceil to nano", () => {
    expect(tonAmountNano(20, 2)).toBe(10_000_000_000n);
    expect(tonAmountNano(20, 0.75)).toBe(26_666_666_667n);
    expect(() => tonAmountNano(20, 0)).toThrow();
  });
  it("on-chain match requires destination, amount, unique comment, time", () => {
    const q = { destinationRaw: "0:abc", amountNano: "1000", comment: "ceyo:q1", createdAt: 1000, expiresAt: 1600 };
    const tx = { hash: "h", now: 1200, in_msg: { source: "0:s", destination: "0:abc", value: "1000", message_content: { decoded: { comment: "ceyo:q1" } } } };
    expect(matchTonPayment(tx, q)).toBe(true);
    expect(matchTonPayment({ ...tx, in_msg: { ...tx.in_msg, value: "999" } }, q)).toBe(false);
    expect(matchTonPayment({ ...tx, in_msg: { ...tx.in_msg, destination: "0:evil" } }, q)).toBe(false);
    expect(matchTonPayment({ ...tx, now: 99999 }, q)).toBe(false);
  });
});
