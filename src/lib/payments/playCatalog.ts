import { FIRST_MONTH_USD, priceOf, playProductId, playGiftProductId, type Tier, type BillingInterval } from "./plans";

/** $1 first month on Google Play (monthly plans, new subscribers only),
 * then the regular monthly price. Play prices are regional: the offer is a
 * relative discount off each region's base price sized so the USD reference
 * price lands on $1 (Plus 95%, Pro 98.33…%, Ultra 99.16…%); Google Play's
 * own sheet shows the exact local first-month and regular prices before
 * purchase. This is a NEW offer id — existing subscribers keep the terms
 * they accepted, and the old first-month-half / first-two-months offers
 * must be deactivated in Play Console by the operator so the app can never
 * sell them again. Creating/activating this offer is an operator step
 * (scripts/configure-play-products.ts); this file alone changes nothing in
 * Play Console. */
export const PLAY_FIRST_MONTH_OFFER = {
  offerId: "first-month-1usd", basePlanId: "monthly", duration: "P1M",
  recurrenceCount: 1, introductoryUsd: FIRST_MONTH_USD,
} as const;

/** Relative discount that takes a monthly USD reference price to $1. */
export function playFirstMonthRelativeDiscount(recurringUsd: number): number {
  if (!Number.isFinite(recurringUsd) || recurringUsd <= FIRST_MONTH_USD) throw new Error("No monthly introductory offer for this product");
  return 1 - FIRST_MONTH_USD / recurringUsd;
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
  introductoryUsd: interval === "monthly" ? FIRST_MONTH_USD : null,
}));

export function playOfferPayload(productId: string, regions: string[]) {
  const product = PLAY_CATALOG.find(p => p.productId === productId && p.interval === "monthly");
  if (!product) throw new Error("No monthly introductory offer for this product");
  if (!regions.length) throw new Error("Offer regions required");
  const relativeDiscount = playFirstMonthRelativeDiscount(product.recurringUsd);
  return {
    packageName: "si.ceyo.app", productId, basePlanId: PLAY_FIRST_MONTH_OFFER.basePlanId,
    offerId: PLAY_FIRST_MONTH_OFFER.offerId,
    targeting: { acquisitionRule: { scope: { anySubscriptionInApp: {} } } },
    regionalConfigs: regions.map(regionCode => ({ regionCode, newSubscriberAvailability: true })),
    phases: [{ duration: "P1M", recurrenceCount: 1,
      regionalConfigs: regions.map(regionCode => ({ regionCode, relativeDiscount })),
    }],
  };
}
/** One-time gift card products for Play Console: one per plan and length, at the plan's own price. */
export const PLAY_GIFT_CATALOG = PLAY_CATALOG.map((p) => ({
  tier: p.tier, interval: p.interval, title: `${p.title} gift card`,
  productId: playGiftProductId(p.tier, p.interval), usd: p.recurringUsd,
}));
