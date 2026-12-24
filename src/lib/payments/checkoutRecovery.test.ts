import { describe, expect, it } from "vitest";
import {
  PENDING_CHECKOUT_TTL_MS, clearPendingCheckout, loadPendingCheckout,
  newIdempotencyKey, savePendingCheckout, type PendingCheckout,
} from "./checkoutRecovery";

const mem = () => {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
    removeItem: (k: string) => { map.delete(k); },
  };
};

const record = (over: Partial<PendingCheckout> = {}): PendingCheckout => ({
  orderId: "ceyo_abc123", tier: "plus", interval: "monthly", gift: false,
  check: "db", userId: "user-1", createdAt: 1_000_000, ...over,
});
const match = { tier: "plus" as const, interval: "monthly" as const, gift: false, userId: "user-1" };

describe("pending checkout recovery (refresh mid-payment)", () => {
  it("resumes the same order for the same account and plan", () => {
    const s = mem();
    savePendingCheckout(record(), s);
    expect(loadPendingCheckout(match, s, 1_000_000 + 60_000)?.orderId).toBe("ceyo_abc123");
  });

  it("never resumes another account's attempt on a shared browser", () => {
    const s = mem();
    savePendingCheckout(record(), s);
    expect(loadPendingCheckout({ ...match, userId: "user-2" }, s, 1_060_000)).toBeNull();
    expect(loadPendingCheckout({ ...match, userId: null }, s, 1_060_000)).toBeNull();
  });

  it("never resumes a different plan or a gift/subscription mix-up", () => {
    const s = mem();
    savePendingCheckout(record(), s);
    expect(loadPendingCheckout({ ...match, tier: "pro" }, s, 1_060_000)).toBeNull();
    expect(loadPendingCheckout({ ...match, interval: "yearly" }, s, 1_060_000)).toBeNull();
    expect(loadPendingCheckout({ ...match, gift: true }, s, 1_060_000)).toBeNull();
  });

  it("expires and clears stale records", () => {
    const s = mem();
    savePendingCheckout(record(), s);
    const later = 1_000_000 + PENDING_CHECKOUT_TTL_MS + 1;
    expect(loadPendingCheckout(match, s, later)).toBeNull();
    expect(loadPendingCheckout(match, s, 1_060_000)).toBeNull(); // cleared, not revived
  });

  it("ignores malformed records and clears on demand", () => {
    const s = mem();
    s.setItem("ceyo:pending-checkout", "{not json");
    expect(loadPendingCheckout(match, s, 1_060_000)).toBeNull();
    savePendingCheckout(record(), s);
    clearPendingCheckout(s);
    expect(loadPendingCheckout(match, s, 1_060_000)).toBeNull();
  });

  it("idempotency keys are 32 hex chars and unique per attempt", () => {
    const a = newIdempotencyKey(), b = newIdempotencyKey();
    expect(a).toMatch(/^[0-9a-f]{32}$/);
    expect(a).not.toBe(b);
  });
});
