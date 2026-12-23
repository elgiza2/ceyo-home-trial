import { describe, expect, it } from "vitest";
import { PLAY_CATALOG, PLAY_INTRO_LADDER_OFFER, playIntroRelativeDiscount, playOfferPayload } from "./playCatalog";
describe("Play intro-ladder subscription promotion", () => {
  it("charges $1, then $2, then $6 on every monthly tier, then regular pricing", () => {
    expect(PLAY_CATALOG.filter(p => p.interval === "monthly").map(p => [p.ladderUsd, p.recurringUsd])).toEqual([[[1, 2, 6], 20], [[1, 2, 6], 60], [[1, 2, 6], 120]]);
    expect(PLAY_INTRO_LADDER_OFFER.offerId).toBe("intro-ladder-1-2-6usd");
    expect(PLAY_INTRO_LADDER_OFFER.phases.map(p => p.introductoryUsd)).toEqual([1, 2, 6]);
  });
  it("discounts through three one-month phases to $1/$2/$6", () => {
    const offer = playOfferPayload("ceyo_plus_monthly", ["US", "EG"]);
    expect(offer.offerId).toBe("intro-ladder-1-2-6usd");
    expect(offer.phases).toEqual([
      { duration: "P1M", recurrenceCount: 1, regionalConfigs: [{ regionCode: "US", relativeDiscount: 0.95 }, { regionCode: "EG", relativeDiscount: 0.95 }] },
      { duration: "P1M", recurrenceCount: 1, regionalConfigs: [{ regionCode: "US", relativeDiscount: 0.9 }, { regionCode: "EG", relativeDiscount: 0.9 }] },
      { duration: "P1M", recurrenceCount: 1, regionalConfigs: [{ regionCode: "US", relativeDiscount: 0.7 }, { regionCode: "EG", relativeDiscount: 0.7 }] },
    ]);
    // Each phase lands on its step price at the USD reference price.
    for (const [recurring, discounts] of [[20, [0.95, 0.9, 0.7]], [60, null], [120, null]] as const) {
      const phases = playOfferPayload(`ceyo_${recurring === 20 ? "plus" : recurring === 60 ? "pro" : "ultra"}_monthly`, ["US"]).phases;
      expect(phases.map(ph => recurring * (1 - ph.regionalConfigs[0].relativeDiscount))).toEqual([1, 2, 6].map(v => expect.closeTo(v)));
      if (discounts) expect(phases.map(ph => ph.regionalConfigs[0].relativeDiscount)).toEqual(discounts);
    }
    expect(playIntroRelativeDiscount(60, 2)).toBeCloseTo(1 - 2 / 60);
    expect(() => playIntroRelativeDiscount(6, 6)).toThrow();
  });
  it("leaves the annual subscription undiscounted", () => {
    expect(PLAY_CATALOG.find(p => p.productId === "ceyo_plus_yearly")?.recurringUsd).toBe(199);
    expect(PLAY_CATALOG.find(p => p.productId === "ceyo_plus_yearly")?.ladderUsd).toBeNull();
    expect(PLAY_CATALOG.find(p => p.productId === "ceyo_plus_yearly")?.introductoryUsd).toBeNull();
    expect(() => playOfferPayload("ceyo_plus_yearly", ["US"])).toThrow();
  });
  it("requires a new subscriber to prevent repeated ladder months", () => {
    expect(playOfferPayload("ceyo_pro_monthly", ["US"]).targeting).toEqual({ acquisitionRule: { scope: { anySubscriptionInApp: {} } } });
  });
});
