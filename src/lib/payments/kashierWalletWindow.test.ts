import { describe, it, expect } from "vitest";
import { walletReconcileDecision, WALLET_APPROVAL_WINDOW_MS } from "./kashier.server";
describe("wallet reconcile window", () => {
  it("early FAILURE stays pending (R2P alive on phone)", () => {
    expect(walletReconcileDecision("FAILURE", 4000)).toBe("pending");
    expect(walletReconcileDecision("CANCELLED", 60_000)).toBe("pending");
  });
  it("failure after window fails", () => {
    expect(walletReconcileDecision("FAILURE", WALLET_APPROVAL_WINDOW_MS)).toBe("failed");
  });
  it("captured always paid, even after local cancel/window", () => {
    expect(walletReconcileDecision("CAPTURED", WALLET_APPROVAL_WINDOW_MS*4)).toBe("paid");
    expect(walletReconcileDecision("SUCCESS", 1000)).toBe("paid");
  });
  it("unknown/pending stays pending", () => {
    expect(walletReconcileDecision("PENDING", 99999999)).toBe("pending");
    expect(walletReconcileDecision("", 1000)).toBe("pending");
  });
});
