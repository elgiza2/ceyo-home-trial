import { describe, expect, it } from "vitest";
import { FIRST_MONTH_USD, firstMonthDiscountPercent, firstMonthPriceUsd, priceOf } from "./plans";

describe("plan prices", () => {
  it("Plus costs $20 monthly", () => expect(priceOf("plus", "monthly")).toBe(20));
  it("Plus costs $199 yearly", () => expect(priceOf("plus", "yearly")).toBe(199));
  it("Pro costs $60 monthly", () => expect(priceOf("pro", "monthly")).toBe(60));
  it("Ultra costs $120 monthly", () => expect(priceOf("ultra", "monthly")).toBe(120));
  it("Pro costs $599 yearly", () => expect(priceOf("pro", "yearly")).toBe(599));
  it("Ultra costs $999 yearly", () => expect(priceOf("ultra", "yearly")).toBe(999));
  it("unknown tiers are rejected", () => expect(priceOf("free", "monthly")).toBeNull());
  it("first paid month is $1 on every monthly tier", () => expect([20,60,120].map(p => firstMonthPriceUsd(p,true))).toEqual([1,1,1]));
  it("FIRST_MONTH_USD is exactly 1", () => expect(FIRST_MONTH_USD).toBe(1));
  it("later months retain the full price", () => expect([20,60,120].map(p => firstMonthPriceUsd(p,false))).toEqual([20,60,120]));
  it("discount percent records 95/98/99 for display only", () => expect([20,60,120].map(firstMonthDiscountPercent)).toEqual([95,98,99]));
  it("invalid prices are rejected", () => expect(() => firstMonthPriceUsd(NaN,true)).toThrow("Invalid subscription promotion"));
});
