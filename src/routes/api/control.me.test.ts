import { describe, expect, it, vi, beforeEach } from "vitest";
import { get, makeDb } from "./testHelpers";

const { mockAuth, mockUsage } = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockUsage: vi.fn(),
}));
vi.mock("@/lib/ceyo/auth.server", () => ({ authenticate: mockAuth }));
vi.mock("@/lib/ceyo/usage.server", () => ({ getUsageStatus: mockUsage }));

import { Route } from "./control.me";

const usage = (over: Record<string, unknown> = {}) => ({
  plan: "plus",
  isPaid: true,
  hasAccess: true,
  trialActive: false,
  trialEndsAt: null,
  trialUsed: true,
  trialEligible: false,
  trialEnded: false,
  tokensToday: 250,
  tokenLimit: 1000,
  remainingUsd: 0,
  stepUsd: 0.01,
  ...over,
});

function dbWith(profile: Record<string, unknown> | null, email: string | null = "user@example.com") {
  const db: any = makeDb({ profiles: { maybeSingle: profile } });
  db.auth = {
    getUser: vi.fn().mockResolvedValue({
      data: { user: { id: "user-1", email } },
      error: null,
    }),
  };
  return db;
}

const call = () =>
  get(Route, "https://x/api/control/me", { authorization: "Bearer test-token" });

describe("GET /api/control/me", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue({ db: dbWith({ display_name: "Hamza", username: "hamza" }), userId: "user-1" });
    mockUsage.mockResolvedValue(usage());
  });

  it("returns 401 when unauthenticated", async () => {
    mockAuth.mockRejectedValue(new Error("Please sign in"));
    const res = await call();
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Please sign in" });
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(mockUsage).not.toHaveBeenCalled();
  });

  it("returns the account snapshot with usage as a percentage only", async () => {
    const res = await call();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = await res.json();
    expect(body).toEqual({
      userId: "user-1",
      email: "user@example.com",
      displayName: "Hamza",
      username: "hamza",
      plan: "plus",
      isPaid: true,
      hasAccess: true,
      trialActive: false,
      trialEndsAt: null,
      usagePercent: 25,
      pricing: { plus: 20, pro: 60, ultra: 120 },
      app: { package: "si.ceyo.control", minAndroid: 12 },
    });
    // No token numbers or secrets ever leave this endpoint.
    const raw = JSON.stringify(body);
    expect(raw).not.toContain("tokensToday");
    expect(raw).not.toContain("tokenLimit");
    expect(raw).not.toContain("250");
    expect(raw).not.toContain("1000");
  });

  it("clamps usagePercent to 0-100", async () => {
    mockUsage.mockResolvedValue(usage({ tokensToday: 5000, tokenLimit: 1000 }));
    expect((await (await call()).json()).usagePercent).toBe(100);
    mockUsage.mockResolvedValue(usage({ tokensToday: 0, tokenLimit: 0 }));
    expect((await (await call()).json()).usagePercent).toBe(0);
  });

  it("reports trial state for a free account on trial", async () => {
    mockUsage.mockResolvedValue(usage({
      plan: "free", isPaid: true, trialActive: true, trialEndsAt: "2026-12-27T00:00:00.000Z",
    }));
    const body = await (await call()).json();
    expect(body.plan).toBe("free");
    expect(body.trialActive).toBe(true);
    expect(body.trialEndsAt).toBe("2026-12-27T00:00:00.000Z");
  });

  it("degrades to null profile fields when the profile row is missing", async () => {
    mockAuth.mockResolvedValue({ db: dbWith(null, null), userId: "user-1" });
    const res = await call();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.displayName).toBeNull();
    expect(body.username).toBeNull();
    expect(body.email).toBeNull();
  });

  it("degrades column sets when a profile column does not exist", async () => {
    // First select (display_name,username) errors, display_name alone works.
    let attempt = 0;
    const db: any = {
      from: () => {
        attempt += 1;
        const fail = attempt === 1;
        const q: any = {};
        q.select = () => q;
        q.eq = () => q;
        q.maybeSingle = async () => fail
          ? { data: null, error: { message: "column profiles.username does not exist" } }
          : { data: { display_name: "Hamza" }, error: null };
        return q;
      },
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1", email: "u@x.co" } }, error: null }) },
    };
    mockAuth.mockResolvedValue({ db, userId: "user-1" });
    const body = await (await call()).json();
    expect(body.displayName).toBe("Hamza");
    expect(body.username).toBeNull();
  });

  it("returns 503 when usage cannot be checked", async () => {
    mockUsage.mockRejectedValue(new Error("Could not check usage. Please try again later."));
    const res = await call();
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({
      error: "Could not check usage. Please try again later.",
      code: "usage_unavailable",
    });
    expect(res.headers.get("cache-control")).toBe("no-store");
  });
});
