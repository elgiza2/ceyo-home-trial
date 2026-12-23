/** Browser-safe plan prices (USD). The server prices every order from here, never from the browser. */
export type Tier = "plus" | "pro" | "ultra";
export type BillingInterval = "monthly" | "yearly";

export const PLAN_PRICES: Record<Tier, Partial<Record<BillingInterval, number>>> = {
  plus: { monthly: 20, yearly: 199 },
  pro: { monthly: 60, yearly: 599 },
  ultra: { monthly: 120, yearly: 999 },
};

/** Egypt local pricing (EGP, charged through Kashier): plans start at
 * EGP 350/month for Plus; Pro/Ultra keep the same 3x/6x steps as USD and
 * yearly is 10 monthly payments. Fixed pounds, never FX-converted. */
export const EGYPT_PLAN_PRICES_EGP: Record<Tier, Partial<Record<BillingInterval, number>>> = {
  plus: { monthly: 350, yearly: 3500 },
  pro: { monthly: 1050, yearly: 10500 },
  ultra: { monthly: 2100, yearly: 21000 },
};

/** Fixed EGP price for an Egyptian buyer, or null when not sold. */
export function egyptPriceOf(tier: string, interval: string): number | null {
  const row = EGYPT_PLAN_PRICES_EGP[tier as Tier];
  const value = row?.[interval as BillingInterval];
  return typeof value === "number" ? value : null;
}

/** 7-day free Plus trial, web-only in v1, with no card linking at any point during
 * the trial. Full Plus limits apply; converting uses the first-month offer
 * below, never a second discount. */
export const TRIAL_DAYS = 7;
export const TRIAL_TIER: Tier = "plus";

/** First paid month offer (owner, Dec 23 2026): the first monthly paid
 * subscription month costs $1 on every tier, then the regular monthly price
 * ($20/$60/$120; Egypt EGP 350/1,050/2,100) from month two. One per account:
 * eligibility is decided atomically in the database (no prior paid
 * subscription order; gifts and the legacy trial card check do not consume
 * it). Yearly plans, gift cards and renewals are never discounted. Web
 * checkout charges the EGP equivalent of $1 through Kashier, shown before
 * payment; the regular price is always shown next to it. */
export const FIRST_MONTH_USD = 1;

/** USD price of a monthly plan's first paid month for an eligible account. */
export function firstMonthPriceUsd(fullUsd: number, eligible: boolean): number {
  if (!Number.isFinite(fullUsd) || fullUsd <= 0) throw new Error("Invalid subscription promotion");
  return eligible ? Math.min(FIRST_MONTH_USD, fullUsd) : fullUsd;
}

/** Approximate percent saved by the $1 first month (95/98/99), for the
 * discount_percent column and display only — the charged amount is always
 * the fixed $1 equivalent, never derived from this percent. */
export function firstMonthDiscountPercent(fullUsd: number): number {
  if (!Number.isFinite(fullUsd) || fullUsd <= FIRST_MONTH_USD) return 0;
  return Math.round((1 - FIRST_MONTH_USD / fullUsd) * 100);
}

/** Daily token allowance per plan, renewing every UTC day. The free tier is
 * permanent (500,000 tokens/day, one bot, no card); eligible new users may also
 * start the 7-day Plus trial above. The database RPCs enforce the caps and must
 * be updated by the operator (Lovable) with the confirmed limits; this map is the
 * app-side source of truth for gating fallbacks and display. */
export const PLAN_DAILY_TOKEN_LIMITS: Record<"free" | Tier, number> = {
  free: 500_000,
  plus: 250_000,
  pro: 500_000,
  ultra: 1_000_000,
};

/**
 * Normalize every plan spelling billing has ever written to a current tier.
 * Rows in the wild include "Plus", "ceyo_plus_monthly", "pro_plus" and legacy
 * Megsy names (starter/premium/business/...). The old exact-match lookup sent
 * all of those to the FREE cap, so a subscribed account hit the free
 * limit. Unknown/empty/free/trial names stay free; a recognized paid name
 * never resolves below Plus.
 */
export function normalizePlanTier(plan: string | null | undefined): "free" | Tier {
  // "pro+" / "plus+" / "ceyo.plus.monthly" are spellings billing has used;
  // a trailing "+" must not drop a paid row to the free cap.
  const key = String(plan ?? "").trim().toLowerCase().replace(/\+/g, "_plus").replace(/[\s\-./]+/g, "_").replace(/_+/g, "_").replace(/^_|_$/g, "");
  if (!key || key === "free" || key === "trial" || key === "none") return "free";
  if (/(^|_)(ultra|ultimate|enterprise|business|team|elite|max|premium)(_|$)/.test(key)) return "ultra";
  if (/(^|_)(pro|professional)(_|$)/.test(key)) return "pro";
  if (/(^|_)(plus|starter|basic|standard|paid|member|subscriber|subscription)(_|$)/.test(key)) return "plus";
  return "free";
}
export const isPaidPlanName = (plan: string | null | undefined): boolean => normalizePlanTier(plan) !== "free";
/** Daily token cap for a plan name; unknown/empty plans get the free-tier cap.
 * A paid plan must NEVER cap below free: since the free cap was raised to
 * 500k (above Plus's 250k), a Plus/Premium subscriber was stopped at the
 * lower paid number and read it as "still on the free limit". The paid
 * allowance is therefore floored at the free allowance until the owner
 * re-prices the tiers. */
export function dailyTokenLimitForPlan(plan: string | null | undefined): number {
  return Math.max(PLAN_DAILY_TOKEN_LIMITS.free, PLAN_DAILY_TOKEN_LIMITS[normalizePlanTier(plan)]);
}

/** Monthly browser-minute caps per plan (minutes of provider browser time,
 * rolling 30 days; checked before a new browser session opens). Lives here,
 * browser-safe, so public pricing copy and the server metering in
 * browserRules read the same numbers. Only Ultra raises the daily usage
 * allowance above; Plus/Pro differ from free by bots and browser time. */
export const BROWSER_MINUTE_LIMITS: Record<"free" | Tier, number> = {
  free: 30,
  plus: 120,
  pro: 300,
  ultra: 600,
};

/** Price for a tier/interval, or null when that combination is not sold. */
export function priceOf(tier: string, interval: string): number | null {
  const row = PLAN_PRICES[tier as Tier];
  const value = row?.[interval as BillingInterval];
  return typeof value === "number" ? value : null;
}

/** Google Play product id for a tier/interval (configure the same ids in Play Console). */
export const playProductId = (tier: Tier, interval: BillingInterval) => `ceyo_${tier}_${interval}`;

/** Google Play one-time product id for a gift card (create the same ids in Play Console at the plan price). */
export const playGiftProductId = (tier: Tier, interval: BillingInterval) => `ceyo_gift_${tier}_${interval}`;

