import { INTRO_LADDER_USD, introLadderForTier, priceOf, playProductId, playGiftProductId, type Tier, type BillingInterval } from "./plans";

/** Intro ladder on Google Play (owner, Dec 23, 2026): new monthly
 * subscribers pay Plus $1/$2/$6, Pro $5/$10/$18, Ultra $10/$20/$36 for their first three months,
 * then the regular monthly price from month four. Play prices are
 * regional: each phase is a relative discount off the region's base
 * price sized so the USD reference price lands on that step's price;
 * Google Play's own sheet shows the exact local prices before purchase.
 * This is a NEW offer id — existing subscribers keep the terms they
 * accepted, and the old first-month-1usd / first-month-half /
 * first-two-months offers must be deactivated in Play Console by the
 * operator so the app can never sell them again. Creating/activating
 * this offer (and deactivating the old ones) is an operator step
 * (scripts/configure-play-products.ts); this file alone changes nothing
 * in Play Console. */
export const PLAY_INTRO_LADDER_OFFER = {
  offerId: "intro-ladder-1-2-6usd", basePlanId: "monthly",
  phases: INTRO_LADDER_USD.map((introductoryUsd) => ({
    duration: "P1M", recurrenceCount: 1, introductoryUsd,
  })),
} as const;

/** Relative discount that takes a monthly USD reference price to one
 * ladder step's USD price ($1, $2 or $6). */
export function playIntroRelativeDiscount(recurringUsd: number, stepUsd: number): number {
  if (!Number.isFinite(recurringUsd) || !Number.isFinite(stepUsd) || stepUsd <= 0 || recurringUsd <= stepUsd) throw new Error("No monthly introductory offer for this product");
  return 1 - stepUsd / recurringUsd;
}

export const PLAY_CATALOG = ([
  ["plus", "monthly", "Ceyo Plus"], ["plus", "yearly", "Ceyo Plus Annual"],
  ["pro", "monthly", "Ceyo Pro"], ["pro", "yearly", "Ceyo Pro Annual"],
  ["ultra", "monthly", "Ceyo Ultra"], ["ultra", "yearly", "Ceyo Ultra Annual"],
] as const).map(([tier, interval, title]) => ({
  tier: tier as Tier, interval: interval as BillingInterval, title,
  productId: playProductId(tier, interval), basePlanId: interval,
  billingPeriodDuration: interval === "monthly" ? "P1M" : "P1Y",
  recurringUsd: priceOf(tier, interval) ?? 0,
  ladderUsd: interval === "monthly" ? [...introLadderForTier(tier)] : null,
  introductoryUsd: interval === "monthly" ? introLadderForTier(tier)[0] : null,
}));

export function playOfferPayload(productId: string, regions: string[]) {
  const product = PLAY_CATALOG.find(p => p.productId === productId && p.interval === "monthly");
  if (!product) throw new Error("No monthly introductory offer for this product");
  if (!regions.length) throw new Error("Offer regions required");
  return {
    packageName: "si.ceyo.app", productId, basePlanId: PLAY_INTRO_LADDER_OFFER.basePlanId,
    offerId: PLAY_INTRO_LADDER_OFFER.offerId,
    targeting: { acquisitionRule: { scope: { anySubscriptionInApp: {} } } },
    regionalConfigs: regions.map(regionCode => ({ regionCode, newSubscriberAvailability: true })),
    // Three one-month phases at this tier's ladder USD reference prices,
    // then Play falls back to the base plan's regular price on its own.
    phases: (product.ladderUsd ?? []).map((introductoryUsd) => ({
      duration: "P1M", recurrenceCount: 1,
      regionalConfigs: regions.map(regionCode => ({
        regionCode,
        relativeDiscount: playIntroRelativeDiscount(product.recurringUsd, introductoryUsd),
      })),
    })),
  };
}
/** One-time gift card products for Play Console: one per plan and length, at the plan's own price. */
export const PLAY_GIFT_CATALOG = PLAY_CATALOG.map((p) => ({
  tier: p.tier, interval: p.interval, title: `${p.title} gift card`,
  productId: playGiftProductId(p.tier, p.interval), usd: p.recurringUsd,
}));
