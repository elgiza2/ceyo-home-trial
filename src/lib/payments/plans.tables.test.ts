import { describe, expect, it } from "vitest";
import {
  dailyTokenLimitForPlan,
  PLAN_DAILY_TOKEN_LIMITS,
  PLAN_PRICES,
  playGiftProductId,
  playProductId,
  priceOf,
  promotionalPrice,
} from "./plans";

describe("PLAN_PRICES", () => {
  it.each([
    ["plus", "monthly", 20],
    ["plus", "yearly", 199],
    ["pro", "monthly", 60],
    ["pro", "yearly", 599],
    ["ultra", "monthly", 120],
    ["ultra", "yearly", 999],
  ])("priceOf(%s, %s) = $%s", (tier, interval, expected) => {
    expect(priceOf(tier as string, interval as string)).toBe(expected);
    expect(PLAN_PRICES[tier as keyof typeof PLAN_PRICES][interval as "monthly" | "yearly"]).toBe(expected);
  });

  it.each([
    ["free", "monthly"],
    ["plus", "weekly"],
    ["pro", "daily"],
    ["unknown", "monthly"],
    ["", "monthly"],
    ["plus", ""],
    ["PLUS", "monthly"],
    ["Plus", "Monthly"],
  ])("priceOf(%s, %s) = null (not sold)", (tier, interval) => {
    expect(priceOf(tier as string, interval as string)).toBeNull();
  });

  it("yearly is cheaper per month than monthly for every tier", () => {
    (["plus", "pro", "ultra"] as const).forEach((tier) => {
      const monthly = PLAN_PRICES[tier].monthly!;
      const yearly = PLAN_PRICES[tier].yearly!;
      expect(yearly).toBeLessThan(monthly * 12);
      expect(yearly / 12).toBeLessThan(monthly);
    });
  });

  it("has exactly the three paid tiers", () => {
    expect(Object.keys(PLAN_PRICES).sort()).toEqual(["plus", "pro", "ultra"]);
  });
});

describe("PLAN_DAILY_TOKEN_LIMITS", () => {
  it.each([
    ["free", 500_000],
    ["plus", 250_000], // raw tier number; effective cap is floored at free below
    ["pro", 500_000],
    ["ultra", 1_000_000],
  ])("%s allows %s tokens/day", (plan, expected) => {
    expect(PLAN_DAILY_TOKEN_LIMITS[plan as keyof typeof PLAN_DAILY_TOKEN_LIMITS]).toBe(expected);
  });
});

describe("dailyTokenLimitForPlan", () => {
  it.each([
    ["free", 500_000],
    ["Free", 500_000],
    ["FREE", 500_000],
    ["plus", 500_000],
    ["Plus", 500_000],
    ["PLUS", 500_000],
    ["pro", 500_000],
    ["Pro", 500_000],
    ["ultra", 1_000_000],
    ["Ultra", 1_000_000],
    [null, 500_000],
    [undefined, 500_000],
    ["", 500_000],
    ["unknown", 500_000],
    ["trial", 500_000],
    ["plus ", 500_000], // trimmed: a subscribed row must not fall to the free cap
    [" plus", 500_000],
    ["pro-plus", 500_000], // legacy spelling resolves to its paid tier, never free
  ])("dailyTokenLimitForPlan(%s) = %s", (plan, expected) => {
    expect(dailyTokenLimitForPlan(plan as string | null | undefined)).toBe(expected);
  });
});

describe("playProductId / playGiftProductId", () => {
  it.each([
    ["plus", "monthly", "ceyo_plus_monthly"],
    ["plus", "yearly", "ceyo_plus_yearly"],
    ["pro", "monthly", "ceyo_pro_monthly"],
    ["pro", "yearly", "ceyo_pro_yearly"],
    ["ultra", "monthly", "ceyo_ultra_monthly"],
    ["ultra", "yearly", "ceyo_ultra_yearly"],
  ])("playProductId(%s, %s) = %s", (tier, interval, expected) => {
    expect(playProductId(tier as "plus" | "pro" | "ultra", interval as "monthly" | "yearly")).toBe(expected);
  });
  it.each([
    ["plus", "monthly", "ceyo_gift_plus_monthly"],
    ["plus", "yearly", "ceyo_gift_plus_yearly"],
    ["pro", "monthly", "ceyo_gift_pro_monthly"],
    ["pro", "yearly", "ceyo_gift_pro_yearly"],
    ["ultra", "monthly", "ceyo_gift_ultra_monthly"],
    ["ultra", "yearly", "ceyo_gift_ultra_yearly"],
  ])("playGiftProductId(%s, %s) = %s", (tier, interval, expected) => {
    expect(playGiftProductId(tier as "plus" | "pro" | "ultra", interval as "monthly" | "yearly")).toBe(expected);
  });
  it("gift ids differ from subscription ids for the same plan", () => {
    expect(playGiftProductId("pro", "monthly")).not.toBe(playProductId("pro", "monthly"));
  });
});

describe("promotionalPrice", () => {
  it.each([
    [20, 0, 20],
    [20, 50, 10],
    [20, 60, 8],
    [60, 50, 30],
    [60, 60, 24],
    [120, 50, 60],
    [120, 60, 48],
    [199, 50, 99.5],
    [199, 60, 79.6],
    [599, 50, 299.5],
    [999, 60, 399.6],
    [0, 50, 0],
    [0, 0, 0],
    [29, 50, 14.5],
    [49, 60, 19.6],
    [100, 60, 40],
  ])("promotionalPrice(%s, %s%%) = %s", (full, pct, expected) => {
    expect(promotionalPrice(full as number, pct as number)).toBe(expected);
  });

  it.each([
    [-1, 50],
    [NaN, 50],
    [Infinity, 50],
    [20, 10],
    [20, 25],
    [20, 100],
    [20, -50],
    [20, NaN],
  ])("promotionalPrice(%s, %s) throws", (full, pct) => {
    expect(() => promotionalPrice(full as number, pct as number)).toThrow("Invalid subscription promotion");
  });
});
