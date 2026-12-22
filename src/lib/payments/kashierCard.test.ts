import { describe, it, expect } from "vitest";
import { classifyCardOutcome, kashierCardPayload } from "./kashierCard";

const order = { orderId: "test-order", merchantId: "MID-test", amount: 1079, currency: "EGP", redirect: "https://example.com/settings/plans", webhookUrl: "https://example.com/api/public/kashier-webhook" };
const card = { number: "TEST-PAN", name: "Test User", exp: "01/30", cvv: "TEST-CVV" };
describe("Kashier Direct API card contract", () => {
  it("enables the mandatory new payment UI for 3DS", () => expect(kashierCardPayload(order, card, "test-user", "Ceyo").newPaymentUI).toBe(true));
  it("supplies the required customer reference", () => expect(kashierCardPayload(order, card, "test-user", "Ceyo").customer.reference).toBe("test-user"));
  it("keeps bank authentication enabled inside card", () => expect(kashierCardPayload(order, card, "test-user", "Ceyo").paymentMethod.card.enable3DS).toBe(true));
  it("keeps checkout inline and uses the server order amount", () => {
    const payload = kashierCardPayload(order, card, "test-user", "Ceyo");
    expect(payload.reconciliation.redirect).toBe(false);
    expect(payload.order.amount).toBe("1079");
  });
  it("rejects a missing signed-in reference", () => expect(() => kashierCardPayload(order, card, "", "Ceyo")).toThrow("Please sign in first"));
});
describe("classifyCardOutcome — retry safety", () => {
  it("only an explicit failure is a safely-retryable decline", () => {
    expect(classifyCardOutcome({ status: "FAILURE", messages: { en: "Insufficient funds" } }))
      .toEqual({ kind: "declined", message: "Insufficient funds" });
    expect(classifyCardOutcome({ response: { result: "DECLINED" } }).kind).toBe("declined");
  });
  it("ambiguous responses are unknown, never a decline", () => {
    expect(classifyCardOutcome({}).kind).toBe("unknown");
    expect(classifyCardOutcome({ status: "PENDING" }).kind).toBe("unknown");
    expect(classifyCardOutcome(null).kind).toBe("unknown");
    expect(classifyCardOutcome({ status: "ERROR", message: "gateway" }).kind).toBe("unknown");
  });
  it("success waits for server confirmation; 3DS redirect must be Kashier", () => {
    expect(classifyCardOutcome({ status: "SUCCESS" }).kind).toBe("waiting");
    expect(classifyCardOutcome({ response: { authentication: { redirectUrl: "https://fep.kashier.io/3ds" } } }))
      .toEqual({ kind: "redirect", url: "https://fep.kashier.io/3ds" });
    expect(classifyCardOutcome({ response: { authentication: { redirectUrl: "https://evil.example/3ds" } } }).kind)
      .toBe("unknown");
  });
});
