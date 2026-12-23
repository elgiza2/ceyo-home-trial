import { describe, expect, it } from "vitest";
import { PLAY_CATALOG, playFirstMonthRelativeDiscount, playOfferPayload } from "./playCatalog";
describe("Play first-month subscription promotion", () => {
  it("charges $1 for the first month on every monthly tier, then regular pricing", () => {
    expect(PLAY_CATALOG.filter(p => p.interval === "monthly").map(p => [p.introductoryUsd, p.recurringUsd])).toEqual([[1, 20], [1, 60], [1, 120]]);
  });
  it("discounts to $1 for exactly one one-month phase", () => {
    const offer = playOfferPayload("ceyo_plus_monthly", ["US", "EG"]);
    expect(offer.offerId).toBe("first-month-1usd");
    expect(offer.phases).toEqual([{ duration: "P1M", recurrenceCount: 1, regionalConfigs: [{ regionCode: "US", relativeDiscount: 0.95 }, { regionCode: "EG", relativeDiscount: 0.95 }] }]);
    expect(playFirstMonthRelativeDiscount(60)).toBeCloseTo(1 - 1 / 60);
    expect(playFirstMonthRelativeDiscount(120)).toBeCloseTo(1 - 1 / 120);
  });
  it("leaves the annual subscription undiscounted", () => {
    expect(PLAY_CATALOG.find(p => p.productId === "ceyo_plus_yearly")?.recurringUsd).toBe(199);
    expect(PLAY_CATALOG.find(p => p.productId === "ceyo_plus_yearly")?.introductoryUsd).toBeNull();
    expect(() => playOfferPayload("ceyo_plus_yearly", ["US"])).toThrow();
  });
  it("requires a new subscriber to prevent repeated $1 months", () => {
    expect(playOfferPayload("ceyo_pro_monthly", ["US"]).targeting).toEqual({ acquisitionRule: { scope: { anySubscriptionInApp: {} } } });
  });
});
