import { describe, expect, it, vi, afterEach } from "vitest";
import { activePaidTier, reconcileUsageStatus } from "./usage";
import { dailyTokenLimitForPlan, normalizePlanTier } from "@/lib/payments/plans";
const rpc = vi.hoisted(() => vi.fn());
const from = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { rpc, from } }));
import { chargeUsage } from "./usage.server";

const NOW = Date.parse("2026-12-13T12:00:00Z");
const future = "2027-01-13T00:00:00Z", past = "2026-11-13T00:00:00Z";
const cappedFree = { plan: "free", isPaid: false, hasAccess: false, trialActive: false, tokensToday: 60_000, tokenLimit: 50_000 };

describe("plan name normalization (subscribed != free cap)", () => {
  it.each([["Plus", 250_000], ["ceyo_plus_monthly", 250_000], ["pro_plus", 500_000], ["PRO", 500_000], ["premium", 1_000_000], ["business", 1_000_000], ["starter", 250_000], ["free", 50_000], ["unknown-plan", 50_000], [null, 50_000]])(
    "%s -> %i", (plan, limit) => expect(dailyTokenLimitForPlan(plan as string)).toBe(limit));
  expect(normalizePlanTier("trial")).toBe("free");
});

describe("activePaidTier", () => {
  it("honours null period end with live status (the reported bug)", () => {
    expect(activePaidTier([{ plan: "plus", status: "active", current_period_end: null }], null, NOW)).toBe("plus");
    expect(activePaidTier([{ plan: "pro", status: null, current_period_end: null }], null, NOW)).toBe("pro");
  });
  it("cancelled but paid-up still counts; expired/refunded do not", () => {
    expect(activePaidTier([{ plan: "plus", status: "cancelled", current_period_end: future }], null, NOW)).toBe("plus");
    expect(activePaidTier([{ plan: "plus", status: "active", current_period_end: past }], null, NOW)).toBeNull();
    expect(activePaidTier([{ plan: "plus", status: "refunded", current_period_end: future }], null, NOW)).toBeNull();
    expect(activePaidTier([{ plan: "plus", status: "cancelled", current_period_end: null }], null, NOW)).toBeNull();
  });
  it("older active row wins over newer expired row; best tier wins", () => {
    expect(activePaidTier([
      { plan: "plus", status: "active", current_period_end: past },
      { plan: "ultra", status: "active", current_period_end: future },
    ], null, NOW)).toBe("ultra");
  });
  it("profile-only grant honoured, stale profile after expiry is not", () => {
    expect(activePaidTier([], "pro", NOW)).toBe("pro");
    expect(activePaidTier([{ plan: "pro", status: "active", current_period_end: past }], "pro", NOW)).toBeNull();
    expect(activePaidTier([], "free", NOW)).toBeNull();
  });
});

describe("reconcileUsageStatus", () => {
  it("subscribed account at 60k tokens is NOT stopped by the 50k free cap", () => {
    const s = reconcileUsageStatus(cappedFree, [{ plan: "plus", status: "active", current_period_end: null }], null, NOW);
    expect(s).toMatchObject({ plan: "plus", isPaid: true, tokenLimit: 250_000, hasAccess: true });
  });
  it("paid cap still bounds: plus at 250k is capped, not unlimited", () => {
    const s = reconcileUsageStatus({ ...cappedFree, tokensToday: 250_000 }, [{ plan: "plus", status: "active", current_period_end: future }], null, NOW);
    expect(s.hasAccess).toBe(false); expect(s.tokenLimit).toBe(250_000);
  });
  it("RPC paid-but-free-cap and trial are raised; free user untouched", () => {
    expect(reconcileUsageStatus({ ...cappedFree, isPaid: true, plan: "free" }, [], null, NOW).tokenLimit).toBe(250_000);
    expect(reconcileUsageStatus({ ...cappedFree, trialActive: true }, [], null, NOW)).toMatchObject({ isPaid: true, hasAccess: true });
    expect(reconcileUsageStatus(cappedFree, [], "free", NOW)).toEqual(cappedFree);
  });
});

describe("chargeUsage paid override", () => {
  afterEach(() => vi.clearAllMocks());
  const tables = (subs: unknown[], tokens: number) => (table: string) => {
    const rows = table === "subscriptions" ? subs : table === "trial_token_usage" ? [{ tokens }] : [];
    const q: any = { select: () => q, eq: () => q, order: () => q, limit: () => Promise.resolve({ data: rows, error: null }),
      maybeSingle: () => Promise.resolve({ data: rows[0] ?? null, error: null }) };
    return q;
  };
  it("allows a paid user the RPC wrongly capped at free, under the paid cap", async () => {
    rpc.mockResolvedValue({ data: { ok: false, code: "daily_limit" }, error: null });
    from.mockImplementation(tables([{ plan: "Plus", status: "active", current_period_end: null }], 60_000));
    await expect(chargeUsage("owner", "op")).resolves.toBeUndefined();
  });
  it("still stops a paid user over the PAID cap and a free user at free cap", async () => {
    rpc.mockResolvedValue({ data: { ok: false, code: "daily_limit" }, error: null });
    from.mockImplementation(tables([{ plan: "plus", status: "active", current_period_end: future }], 250_000));
    await expect(chargeUsage("owner", "op")).rejects.toThrow("renews tomorrow");
    from.mockImplementation(tables([], 50_000));
    await expect(chargeUsage("owner", "op")).rejects.toThrow("renews tomorrow");
  });
});
