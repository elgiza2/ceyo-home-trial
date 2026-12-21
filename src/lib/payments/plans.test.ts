import { describe, expect, it } from "vitest";
import { egyptPriceOf, priceOf, promotionalPrice } from "./plans";

describe("plan prices", () => {
  it("Plus costs $20 monthly", () => expect(priceOf("plus", "monthly")).toBe(20));
  it("Plus costs $199 yearly", () => expect(priceOf("plus", "yearly")).toBe(199));
  it("Pro costs $60 monthly", () => expect(priceOf("pro", "monthly")).toBe(60));
  it("Ultra costs $120 monthly", () => expect(priceOf("ultra", "monthly")).toBe(120));
  it("Pro costs $599 yearly", () => expect(priceOf("pro", "yearly")).toBe(599));
  it("Ultra costs $999 yearly", () => expect(priceOf("ultra", "yearly")).toBe(999));
  it("unknown tiers are rejected", () => expect(priceOf("free", "monthly")).toBeNull());
  it("50% first-month discount charges $10, $30 and $60", () => expect([20,60,120].map(p => promotionalPrice(p,50))).toEqual([10,30,60]));
  it("the removed 60% second-month discount is invalid", () => expect(() => promotionalPrice(20,60)).toThrow("Invalid subscription promotion"));
  it("later months retain the full price", () => expect(promotionalPrice(60,0)).toBe(60));
});

describe("Egypt EGP prices (ceyo-egypt-pricing-350)", () => {
  it("Plus is 350 EGP monthly and 3500 yearly", () => {
    expect(egyptPriceOf("plus", "monthly")).toBe(350);
    expect(egyptPriceOf("plus", "yearly")).toBe(3500);
  });
  it("Pro is 1050 EGP monthly and 10500 yearly", () => {
    expect(egyptPriceOf("pro", "monthly")).toBe(1050);
    expect(egyptPriceOf("pro", "yearly")).toBe(10500);
  });
  it("Ultra is 2100 EGP monthly and 21000 yearly", () => {
    expect(egyptPriceOf("ultra", "monthly")).toBe(2100);
    expect(egyptPriceOf("ultra", "yearly")).toBe(21000);
  });
  it("yearly equals 10 monthly payments", () => {
    for (const tier of ["plus", "pro", "ultra"]) {
      expect(egyptPriceOf(tier, "yearly")).toBe((egyptPriceOf(tier, "monthly") ?? 0) * 10);
    }
  });
});
