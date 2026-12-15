import { describe, expect, it } from "vitest";
import { priceOf, promotionalPrice } from "./plans";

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
