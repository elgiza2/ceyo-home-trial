import { describe, expect, it } from "vitest";
import { crossEntitlement, shodiGrantDecision, shodiPlayEntitlement } from "./entitlement";

const now = Date.parse("2026-12-17T12:00:00Z");
const future = new Date(now + 20 * 86_400_000).toISOString();
const past = new Date(now - 86_400_000).toISOString();

describe("crossEntitlement", () => {
  it("paid Ceyo plan unlocks Shodi Plus free", () => {
    const e = crossEntitlement([{ plan: "pro", provider: "kashier", status: "active", current_period_end: future }], "free", now);
    expect(e).toMatchObject({ ceyoTier: "pro", ceyoPaid: true, shodiPlus: true, shodiSource: "ceyo_plan", expiresAt: future });
  });
  it("free account unlocks nothing", () => {
    expect(crossEntitlement([], "free", now)).toMatchObject({ ceyoTier: null, shodiPlus: false, shodiSource: null });
  });
  it("expired plan unlocks nothing", () => {
    expect(crossEntitlement([{ plan: "plus", provider: "kashier", current_period_end: past }], "free", now).shodiPlus).toBe(false);
  });
  it("7-day Plus trial unlocks Shodi Plus", () => {
    expect(crossEntitlement([], "free", now, future)).toMatchObject({ ceyoTier: "plus", shodiPlus: true });
  });
  it("Shodi purchase grant reads back as shodi_purchase source", () => {
    const e = crossEntitlement([{ plan: "plus", provider: "shodi_play", status: "active", current_period_end: future }], "free", now);
    expect(e).toMatchObject({ ceyoTier: "plus", shodiPlus: true, shodiSource: "shodi_purchase" });
  });
});

describe("shodiGrantDecision", () => {
  const grantEnd = now + 30 * 86_400_000;
  it("writes when no row exists", () => {
    expect(shodiGrantDecision(null, grantEnd, now).write).toBe(true);
  });
  it("never clobbers a live higher Ceyo plan", () => {
    expect(shodiGrantDecision({ plan: "ultra", provider: "kashier", current_period_end: future }, grantEnd, now).write).toBe(false);
  });
  it("never shortens a longer live Plus period", () => {
    const longer = new Date(now + 60 * 86_400_000).toISOString();
    expect(shodiGrantDecision({ plan: "plus", provider: "kashier", current_period_end: longer }, grantEnd, now).write).toBe(false);
  });
  it("refreshes its own row on renewal", () => {
    expect(shodiGrantDecision({ plan: "plus", provider: "shodi_play", current_period_end: future }, grantEnd, now))
      .toMatchObject({ write: true, reason: "refresh_own" });
  });
  it("replaces an expired row", () => {
    expect(shodiGrantDecision({ plan: "plus", provider: "kashier", current_period_end: past }, grantEnd, now).write).toBe(true);
  });
});

describe("shodiPlayEntitlement", () => {
  const sub = (state: string, expiry = future, productId = "plus_monthly") => ({
    subscriptionState: state,
    acknowledgementState: "ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED",
    lineItems: [{ productId, expiryTime: expiry }],
  });
  it("active Plus is entitled", () => {
    expect(shodiPlayEntitlement(sub("SUBSCRIPTION_STATE_ACTIVE"), "plus_monthly", now)).toMatchObject({ ok: true, interval: "monthly" });
  });
  it("canceled counts only until expiry", () => {
    expect(shodiPlayEntitlement(sub("SUBSCRIPTION_STATE_CANCELED"), "", now).ok).toBe(true);
    expect(shodiPlayEntitlement(sub("SUBSCRIPTION_STATE_CANCELED", past), "", now).ok).toBe(false);
  });
  it("on-hold / expired / wrong product are not entitled", () => {
    expect(shodiPlayEntitlement(sub("SUBSCRIPTION_STATE_ON_HOLD"), "", now).ok).toBe(false);
    expect(shodiPlayEntitlement(sub("SUBSCRIPTION_STATE_ACTIVE", future, "ceyo_plus_monthly"), "", now).ok).toBe(false);
    expect(shodiPlayEntitlement(sub("SUBSCRIPTION_STATE_ACTIVE"), "plus_yearly", now).ok).toBe(false);
  });
});
