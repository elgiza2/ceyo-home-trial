import { afterEach, describe, expect, it, vi } from "vitest";
import { DAILY_LIMIT_MESSAGE, FREE_BOT_LIMIT, FREE_DAILY_TOKEN_LIMIT, NO_ACCESS_MESSAGE, TRIAL_ENDED_MESSAGE, blockedMessage, dailyLimitForPlan, isUsageExhausted, trialDaysLeft, usageMessageText, usagePercent, type UsageStatus } from "./usage";
import { dailyTokenLimitForPlan } from "@/lib/payments/plans";
const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { rpc } }));
import { assertBotSlotAvailable, chargeUsage, checkUsageAvailable, usageFailure } from "./usage.server";
import { createClient } from "@supabase/supabase-js";
// Entitlement reconciliation reads subscriptions/profiles/payment_orders;
// stub them empty so these tests never touch the network.
// db.rpc is typed against an unknown schema, so its resolved value is
// PostgrestSingleResponse<null>; cast the fixture (incl. the success flag
// supabase-js now requires) instead of weakening the production types.
const mockUsageRpc = (db: ReturnType<typeof createClient>, data: Record<string, unknown>) =>
  vi.spyOn(db, "rpc").mockResolvedValue({ data, error: null, count: null, status: 200, statusText: "OK", success: true } as never);
const stubEntitlement = (db: ReturnType<typeof createClient>) => {
  const q: any = { select: () => q, eq: () => q, order: () => q, limit: () => Promise.resolve({ data: [], error: null }), maybeSingle: () => Promise.resolve({ data: null, error: null }) };
  vi.spyOn(db, "from").mockReturnValue(q as never);
  return db;
};
const balance: UsageStatus = { plan: "free", isPaid: false, hasAccess: false, trialActive: false, trialEndsAt: null, trialUsed: false, tokensToday: 0, tokenLimit: 500_000, allowanceUsd: 0.05, spentUsd: 0, remainingUsd: 0.05, stepUsd: 0.01 };
describe("Usage percentage", () => {
  it.each([10, 20, 50, 70, 90, 100])("reports %i percent of the daily token cap", (percentage) => {
    expect(usagePercent({ ...balance, tokensToday: balance.tokenLimit * percentage / 100 })).toBe(percentage);
  });
  it("bounds usage at 100 percent", () => { expect(usagePercent({ ...balance, tokensToday: 600_000 })).toBe(100); });
  it("a paid cap, not the legacy USD allowance, drives the percent", () => {
    // RPC free USD allowance exhausted, but only 60k of the 250k Plus cap used.
    expect(usagePercent({ ...balance, plan: "plus", isPaid: true, tokensToday: 60_000, tokenLimit: 250_000, allowanceUsd: 0.05, spentUsd: 0.05 })).toBe(24);
  });
  it("falls back to the USD allowance only with no token cap", () => {
    expect(usagePercent({ ...balance, tokenLimit: 0, spentUsd: 0.025 })).toBe(50);
  });
});
describe("Free tier and tiered daily caps", () => {
  it("caps the free tier at 500,000 tokens a day", () => {
    expect(FREE_DAILY_TOKEN_LIMIT).toBe(500_000);
    expect(dailyTokenLimitForPlan("free")).toBe(500_000);
    expect(dailyTokenLimitForPlan(null)).toBe(500_000);
    expect(dailyTokenLimitForPlan("unknown-plan")).toBe(500_000);
  });
  it("raises the daily cap per paid plan", () => {
    expect(dailyTokenLimitForPlan("plus")).toBe(500_000);
    expect(dailyTokenLimitForPlan("pro")).toBe(500_000);
    expect(dailyTokenLimitForPlan("ultra")).toBe(1_000_000);
    expect(dailyLimitForPlan("pro")).toBe(500_000);
  });
  it("limits the free plan to one bot", () => { expect(FREE_BOT_LIMIT).toBe(1); });
  it("blocks with the free-plan message, never a trial message", () => {
    expect(blockedMessage({ ...balance, hasAccess: false })).toBe(NO_ACCESS_MESSAGE);
    expect(blockedMessage({ ...balance, hasAccess: true, tokensToday: 500_000, tokenLimit: 500_000 })).toBe(DAILY_LIMIT_MESSAGE);
    expect(blockedMessage({ ...balance, hasAccess: true, tokensToday: 10, tokenLimit: 500_000 })).toBe(NO_ACCESS_MESSAGE);
  });
  it("translates the usage messages to Arabic and never shows trial text", () => {
    expect(usageMessageText(DAILY_LIMIT_MESSAGE, true)).toContain("بكرة");
    expect(usageMessageText(NO_ACCESS_MESSAGE, true)).toContain("من غير كارت");
    expect(usageMessageText("Your 3-day free trial has ended. Subscribe to continue.", false)).toBe(NO_ACCESS_MESSAGE);
    expect(usageMessageText("Your 3-day free trial has ended. Subscribe to continue.", true)).not.toContain("تجربة");
  });
  it("still counts legacy trial messages as exhaustion (database may return them until updated)", () => {
    expect(isUsageExhausted(DAILY_LIMIT_MESSAGE)).toBe(true);
    expect(isUsageExhausted("Your 3-day free trial has ended. Subscribe to continue.")).toBe(true);
    expect(isUsageExhausted("Could not check usage")).toBe(false);
  });
});
describe("Usage enforcement", () => {
  afterEach(() => vi.clearAllMocks());
  it("stops an exhausted account instead of invoking more AI", async () => {
    rpc.mockResolvedValue({ data: { ok: false, code: "balance_exhausted", tokensToday: 500000 }, error: null });
    await expect(chargeUsage("owner", "operation")).rejects.toThrow("renews tomorrow");
    expect(rpc).toHaveBeenCalledWith("charge_agent_usage", { p_user_id: "owner", p_operation_key: "operation" });
  });
  it("fails closed on a missing accounting service", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "offline" } });
    await expect(chargeUsage("owner", "operation")).rejects.toThrow("Could not check usage");
  });
  it("rejects exhausted access-token requests before provider work", async () => {
    const db = stubEntitlement(createClient("https://example.supabase.co", "test"));
    mockUsageRpc(db, { isPaid: false, tokensToday: 500000, tokenLimit: 500000, remainingUsd: 0, stepUsd: 0.01 });
    await expect(checkUsageAvailable(db)).rejects.toThrow("renews tomorrow");
  });
  it("allows a free user under the daily cap even when legacy RPC denies access", async () => {
    const db = stubEntitlement(createClient("https://example.supabase.co", "test"));
    mockUsageRpc(db, { isPaid: false, hasAccess: false, tokensToday: 10, remainingUsd: 0.01, stepUsd: 0.01 });
    await expect(checkUsageAvailable(db)).resolves.toBeUndefined();
  });
  it("allows an active paid subscription without free allowance", async () => {
    const db = stubEntitlement(createClient("https://example.supabase.co", "test"));
    mockUsageRpc(db, { isPaid: true, remainingUsd: 0, stepUsd: 0.01 });
    await expect(checkUsageAvailable(db)).resolves.toBeUndefined();
  });
  it("does not disguise an accounting outage as exhaustion", () => {
    expect(usageFailure(new Error("Could not check usage")).status).toBe(503);
    expect(usageFailure(new Error(DAILY_LIMIT_MESSAGE)).status).toBe(402);
    expect(usageFailure(new Error("Your 3-day free trial has ended. Subscribe to continue.")).status).toBe(402);
  });
});
describe("Free plan access (no trial)", () => {
  it("lets a free user the database grants access use the bots", async () => {
    const db = stubEntitlement(createClient("https://example.supabase.co", "test"));
    mockUsageRpc(db, { isPaid: false, hasAccess: true, remainingUsd: 0, stepUsd: 0.01 });
    await expect(checkUsageAvailable(db)).resolves.toBeUndefined();
  });
  it("trusts the database access flag instead of legacy trial flags", async () => {
    const db = stubEntitlement(createClient("https://example.supabase.co", "test"));
    mockUsageRpc(db, { isPaid: false, hasAccess: true, trialActive: false, remainingUsd: 0, stepUsd: 0.01 });
    await expect(checkUsageAvailable(db)).resolves.toBeUndefined();
  });
  it("free is permanent: legacy RPC hasAccess=false does not block under the daily cap", async () => {
    const db = stubEntitlement(createClient("https://example.supabase.co", "test"));
    mockUsageRpc(db, { isPaid: false, hasAccess: false, tokensToday: 0, tokenLimit: 50000, remainingUsd: 0, stepUsd: 0.01 });
    await expect(checkUsageAvailable(db)).resolves.toBeUndefined();
  });
});
describe("Daily token limit", () => {
  afterEach(() => vi.clearAllMocks());
  it("stops a user at the daily limit and says it renews tomorrow", async () => {
    rpc.mockResolvedValue({ data: { ok: false, code: "daily_limit", tokensToday: 500000 }, error: null });
    await expect(chargeUsage("owner", "operation")).rejects.toThrow("renews tomorrow");
  });
  it("legacy trial_not_started does not block a free user under the daily cap", async () => {
    rpc.mockResolvedValue({ data: { ok: false, code: "trial_not_started", tokensToday: 0 }, error: null });
    await expect(chargeUsage("owner", "operation")).resolves.toBeUndefined();
  });
  it("treats the daily limit as a usage stop (402), not an outage", () => {
    expect(usageFailure(new Error(DAILY_LIMIT_MESSAGE)).status).toBe(402);
  });
});
describe("Free-plan bot limit", () => {
  afterEach(() => vi.clearAllMocks());
  const usageRow = (isPaid: boolean) => ({ isPaid, hasAccess: true, remainingUsd: 0, stepUsd: 0.01 });
  const botCount = (count: number) => ({ select: () => ({ eq: () => Promise.resolve({ count, error: null }) }) });
  it("blocks a free user who already has one bot", async () => {
    const db = createClient("https://example.supabase.co", "test");
    mockUsageRpc(db, usageRow(false));
    vi.spyOn(db, "from").mockReturnValue(botCount(1) as never);
    await expect(assertBotSlotAvailable(db, "owner")).rejects.toThrow("free plan includes one bot");
  });
  it("allows a free user with no bots yet (onboarding primary bot)", async () => {
    const db = createClient("https://example.supabase.co", "test");
    mockUsageRpc(db, usageRow(false));
    vi.spyOn(db, "from").mockReturnValue(botCount(0) as never);
    await expect(assertBotSlotAvailable(db, "owner")).resolves.toBeUndefined();
  });
  it("does not count bots for paid users", async () => {
    const db = createClient("https://example.supabase.co", "test");
    mockUsageRpc(db, usageRow(true));
    const from = vi.spyOn(db, "from").mockReturnValue(botCount(5) as never);
    await expect(assertBotSlotAvailable(db, "owner")).resolves.toBeUndefined();
    expect(from).not.toHaveBeenCalled();
  });
});

describe("legacy free Plus trial usage state", () => {
  it("counts whole days left, ceil, never negative", () => {
    const now = Date.parse("2026-12-11T12:00:00Z");
    expect(trialDaysLeft("2026-12-18T00:00:00Z", now)).toBe(7);
    expect(trialDaysLeft("2026-12-12T00:00:00Z", now)).toBe(1);
    expect(trialDaysLeft("2026-12-10T00:00:00Z", now)).toBe(0);
    expect(trialDaysLeft(null, now)).toBeNull();
    expect(trialDaysLeft("not-a-date", now)).toBeNull();
  });
  it("shows the trial-ended message only after the trial actually ended", () => {
    expect(blockedMessage({ ...balance, hasAccess: false, trialEnded: true })).toBe(TRIAL_ENDED_MESSAGE);
    expect(blockedMessage({ ...balance, hasAccess: false, trialEnded: true, trialActive: true })).toBe(NO_ACCESS_MESSAGE);
    expect(usageMessageText(TRIAL_ENDED_MESSAGE, true)).toContain("أول شهر بـ1 دولار");
    expect(isUsageExhausted(TRIAL_ENDED_MESSAGE)).toBe(true);
  });
});
