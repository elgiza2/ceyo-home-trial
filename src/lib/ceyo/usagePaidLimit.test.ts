import { describe, expect, it, vi, afterEach } from "vitest";
import { activePaidTier, reconcileUsageStatus } from "./usage";
import { dailyTokenLimitForPlan, normalizePlanTier } from "@/lib/payments/plans";
const rpc = vi.hoisted(() => vi.fn());
const from = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { rpc, from } }));
import { chargeUsage, getUsageStatus, recordDailyTokens } from "./usage.server";

const NOW = Date.parse("2026-12-13T12:00:00Z");
const future = "2027-01-13T00:00:00Z", past = "2026-11-13T00:00:00Z";
const cappedFree = { plan: "free", isPaid: false, hasAccess: false, trialActive: false, tokensToday: 60_000, tokenLimit: 50_000 };

describe("plan name normalization (subscribed != free cap)", () => {
  it.each([["Plus", 500_000], ["ceyo_plus_monthly", 500_000], ["pro_plus", 500_000], ["PRO", 500_000], ["premium", 1_000_000], ["business", 1_000_000], ["starter", 500_000], ["free", 500_000], ["unknown-plan", 500_000], [null, 500_000]])(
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
  it("subscribed account at 60k tokens is NOT stopped by a stale low RPC cap", () => {
    const s = reconcileUsageStatus(cappedFree, [{ plan: "plus", status: "active", current_period_end: null }], null, NOW);
    expect(s).toMatchObject({ plan: "plus", isPaid: true, tokenLimit: 500_000, hasAccess: true });
  });
  it("paid cap still bounds, never below free: plus at 500k is capped, not unlimited", () => {
    const s = reconcileUsageStatus({ ...cappedFree, tokensToday: 500_000 }, [{ plan: "plus", status: "active", current_period_end: future }], null, NOW);
    expect(s.hasAccess).toBe(false); expect(s.tokenLimit).toBe(500_000);
    // Regression: at the old Plus number a subscriber must still have room.
    expect(reconcileUsageStatus({ ...cappedFree, tokensToday: 250_000 }, [{ plan: "plus", status: "active", current_period_end: future }], null, NOW).hasAccess).toBe(true);
  });
  it("RPC paid-but-free-cap and trial are raised; free user untouched", () => {
    expect(reconcileUsageStatus({ ...cappedFree, isPaid: true, plan: "free" }, [], null, NOW).tokenLimit).toBe(500_000);
    expect(reconcileUsageStatus({ ...cappedFree, trialActive: true }, [], null, NOW)).toMatchObject({ isPaid: true, hasAccess: true });
    expect(reconcileUsageStatus(cappedFree, [], "free", NOW)).toMatchObject({ plan: "free", isPaid: false, tokenLimit: 500_000, hasAccess: true });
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
    from.mockImplementation(tables([{ plan: "plus", status: "active", current_period_end: future }], 500_000));
    await expect(chargeUsage("owner", "op")).rejects.toThrow("renews tomorrow");
    from.mockImplementation(tables([], 500_000));
    await expect(chargeUsage("owner", "op")).rejects.toThrow("renews tomorrow");
  });
});

describe("live row shapes (fix7)", () => {
  it("provider=trial row with empty plan counts as plus while unexpired", () => {
    expect(activePaidTier([{ plan: "", provider: "trial", current_period_end: future }], null, NOW)).toBe("plus");
    expect(activePaidTier([{ plan: "", provider: "trial", current_period_end: past }], null, NOW)).toBeNull();
  });
  it("tier/product_id columns and alternate end fields count", () => {
    expect(activePaidTier([{ tier: "pro", expires_at: future }], null, NOW)).toBe("pro");
    expect(activePaidTier([{ product_id: "ceyo_ultra_yearly", next_billing_date: future }], null, NOW)).toBe("ultra");
  });
  it("profile grant honoured when rows carry no recognizable paid plan", () => {
    expect(activePaidTier([{ plan: "monthly", current_period_end: future }], "plus", NOW)).toBe("plus");
  });
  it("paid plan spellings never resolve free", () => {
    expect(dailyTokenLimitForPlan("paid")).toBe(500_000);
    expect(dailyTokenLimitForPlan("ceyo-plus-monthly")).toBe(500_000);
  });
  it("charge override trusts RPC isPaid hint under paid cap", async () => {
    rpc.mockResolvedValue({ data: { ok: false, code: "daily_limit", isPaid: true, tokensToday: 60_000 }, error: null });
    from.mockImplementation((table: string) => {
      const rows = table === "trial_token_usage" ? [{ tokens: 60_000 }] : [];
      const q: any = { select: () => q, eq: () => q, order: () => q, limit: () => Promise.resolve({ data: rows, error: null }), maybeSingle: () => Promise.resolve({ data: rows[0] ?? null, error: null }) };
      return q;
    });
    await expect(chargeUsage("owner", "op")).resolves.toBeUndefined();
  });
});

describe("missed paths after fix4/fix7", () => {
  afterEach(() => vi.clearAllMocks());
  const tables2 = (opts: { subs?: unknown[]; profile?: unknown; orders?: unknown[]; tokens?: number }) => (table: string) => {
    const rows = table === "subscriptions" ? (opts.subs ?? [])
      : table === "profiles" ? (opts.profile ? [opts.profile] : [])
      : table === "payment_orders" ? (opts.orders ?? [])
      : table === "trial_token_usage" ? [{ tokens: opts.tokens ?? 0 }] : [];
    const q: any = { select: () => q, eq: () => q, order: () => q, limit: () => Promise.resolve({ data: rows, error: null }),
      maybeSingle: () => Promise.resolve({ data: rows[0] ?? null, error: null }) };
    return q;
  };

  it.each(["daily_limit", "balance_exhausted", "no_access", "trial_ended", "trial_not_started"])(
    "charge override applies to code=%s, not only daily_limit", async (code) => {
      rpc.mockResolvedValue({ data: { ok: false, code }, error: null });
      from.mockImplementation(tables2({ subs: [{ plan: "plus", provider: "kashier", current_period_end: future }], tokens: 60_000 }));
      await expect(chargeUsage("owner", "op")).resolves.toBeUndefined();
    });

  it("paid account over the PAID cap gets the daily-limit message, never free/trial text", async () => {
    rpc.mockResolvedValue({ data: { ok: false, code: "trial_ended" }, error: null });
    from.mockImplementation(tables2({ subs: [{ plan: "plus", current_period_end: future }], tokens: 500_000 }));
    await expect(chargeUsage("owner", "op")).rejects.toThrow("renews tomorrow");
    await expect(chargeUsage("owner", "op")).rejects.not.toThrow(/trial has ended|free plan/);
  });

  it("plan spelling in tier/product_id is read even when plan is unrecognizable", () => {
    expect(activePaidTier([{ plan: "monthly", tier: "pro", current_period_end: future }], null, NOW)).toBe("pro");
    expect(activePaidTier([{ plan: "", product_id: "ceyo_ultra_yearly", current_period_end: future }], null, NOW)).toBe("ultra");
    expect(dailyTokenLimitForPlan("pro+")).toBe(500_000);
    expect(dailyTokenLimitForPlan("ceyo.plus.monthly")).toBe(500_000);
  });

  it("paid-provider row with unrecognizable plan and future period is paid", () => {
    expect(activePaidTier([{ plan: "monthly", provider: "kashier", current_period_end: future }], null, NOW)).toBe("plus");
    expect(activePaidTier([{ plan: "monthly", provider: "kashier", current_period_end: past }], null, NOW)).toBeNull();
    expect(activePaidTier([{ plan: "monthly", provider: "unknown", current_period_end: future }], null, NOW)).toBeNull();
  });

  it("epoch-seconds period end is not read as 1970/expired", () => {
    expect(activePaidTier([{ plan: "plus", current_period_end: Math.floor(Date.parse(future) / 1000) } as never], null, NOW)).toBe("plus");
  });

  it("future profiles.trial_ends_at grants Plus even when profile plan says free", () => {
    expect(activePaidTier([], "free", NOW, future)).toBe("plus");
    expect(activePaidTier([], "free", NOW, past)).toBeNull();
  });

  it("reconcile clears stale trialEnded for a real subscriber", () => {
    const s = reconcileUsageStatus({ ...cappedFree, trialEnded: true } as never,
      [{ plan: "plus", current_period_end: future }], null, NOW) as { trialEnded?: boolean; hasAccess: boolean };
    expect(s.trialEnded).toBe(false);
    expect(s.hasAccess).toBe(true);
  });

  it("recent paid subscription order reconciles when subscription/profile rows lag; gift order does not", async () => {
    rpc.mockResolvedValue({ data: { ok: false, code: "daily_limit" }, error: null });
    const recent = new Date(Date.now() - 86_400_000).toISOString();
    from.mockImplementation(tables2({ orders: [{ tier: "pro", interval: "monthly", status: "paid", purpose: "subscription", provider: "kashier", updated_at: recent }], tokens: 60_000 }));
    await expect(chargeUsage("owner", "op")).resolves.toBeUndefined();
    from.mockImplementation(tables2({ orders: [{ tier: "pro", interval: "monthly", status: "paid", purpose: "gift", provider: "kashier", updated_at: recent }], tokens: 500_000 }));
    await expect(chargeUsage("owner", "op")).rejects.toThrow("renews tomorrow");
    const old = new Date(Date.now() - 90 * 86_400_000).toISOString();
    from.mockImplementation(tables2({ orders: [{ tier: "pro", interval: "monthly", status: "paid", purpose: "subscription", provider: "kashier", updated_at: old }], tokens: 500_000 }));
    await expect(chargeUsage("owner", "op")).rejects.toThrow("renews tomorrow");
  });

  it("profile-only grant is read through the charge override", async () => {
    rpc.mockResolvedValue({ data: { ok: false, code: "balance_exhausted" }, error: null });
    from.mockImplementation(tables2({ profile: { plan: "ultra", trial_ends_at: null }, tokens: 60_000 }));
    await expect(chargeUsage("owner", "op")).resolves.toBeUndefined();
  });
});

describe("getUsageStatus reconciliation (missed paths)", () => {
  afterEach(() => vi.clearAllMocks());
  const dbWith = (rpcData: unknown, tables: Record<string, unknown[]>) => {
    const calls: { table: string; eqs: unknown[][] }[] = [];
    const db: any = {
      rpc: vi.fn(async () => ({ data: rpcData, error: null })),
      auth: { getUser: vi.fn(async () => ({ data: { user: null } })) },
      from: (table: string) => {
        const rec = { table, eqs: [] as unknown[][] }; calls.push(rec);
        const q: any = { select: () => q, eq: (...a: unknown[]) => { rec.eqs.push(a); return q; }, order: () => q,
          limit: () => Promise.resolve({ data: tables[table] ?? [], error: null }),
          maybeSingle: () => Promise.resolve({ data: (tables[table] ?? [])[0] ?? null, error: null }) };
        return q;
      },
    };
    return { db, calls };
  };

  it("reconciles a free-classified subscriber even under the free cap / missing tokensToday", async () => {
    const { db } = dbWith(
      { plan: "free", isPaid: false, hasAccess: true, remainingUsd: 0, stepUsd: 0.01 },
      { subscriptions: [{ plan: "pro", provider: "kashier", current_period_end: future }], profiles: [{ plan: "free" }] },
    );
    const s = await getUsageStatus(db, "owner");
    expect(s).toMatchObject({ plan: "pro", isPaid: true, tokenLimit: 500_000, hasAccess: true });
  });

  it("filters entitlement reads by userId when the caller provides it", async () => {
    const { db, calls } = dbWith(
      { plan: "free", isPaid: false, hasAccess: false, tokensToday: 60_000, tokenLimit: 50_000, remainingUsd: 0, stepUsd: 0.01 },
      { subscriptions: [{ plan: "plus", current_period_end: future }], profiles: [{ plan: "free" }] },
    );
    const s = await getUsageStatus(db, "owner-123");
    expect(s.hasAccess).toBe(true);
    expect(calls.find((c) => c.table === "subscriptions")?.eqs).toContainEqual(["user_id", "owner-123"]);
    expect(calls.find((c) => c.table === "profiles")?.eqs).toContainEqual(["id", "owner-123"]);
    expect(calls.find((c) => c.table === "payment_orders")?.eqs).toContainEqual(["user_id", "owner-123"]);
  });

  it("tolerates string/null legacy RPC fields instead of failing the gate", async () => {
    const { db } = dbWith(
      { plan: "plus", isPaid: "true", hasAccess: "true", tokensToday: "60000", tokenLimit: "50000", remainingUsd: null, stepUsd: null },
      {},
    );
    const s = await getUsageStatus(db, "owner");
    expect(s).toMatchObject({ isPaid: true, tokensToday: 60_000, tokenLimit: 500_000, hasAccess: true });
  });

  it("recordDailyTokens caps one bogus step far below a free day, not a full top-tier day", async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    await recordDailyTokens("owner", 5_000_000);
    expect(rpc).toHaveBeenCalledWith("record_trial_tokens", { p_user: "owner", p_tokens: 32_768 });
  });
});

describe("premium/free-limit regression (Dec 19)", () => {
  afterEach(() => vi.clearAllMocks());
  it("provider live-status spellings count as paid with no period end", () => {
    for (const status of ["SUBSCRIPTION_STATE_ACTIVE", "completed", "succeeded", "approved", "in_grace_period"]) {
      expect(activePaidTier([{ plan: "premium", status, current_period_end: null }], null, NOW)).toBe("ultra");
    }
    expect(activePaidTier([{ plan: "plus", status: "terminated", current_period_end: future }], null, NOW)).toBeNull();
  });
  it("paid order written as completed (not paid) reconciles a subscriber", async () => {
    rpc.mockResolvedValue({ data: { ok: false, code: "daily_limit" }, error: null });
    const recent = new Date(Date.now() - 86_400_000).toISOString();
    const rows: Record<string, unknown[]> = { payment_orders: [{ tier: "plus", interval: "monthly", status: "completed", purpose: "subscription", provider: "kashier", updated_at: recent }], trial_token_usage: [{ tokens: 60_000 }] };
    from.mockImplementation((table: string) => {
      const q: any = { select: () => q, eq: () => q, order: () => q, limit: () => Promise.resolve({ data: rows[table] ?? [], error: null }), maybeSingle: () => Promise.resolve({ data: (rows[table] ?? [])[0] ?? null, error: null }) };
      return q;
    });
    await expect(chargeUsage("owner", "op")).resolves.toBeUndefined();
  });
});
