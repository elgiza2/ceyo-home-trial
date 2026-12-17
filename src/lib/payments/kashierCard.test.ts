import { describe, it, expect } from "vitest";
import { kashier3dsOutcome, kashierCardPayload, kashierFailureMessage } from "./kashierCard";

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
  it("surfaces issuer failure hidden under API SUCCESS", () => {
    expect(kashierFailureMessage({ status: "SUCCESS", response: { result: "FAILURE", transactionResponseCode: "51", transactionResponseMessage: { en: "Insufficient funds" } } })).toBe("Insufficient funds (51)");
    expect(kashierFailureMessage({ status: "SUCCESS", response: { result: "SUCCESS", status: "AUTHENTICATION_INITIATED" } })).toBeNull();
  });
  it("reads the 3DS iframe completion message", () => {
    expect(kashier3dsOutcome({ message: "merchantStoreRedirect", params: { status: "SUCCESS", response: { card: { result: "SUCCESS" } } } })).toBe("success");
    expect(kashier3dsOutcome({ message: "merchantStoreRedirect", params: { status: "SERVER_ERROR" } })).toBe("failure");
    expect(kashier3dsOutcome({ message: "other" })).toBeNull();
  });
});
describe("technical decline reasons", () => {
  it("keeps the bank code instead of collapsing to generic", () => {
    const msg = kashierFailureMessage({ status: "SUCCESS", response: { result: "FAILURE", transactionResponseCode: "05", transactionResponseMessage: { en: "GW error 500 {upstream} https://internal.example/x undefined" } } });
    expect(msg).toContain("declined");
    expect(msg).toContain("(05)");
    expect(msg).not.toContain("http");
  });
});
