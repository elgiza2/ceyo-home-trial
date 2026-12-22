import { describe, expect, it } from "vitest";
import { PLANS, TRIAL, getPlan } from "./pricingData";

describe("pricingData shim", () => {
  it("exposes only the current Plus/Pro/Ultra catalogue", () => {
    expect(PLANS.map((p) => [p.tier, p.monthlyPrice])).toEqual([
      ["plus", 20],
      ["pro", 60],
      ["ultra", 120],
    ]);
    expect(getPlan("plus")?.egyptMonthlyPrice).toBe(350);
  });
  it("trial is 7 days Plus with no card", () => {
    expect(TRIAL).toEqual({ days: 7, tier: "plus", cardRequired: false });
  });
});
