import { describe, expect, it } from "vitest";
import {
  dailyTokenLimitForPlan, FIRST_MONTH_USD, firstMonthDiscountPercent, firstMonthPriceUsd,
  PLAN_DAILY_TOKEN_LIMITS, PLAN_PRICES, TRIAL_DAYS, TRIAL_TIER,
  playGiftProductId, playProductId, priceOf,
} from "./plans";

/**
 * Tests for the pricing page content the live browser tests verified by hand:
 * the three paid tiers are $20 / $60 / $120 per month (free tier is permanent
 * at 500,000 tokens/day; eligible users get a 7-day free Plus trial, no card),
 * with yearly prices, token caps,
 * Play product ids and promotion math. The server prices every order from
 * here, never from the browser.
 */

describe("PLAN_PRICES", () => {
  it("prices the three tiers at $20 / $60 / $120 per month", () => {
    expect(PLAN_PRICES.plus.monthly).toBe(20);
    expect(PLAN_PRICES.pro.monthly).toBe(60);
    expect(PLAN_PRICES.ultra.monthly).toBe(120);
  });
  it("has a yearly price for every tier", () => {
    expect(PLAN_PRICES.plus.yearly).toBe(199);
    expect(PLAN_PRICES.pro.yearly).toBe(599);
    expect(PLAN_PRICES.ultra.yearly).toBe(999);
  });
  it("makes yearly cheaper than 12 monthly payments", () => {
    for (const tier of ["plus", "pro", "ultra"] as const) {
      expect(PLAN_PRICES[tier].yearly!).toBeLessThan(PLAN_PRICES[tier].monthly! * 12);
    }
  });
  it("keeps the tiers ordered by price", () => {
    expect(PLAN_PRICES.plus.monthly!).toBeLessThan(PLAN_PRICES.pro.monthly!);
    expect(PLAN_PRICES.pro.monthly!).toBeLessThan(PLAN_PRICES.ultra.monthly!);
  });
  it("has no free tier price (free is $0 by design, not a plan row)", () => {
    expect((PLAN_PRICES as Record<string, unknown>).free).toBeUndefined();
  });
});

describe("priceOf", () => {
  it("returns the monthly price for each tier", () => {
    expect(priceOf("plus", "monthly")).toBe(20);
    expect(priceOf("pro", "monthly")).toBe(60);
    expect(priceOf("ultra", "monthly")).toBe(120);
  });
  it("returns the yearly price for each tier", () => {
    expect(priceOf("plus", "yearly")).toBe(199);
    expect(priceOf("pro", "yearly")).toBe(599);
    expect(priceOf("ultra", "yearly")).toBe(999);
  });
  it("returns null for an unknown tier", () => {
    expect(priceOf("mega", "monthly")).toBeNull();
    expect(priceOf("", "monthly")).toBeNull();
  });
  it("returns null for an unknown interval", () => {
    expect(priceOf("plus", "weekly")).toBeNull();
    expect(priceOf("plus", "")).toBeNull();
  });
  it("returns null for a free tier (not sold)", () => {
    expect(priceOf("free", "monthly")).toBeNull();
  });
});

describe("PLAN_DAILY_TOKEN_LIMITS", () => {
  it("gives the free tier 500,000 tokens/day", () => {
    expect(PLAN_DAILY_TOKEN_LIMITS.free).toBe(500_000);
  });
  it("raises the cap with each paid tier", () => {
    expect(PLAN_DAILY_TOKEN_LIMITS.plus).toBe(250_000);
    expect(PLAN_DAILY_TOKEN_LIMITS.pro).toBe(500_000);
    expect(PLAN_DAILY_TOKEN_LIMITS.ultra).toBe(1_000_000);
  });
  it("keeps paid caps ordered plus < pro < ultra (free 500k/day now exceeds Plus and equals Pro — owner-set, flagged)", () => {
    expect(PLAN_DAILY_TOKEN_LIMITS.free).toBe(PLAN_DAILY_TOKEN_LIMITS.pro);
    expect(PLAN_DAILY_TOKEN_LIMITS.free).toBeGreaterThan(PLAN_DAILY_TOKEN_LIMITS.plus);
    expect(PLAN_DAILY_TOKEN_LIMITS.plus).toBeLessThan(PLAN_DAILY_TOKEN_LIMITS.pro);
    expect(PLAN_DAILY_TOKEN_LIMITS.pro).toBeLessThan(PLAN_DAILY_TOKEN_LIMITS.ultra);
  });
});

describe("dailyTokenLimitForPlan", () => {
  it("returns the cap for a known plan", () => {
    expect(dailyTokenLimitForPlan("plus")).toBe(500_000);
    expect(dailyTokenLimitForPlan("pro")).toBe(500_000);
    expect(dailyTokenLimitForPlan("ultra")).toBe(1_000_000);
    expect(dailyTokenLimitForPlan("free")).toBe(500_000);
  });
  it("is case-insensitive", () => {
    expect(dailyTokenLimitForPlan("Plus")).toBe(500_000);
    expect(dailyTokenLimitForPlan("PRO")).toBe(500_000);
  });
  it("falls back to the free cap for unknown, empty or missing plans", () => {
    expect(dailyTokenLimitForPlan("mega")).toBe(500_000);
    expect(dailyTokenLimitForPlan("")).toBe(500_000);
    expect(dailyTokenLimitForPlan(null)).toBe(500_000);
    expect(dailyTokenLimitForPlan(undefined)).toBe(500_000);
  });
});

describe("playProductId / playGiftProductId", () => {
  it("builds the subscription product id as ceyo_<tier>_<interval>", () => {
    expect(playProductId("plus", "monthly")).toBe("ceyo_plus_monthly");
    expect(playProductId("pro", "yearly")).toBe("ceyo_pro_yearly");
    expect(playProductId("ultra", "monthly")).toBe("ceyo_ultra_monthly");
  });
  it("builds the gift product id with a gift prefix", () => {
    expect(playGiftProductId("plus", "monthly")).toBe("ceyo_gift_plus_monthly");
    expect(playGiftProductId("ultra", "yearly")).toBe("ceyo_gift_ultra_yearly");
  });
  it("keeps gift and subscription ids distinct", () => {
    expect(playGiftProductId("pro", "monthly")).not.toBe(playProductId("pro", "monthly"));
  });
});

describe("firstMonthPriceUsd", () => {
  it("charges $1 for the first paid month on every tier", () => {
    expect(firstMonthPriceUsd(20, true)).toBe(1);
    expect(firstMonthPriceUsd(60, true)).toBe(1);
    expect(firstMonthPriceUsd(120, true)).toBe(1);
  });
  it("returns the full price when not eligible (month two onwards)", () => {
    expect(firstMonthPriceUsd(20, false)).toBe(20);
    expect(firstMonthPriceUsd(120, false)).toBe(120);
  });
  it("records 95/98/99 percent saved for display only", () => {
    expect([20, 60, 120].map(firstMonthDiscountPercent)).toEqual([95, 98, 99]);
    expect(firstMonthDiscountPercent(1)).toBe(0);
  });
  it("rejects a negative or non-finite price", () => {
    expect(() => firstMonthPriceUsd(-20, true)).toThrow("Invalid subscription promotion");
    expect(() => firstMonthPriceUsd(NaN, true)).toThrow("Invalid subscription promotion");
    expect(() => firstMonthPriceUsd(Infinity, true)).toThrow("Invalid subscription promotion");
  });
});

describe("7-day free Plus trial constants", () => {
  it("is 7 days on Plus; converting pays the $1 first month, then $20", () => {
    expect(TRIAL_DAYS).toBe(7);
    expect(TRIAL_TIER).toBe("plus");
    expect(FIRST_MONTH_USD).toBe(1);
    expect(firstMonthPriceUsd(priceOf(TRIAL_TIER, "monthly")!, true)).toBe(1);
    expect(firstMonthPriceUsd(priceOf(TRIAL_TIER, "monthly")!, false)).toBe(20);
    expect(PLAN_DAILY_TOKEN_LIMITS[TRIAL_TIER]).toBe(250_000);
  });
});
