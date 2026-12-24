import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockQuery, mockAuthState, mockPlay, mockSession } = vi.hoisted(() => ({
  mockQuery: vi.fn(),
  mockAuthState: vi.fn(),
  mockPlay: vi.fn(),
  mockSession: vi.fn(),
}));
vi.mock("@tanstack/react-query", () => ({ useQuery: mockQuery }));
vi.mock("@/lib/authStore", () => ({ getAuthState: mockAuthState }));
vi.mock("@/lib/native/playBilling", () => ({ isPlayApp: mockPlay }));
vi.mock("@/integrations/supabase/legacyClient", () => ({ supabase: { auth: { getSession: mockSession } } }));

import { useLocalPlanPrices } from "./useLocalPlanPrices";

// Egypt Pro, intro month 2 at a fixture rate: amount is the $2 EGP
// equivalent, regular price beside it is the fixed EGP 1,050.
const MONTHLY = { country: "EG", provider: "kashier", methods: ["Card", "Vodafone Cash"], amount: 100, currency: "EGP", usd: 2, fullAmount: 1050, fullUsd: 60, discountPercent: 97, introStep: 2, introUsd: 2, introEligible: true, firstMonthUsd: 2, ladderUsd: [1, 2, 6], approximate: false };
const YEARLY = { country: "EG", provider: "kashier", methods: ["Card", "Vodafone Cash"], amount: 10500, currency: "EGP", usd: 599, fullAmount: 10500, fullUsd: 599, discountPercent: 0, approximate: false };

function queryState(over: Record<string, unknown> = {}) {
  return { data: undefined, isFetching: false, isError: false, isSuccess: false, refetch: vi.fn(), ...over };
}
const quotes = (monthly: unknown, yearly: unknown = YEARLY) =>
  mockQuery.mockImplementation(({ queryKey }: { queryKey: unknown[] }) =>
    queryState({ data: queryKey[3] === "monthly" ? monthly : yearly, isSuccess: true }));

describe("useLocalPlanPrices (server quote only)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthState.mockReturnValue({ userId: "user-1" });
    mockPlay.mockReturnValue(false);
    mockSession.mockResolvedValue({ data: { session: null } });
    quotes(MONTHLY);
  });
  afterEach(cleanup);

  it("shows exactly the server amount/currency/country/methods", () => {
    const { result } = renderHook(() => useLocalPlanPrices("pro", true));
    expect(result.current).toMatchObject({
      monthly: 100, yearly: 10500, fullMonthly: 1050, currency: "EGP",
      country: "EG", methods: ["Card", "Vodafone Cash"], provider: "kashier",
      approximate: false, error: false, ready: true,
    });
  });

  it("returns yearly null when the yearly toggle is off", () => {
    const { result } = renderHook(() => useLocalPlanPrices("pro", false));
    expect(result.current.yearly).toBeNull();
    expect(result.current.ready).toBe(true);
  });

  it("while loading shows NO price (no $20.00 catalogue flicker) and is not ready", () => {
    mockQuery.mockImplementation(() => queryState({ isFetching: true }));
    const { result } = renderHook(() => useLocalPlanPrices("pro", true));
    expect(result.current).toMatchObject({
      monthly: null, yearly: null, fullMonthly: null, currency: null,
      country: null, methods: [], error: false, ready: false,
    });
  });

  it("on API failure shows an error state, never a USD fallback price, checkout stays disabled", () => {
    mockQuery.mockImplementation(() => queryState({ isError: true }));
    const { result } = renderHook(() => useLocalPlanPrices("pro", true));
    expect(result.current).toMatchObject({
      monthly: null, yearly: null, currency: null, country: null,
      methods: [], error: true, ready: false,
    });
  });

  it("timezone/language cannot change the result: only the two server quotes are queried, with no tz in the request", async () => {
    const fetchMock = vi.fn(async () => Response.json(MONTHLY));
    vi.stubGlobal("fetch", fetchMock);
    renderHook(() => useLocalPlanPrices("pro", true));
    const calls = mockQuery.mock.calls.map((c) => c[0] as { queryKey: unknown[]; queryFn: (a: { signal: AbortSignal }) => Promise<unknown> });
    expect(calls.map((c) => c.queryKey)).toEqual([
      ["plan-price", "user-1", "pro", "monthly"],
      ["plan-price", "user-1", "pro", "yearly"],
    ]);
    await calls[0].queryFn({ signal: new AbortController().signal });
    const body = JSON.parse(String((fetchMock.mock.calls[0] as unknown[])[1] && ((fetchMock.mock.calls[0] as unknown[])[1] as { body: string }).body));
    expect(body).toEqual({ action: "quote", tier: "pro", interval: "monthly", platform: "web" });
    expect(fetchMock.mock.calls.map((c) => (c as unknown[])[0])).not.toContain("/api/public/fx");
    vi.unstubAllGlobals();
  });

  it("a non-Egypt server quote is shown as-is (card only, no Vodafone Cash, no client FX conversion)", () => {
    const us = { country: "US", provider: "kashier", methods: ["Card"], amount: 3000, currency: "EGP", usd: 60, fullAmount: 3000, fullUsd: 60, discountPercent: 0, approximate: false };
    quotes(us, { ...us, amount: 29950 });
    const { result } = renderHook(() => useLocalPlanPrices("pro", true));
    expect(result.current).toMatchObject({ monthly: 3000, currency: "EGP", country: "US", methods: ["Card"], ready: true });
  });

  it("monthly/yearly country mismatch is an error, not a mixed price", () => {
    quotes(MONTHLY, { ...YEARLY, country: "US", currency: "USD" });
    const { result } = renderHook(() => useLocalPlanPrices("pro", true));
    expect(result.current.error).toBe(true);
    expect(result.current.ready).toBe(false);
    expect(result.current.monthly).toBeNull();
  });

  it("retry refetches both quotes", () => {
    const refetchMonthly = vi.fn();
    const refetchYearly = vi.fn();
    mockQuery.mockImplementation(({ queryKey }: { queryKey: unknown[] }) =>
      queryState({ data: queryKey[3] === "monthly" ? MONTHLY : YEARLY, isSuccess: true, refetch: queryKey[3] === "monthly" ? refetchMonthly : refetchYearly }));
    const { result } = renderHook(() => useLocalPlanPrices("pro", true));
    result.current.retry();
    expect(refetchMonthly).toHaveBeenCalled();
    expect(refetchYearly).toHaveBeenCalled();
  });
});
