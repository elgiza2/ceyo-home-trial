import { describe, expect, it, vi, beforeEach } from "vitest";
import { handlersOf, post, fakeAuth, makeDb, makeQuery } from "./testHelpers";

const { mockAuth, mockProviderFor, mockMethodsFor, mockPriceOf, mockEgyptPriceOf, mockKashier, mockDodo, mockPlay, mockAdmin, mockRegions } = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockProviderFor: vi.fn(),
  mockMethodsFor: vi.fn(),
  mockPriceOf: vi.fn(),
  mockEgyptPriceOf: vi.fn(),
  mockKashier: {
    subscriptionIntroStep: vi.fn(),
    egpRateCached: vi.fn(),
    createKashierOrder: vi.fn(),
    requestKashierWallet: vi.fn(),
    reconcileKashierWallet: vi.fn(),
    startTrial: vi.fn(),
    cancelTrial: vi.fn(),
    PaymentsUnavailable: class PaymentsUnavailable extends Error {},
  },
  mockDodo: { createDodoCheckout: vi.fn(), confirmDodo: vi.fn() },
  mockPlay: { verifyPlayPurchase: vi.fn(), verifyPlayGift: vi.fn(), restorePlayPurchase: vi.fn() },
  mockAdmin: { from: vi.fn(), auth: { admin: { getUserById: vi.fn() } } },
  mockRegions: { DODO_ENABLED: true },
}));
vi.mock("@/lib/ceyo/auth.server", () => ({ authenticate: mockAuth }));
vi.mock("@/lib/payments/regions", () => ({
  providerFor: mockProviderFor,
  methodsFor: mockMethodsFor,
  get DODO_ENABLED() { return mockRegions.DODO_ENABLED; },
}));
vi.mock("@/lib/payments/plans", () => ({
  priceOf: mockPriceOf, egyptPriceOf: mockEgyptPriceOf,
  INTRO_LADDER_USD: [1, 2, 6],
  introStepUsd: (step: number | null) => (step === 1 || step === 2 || step === 3 ? [1, 2, 6][step - 1] : null),
  introLadderPriceUsd: (full: number, step: number | null) => (step ? Math.min([1, 2, 6][step - 1], full) : full),
  introStepDiscountPercent: (full: number, step: number | null) =>
    (step && full > [1, 2, 6][step - 1] ? Math.min(99, Math.round((1 - [1, 2, 6][step - 1] / full) * 100)) : 0),
  // Faithful stand-in for the real resolver (matrix-tested in plans.test.ts
  // against the real catalogue); here it wires the mocked catalogue/rate.
  resolveServerPrice: ({ country, tier, interval, introStep, provider, egpPerUsd }: any) => {
    if (!country || country === "XX") return null;
    const fullUsd = mockPriceOf(tier, interval);
    if (fullUsd === null || fullUsd === undefined) return null;
    const step = interval === "monthly" && [1, 2, 3].includes(introStep) ? introStep : null;
    const introUsd = step ? [1, 2, 6][step - 1] : null;
    const usd = introUsd ?? fullUsd;
    const discountPercent = step && fullUsd > introUsd ? Math.min(99, Math.round((1 - introUsd / fullUsd) * 100)) : 0;
    if (provider === "dodo") return { country, amount: usd, currency: "USD", fullAmount: fullUsd, usd, fullUsd, introStep: step, introUsd, discountPercent };
    const egypt = country === "EG" ? mockEgyptPriceOf(tier, interval) : null;
    if ((introUsd !== null || egypt === null) && !(egpPerUsd > 10)) return null;
    const fullAmount = egypt ?? Math.ceil(fullUsd * egpPerUsd);
    return { country, amount: introUsd !== null ? Math.ceil(introUsd * egpPerUsd) : fullAmount, currency: "EGP", fullAmount, usd, fullUsd, introStep: step, introUsd, discountPercent };
  },
}));
vi.mock("@/lib/payments/kashier.server", () => mockKashier);
vi.mock("@/lib/payments/dodo.server", () => mockDodo);
vi.mock("@/lib/payments/googlePlay.server", () => mockPlay);
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: mockAdmin }));

import { Route } from "./billing";

const call = (body: unknown, headers?: Record<string, string>) =>
  post(Route, body, { url: "https://web.ceyo.si/api/billing", headers });

describe("POST /api/billing — auth and validation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue(fakeAuth(makeDb(), "user-1"));
    mockProviderFor.mockReturnValue("dodo");
    mockMethodsFor.mockReturnValue(["Card"]);
    mockPriceOf.mockReturnValue(15);
    mockKashier.subscriptionIntroStep.mockResolvedValue(0);
    mockKashier.egpRateCached.mockResolvedValue(48);
    mockEgyptPriceOf.mockImplementation((tier: string, interval: string) => ({ plus: 350, pro: 1050, ultra: 2100 }[tier] ?? null) * (interval === "yearly" ? 10 : 1));
    mockAdmin.auth.admin.getUserById.mockResolvedValue({ data: { user: { email: "u@example.com" } } });
  });

  it("returns 401 when unauthenticated", async () => {
    mockAuth.mockResolvedValue(null);
    const res = await call({ action: "quote", tier: "pro", interval: "monthly" });
    expect(res.status).toBe(401);
    expect(await res.text()).toBe("Unauthorized");
  });

  it.each([
    [null],
    [undefined],
    [{}],
    [{ action: "nope" }],
    [{ action: "quote" }],
    [{ action: "quote", tier: "pro" }],
    [{ action: "quote", tier: "pro", interval: "weekly" }],
    [{ action: "quote", tier: "mega", interval: "monthly" }],
    [{ action: "quote", tier: "pro", interval: "monthly", platform: "ios" }],
    [{ action: "kashier_wallet", tier: "pro", interval: "monthly" }],
    [{ action: "kashier_wallet", tier: "pro", interval: "monthly", phone: "1234567" }],
    [{ action: "kashier_wallet", tier: "pro", interval: "monthly", phone: "1".repeat(21) }],
    [{ action: "kashier_wallet_check" }],
    [{ action: "kashier_wallet_check", orderId: "1234" }],
    [{ action: "kashier_wallet_check", orderId: "x".repeat(81) }],
    [{ action: "dodo_check", orderId: "1234" }],
    [{ action: "play", tier: "pro", interval: "monthly", purchaseToken: "short" }],
    [{ action: "play", tier: "pro", interval: "monthly", purchaseToken: "x".repeat(4097) }],
    [{ action: "play_restore", purchaseToken: "short" }],
  ])("returns 400 for an invalid body: %j", async (body) => {
    const res = await call(body);
    expect(res.status).toBe(400);
    expect(await res.text()).toBe("Invalid request");
  });

  it("accepts a malformed JSON body as 400", async () => {
    const res = await post(Route, "{bad json", { url: "https://x/api/billing" });
    expect(res.status).toBe(400);
  });
});

describe("POST /api/billing — quote", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue(fakeAuth(makeDb(), "user-1"));
    mockProviderFor.mockReturnValue("dodo");
    mockMethodsFor.mockReturnValue(["Card"]);
    mockPriceOf.mockImplementation((tier: string, interval: string) => (interval === "yearly" ? 120 : 15));
    mockKashier.subscriptionIntroStep.mockResolvedValue(0);
    mockKashier.egpRateCached.mockResolvedValue(48);
    mockEgyptPriceOf.mockImplementation((tier: string, interval: string) => ({ plus: 350, pro: 1050, ultra: 2100 }[tier] ?? null) * (interval === "yearly" ? 10 : 1));
  });

  const quote = (extra: Record<string, unknown> = {}, headers?: Record<string, string>) =>
    call({ action: "quote", tier: "pro", interval: "monthly", ...extra }, headers);

  it("uses cf-ipcountry only on the Cloudflare zone; a spoofable header elsewhere is unknown country, not US", async () => {
    const res = await quote({}, { "cf-ipcountry": "EG" });
    expect((await res.json()).country).toBe("EG");
    const spoofed = await post(Route, { action: "quote", tier: "pro", interval: "monthly" }, {
      url: "https://ceyo.vercel.app/api/billing", headers: { "cf-ipcountry": "EG" },
    });
    expect(spoofed.status).toBe(503);
  });

  it("falls back to x-vercel-ip-country", async () => {
    const res = await quote({}, { "x-vercel-ip-country": "SA" });
    expect((await res.json()).country).toBe("SA");
  });

  it("unknown IP country fails closed (503): timezone/language/Accept-Language/client fields never price", async () => {
    for (const [extra, headers] of [
      [{ tz: "Africa/Cairo" }, { "cf-ipcountry": "XX" }],
      [{ tz: "Africa/Cairo", country: "EG", amount: 1, currency: "EGP" }, { "accept-language": "ar-EG,ar;q=0.9" }],
      [{}, {}],
    ] as const) {
      const res = await quote(extra, headers);
      expect(res.status).toBe(503);
      expect(await res.json()).toEqual({ error: "Payments are not available right now" });
    }
    expect(mockKashier.subscriptionIntroStep).not.toHaveBeenCalled();
  });

  it("client-sent amount/currency/country/tz cannot change an Egypt quote", async () => {
    mockProviderFor.mockReturnValue("kashier");
    const res = await quote(
      { tz: "America/New_York", country: "US", amount: 1, currency: "USD" },
      { "cf-ipcountry": "EG", "accept-language": "en-US" },
    );
    const body = await res.json();
    expect(body).toMatchObject({ country: "EG", currency: "EGP", amount: 1050, fullAmount: 1050 });
    // Egypt regular price is fixed EGP: no FX rate is even fetched.
    expect(mockKashier.egpRateCached).not.toHaveBeenCalled();
  });

  it("returns the dodo quote shape for a non-Egypt country", async () => {
    mockProviderFor.mockReturnValue("dodo");
    mockMethodsFor.mockReturnValue(["Card", "Apple Pay"]);
    const res = await quote({}, { "cf-ipcountry": "US" });
    const body = await res.json();
    expect(body).toMatchObject({
      country: "US",
      provider: "dodo",
      methods: ["Card", "Apple Pay"],
      usd: 15,
      fullUsd: 15,
      fullAmount: 15,
      discountPercent: 0,
      amount: 15,
      currency: "USD",
      approximate: false,
    });
  });

  it("returns the step-1 ($1) EGP quote with the regular Egypt price beside it", async () => {
    mockProviderFor.mockReturnValue("kashier");
    mockKashier.subscriptionIntroStep.mockResolvedValue(1);
    const res = await quote({}, { "cf-ipcountry": "EG" });
    const body = await res.json();
    expect(body.provider).toBe("kashier");
    expect(body.currency).toBe("EGP");
    expect(body.introStep).toBe(1);
    expect(body.introUsd).toBe(1);
    expect(body.ladderUsd).toEqual([1, 2, 6]);
    expect(body.introEligible).toBe(true);
    expect(body.firstMonthUsd).toBe(1);
    expect(body.usd).toBe(1);
    // Regular price from month four is Egypt's fixed Pro EGP 1,050.
    expect(body.fullAmount).toBe(1050);
    // Step 1 charges the EGP equivalent of $1 (fixture rate 48).
    expect(body.amount).toBe(48);
    expect(mockKashier.egpRateCached).toHaveBeenCalled();
  });

  it.each([[2, 2, 96], [3, 6, 288]])("quotes ladder step %s at $%s", async (step, stepUsd, egp) => {
    mockProviderFor.mockReturnValue("kashier");
    mockKashier.subscriptionIntroStep.mockResolvedValue(step);
    const res = await quote({}, { "cf-ipcountry": "EG" });
    const body = await res.json();
    expect(body.introStep).toBe(step);
    expect(body.introUsd).toBe(stepUsd);
    expect(body.usd).toBe(stepUsd);
    expect(body.amount).toBe(egp);
    expect(body.fullAmount).toBe(1050);
    expect(body.introEligible).toBe(true);
  });

  it("quotes the regular price when the ladder is exhausted", async () => {
    mockProviderFor.mockReturnValue("kashier");
    mockKashier.subscriptionIntroStep.mockResolvedValue(0);
    const res = await quote({}, { "cf-ipcountry": "EG" });
    const body = await res.json();
    expect(body.introStep).toBeNull();
    expect(body.introUsd).toBeNull();
    expect(body.ladderUsd).toEqual([1, 2, 6]);
    expect(body.introEligible).toBe(false);
    expect(body.firstMonthUsd).toBeNull();
    expect(body.discountPercent).toBe(0);
    expect(body.amount).toBe(1050);
  });

  it("forces Kashier for gift quotes; non-Egypt gift buyers get card only, never Vodafone Cash", async () => {
    mockProviderFor.mockReturnValue("dodo");
    const res = await quote({ gift: true }, { "cf-ipcountry": "US" });
    const body = await res.json();
    expect(body.provider).toBe("kashier");
    expect(body.methods).toEqual(["Card"]);
    expect(body.currency).toBe("EGP");
    expect(body.discountPercent).toBe(0);
  });

  it("Egypt gift quotes keep card + Vodafone Cash at the fixed EGP price", async () => {
    mockProviderFor.mockReturnValue("dodo");
    const res = await quote({ gift: true }, { "cf-ipcountry": "EG" });
    const body = await res.json();
    expect(body.provider).toBe("kashier");
    expect(body.methods).toEqual(["Card", "Vodafone Cash"]);
    expect(body.currency).toBe("EGP");
    expect(body.amount).toBe(1050);
  });

  it("marks google_play quotes approximate", async () => {
    const res = await quote({ platform: "google_play" }, { "cf-ipcountry": "US" });
    expect((await res.json()).approximate).toBe(true);
  });

  it("skips the web ladder on google_play even for Kashier countries", async () => {
    mockProviderFor.mockReturnValue("kashier");
    const res = await quote({ platform: "google_play" }, { "cf-ipcountry": "EG" });
    const body = await res.json();
    expect(body.discountPercent).toBe(0);
    expect(body.introStep).toBeNull();
    expect(body.introEligible).toBe(false);
    expect(mockKashier.subscriptionIntroStep).not.toHaveBeenCalled();
  });
});

describe("POST /api/billing — actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue(fakeAuth(makeDb(), "user-1"));
    mockAdmin.auth.admin.getUserById.mockResolvedValue({ data: { user: { email: "u@example.com" } } });
  });

  it("kashier_card creates an order", async () => {
    mockKashier.createKashierOrder.mockResolvedValue({ url: "https://kashier/checkout" });
    const res = await call({ action: "kashier_card", tier: "pro", interval: "yearly", gift: true, amount: 1, currency: "USD", country: "EG", tz: "Africa/Cairo" }, { "cf-ipcountry": "US" });
    expect(await res.json()).toEqual({ url: "https://kashier/checkout" });
    // Server IP country only; client amount/currency/country/tz ignored.
    expect(mockKashier.createKashierOrder).toHaveBeenCalledWith("user-1", "pro", "yearly", "card", "https://web.ceyo.si", true, "US", "", undefined);
  });

  it("kashier_card forwards the attempt idempotency key", async () => {
    mockKashier.createKashierOrder.mockResolvedValue({ orderId: "ceyo_x" });
    const key = "a".repeat(32);
    const res = await call({ action: "kashier_card", tier: "plus", interval: "monthly", idempotencyKey: key }, { "cf-ipcountry": "US" });
    expect(res.status).toBe(200);
    expect(mockKashier.createKashierOrder).toHaveBeenCalledWith(
      "user-1", "plus", "monthly", "card", "https://web.ceyo.si", false, "US", key, undefined);
  });

  it("kashier_card forwards the displayed total as a guard, never as the price", async () => {
    mockKashier.createKashierOrder.mockResolvedValue({ orderId: "ceyo_x", amount: 108, currency: "EGP" });
    const res = await call(
      { action: "kashier_card", tier: "plus", interval: "monthly", expectedAmount: 108, expectedCurrency: "EGP" },
      { "cf-ipcountry": "EG" });
    expect(res.status).toBe(200);
    expect(mockKashier.createKashierOrder).toHaveBeenCalledWith(
      "user-1", "plus", "monthly", "card", "https://web.ceyo.si", false, "EG", "",
      { amount: 108, currency: "EGP" });
  });

  it("kashier_card rejects a malformed idempotency key", async () => {
    const res = await call({ action: "kashier_card", tier: "plus", interval: "monthly", idempotencyKey: "nope" });
    expect(res.status).toBe(400);
    expect(mockKashier.createKashierOrder).not.toHaveBeenCalled();
  });

  it("kashier_wallet looks up the caller's email first (Egypt only)", async () => {
    mockKashier.requestKashierWallet.mockResolvedValue({ status: "pending" });
    const res = await call({ action: "kashier_wallet", tier: "pro", interval: "monthly", phone: "01012345678" }, { "cf-ipcountry": "EG" });
    expect(await res.json()).toEqual({ status: "pending" });
    expect(mockKashier.requestKashierWallet).toHaveBeenCalledWith(
      "user-1", "u@example.com", "pro", "monthly", "01012345678", "https://web.ceyo.si", false, "EG", "", undefined,
    );
  });

  it("kashier_wallet is refused outside Egypt, gift included", async () => {
    const res = await call({ action: "kashier_wallet", tier: "pro", interval: "monthly", phone: "01012345678", gift: true }, { "cf-ipcountry": "SA" });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toContain("Egypt only");
    expect(mockKashier.requestKashierWallet).not.toHaveBeenCalled();
  });

  it("kashier_card/wallet with unknown IP country fail closed and create no order", async () => {
    for (const body of [
      { action: "kashier_card", tier: "pro", interval: "monthly", tz: "Africa/Cairo" },
      { action: "kashier_wallet", tier: "pro", interval: "monthly", phone: "01012345678", tz: "Africa/Cairo" },
    ]) {
      const res = await call(body, { "accept-language": "ar-EG" });
      expect(res.status).toBe(503);
    }
    expect(mockKashier.createKashierOrder).not.toHaveBeenCalled();
    expect(mockKashier.requestKashierWallet).not.toHaveBeenCalled();
  });

  it("cancel_subscription never claims success when stopping the saved-card charge fails", async () => {
    const future = new Date(Date.now() + 86_400_000).toISOString();
    mockAdmin.from.mockImplementation((table: string) =>
      table === "card_billing"
        ? makeQuery({ error: { message: "boom" } })
        : makeQuery({ maybeSingle: { provider: "kashier", current_period_end: future, plan: "plus" } }));
    const res = await call({ action: "cancel_subscription" });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toContain("automatic charge");
  });

  it("kashier_wallet_check reconciles by order id", async () => {
    mockKashier.reconcileKashierWallet.mockResolvedValue({ paid: true });
    const res = await call({ action: "kashier_wallet_check", orderId: "order-12345" });
    expect(await res.json()).toEqual({ paid: true });
    expect(mockKashier.reconcileKashierWallet).toHaveBeenCalledWith("user-1", "order-12345");
  });

  it("dodo creates a checkout with the server IP country, ignoring a client-sent country", async () => {
    mockDodo.createDodoCheckout.mockResolvedValue({ checkoutUrl: "https://dodo/x" });
    const res = await call({ action: "dodo", tier: "pro", interval: "monthly", country: "EG" }, { "cf-ipcountry": "us" });
    expect(await res.json()).toEqual({ checkoutUrl: "https://dodo/x" });
    expect(mockDodo.createDodoCheckout).toHaveBeenCalledWith("user-1", "u@example.com", "pro", "monthly", "US", "https://web.ceyo.si");
  });

  it("dodo_check confirms by order id", async () => {
    mockDodo.confirmDodo.mockResolvedValue({ confirmed: true });
    const res = await call({ action: "dodo_check", orderId: "dodo-1" });
    expect(await res.json()).toEqual({ confirmed: true });
  });

  it("dodo returns 503 when Dodo is paused", async () => {
    mockRegions.DODO_ENABLED = false;
    try {
      const res = await call({ action: "dodo", tier: "pro", interval: "monthly" }, { "cf-ipcountry": "US" });
      expect(res.status).toBe(503);
      expect(await res.json()).toEqual({ error: "Payments are not available right now" });
      expect(mockDodo.createDodoCheckout).not.toHaveBeenCalled();
    } finally {
      mockRegions.DODO_ENABLED = true;
    }
  });

  it.each([
    ["play", "verifyPlayPurchase"],
    ["play_gift", "verifyPlayGift"],
  ])("%s verifies the purchase token", async (action, fn) => {
    (mockPlay as any)[fn].mockResolvedValue({ ok: true });
    const res = await call({ action, tier: "pro", interval: "yearly", purchaseToken: "token-1234567890" });
    expect(await res.json()).toEqual({ ok: true });
    expect((mockPlay as any)[fn]).toHaveBeenCalledWith("user-1", "pro", "yearly", "token-1234567890");
  });

  it("play_restore restores by token only", async () => {
    mockPlay.restorePlayPurchase.mockResolvedValue({ restored: true });
    const res = await call({ action: "play_restore", purchaseToken: "token-1234567890" });
    expect(await res.json()).toEqual({ restored: true });
    expect(mockPlay.restorePlayPurchase).toHaveBeenCalledWith("user-1", "token-1234567890");
  });

  it.each(["web", "google_play"])("start_trial always rejects on %s without any RPC (trial cancelled)", async (platform) => {
    const res = await call({ action: "start_trial", platform });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toContain("free trial is no longer available");
    expect(mockKashier.startTrial).not.toHaveBeenCalled();
    expect(mockKashier.createKashierOrder).not.toHaveBeenCalled();
  });

  it("cancel_trial cancels back to free", async () => {
    mockKashier.cancelTrial.mockResolvedValue({ ok: true, plan: "free" });
    const res = await call({ action: "cancel_trial", platform: "web" });
    expect(await res.json()).toEqual({ ok: true, plan: "free" });
    expect(mockKashier.cancelTrial).toHaveBeenCalledWith("user-1");
  });

  it("maps PaymentsUnavailable to 503 with a generic message", async () => {
    mockKashier.createKashierOrder.mockRejectedValue(new mockKashier.PaymentsUnavailable("Kashier down"));
    const res = await call({ action: "kashier_card", tier: "pro", interval: "monthly" }, { "cf-ipcountry": "EG" });
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: "Payments are not available right now" });
  });

  it("maps other failures to 400 with the message (truncated at 200 chars)", async () => {
    mockKashier.createKashierOrder.mockRejectedValue(new Error("x".repeat(500)));
    const res = await call({ action: "kashier_card", tier: "pro", interval: "monthly" }, { "cf-ipcountry": "EG" });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toHaveLength(200);
    expect(body.error).toBe("x".repeat(200));
  });
});
