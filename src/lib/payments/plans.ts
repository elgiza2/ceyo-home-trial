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

/** Intro ladder (owner, Dec 23, 2026 — replaces both the 7-day trial and
 * the $1-first-month-only offer): a monthly subscription's first three
 * paid months cost Plus $1/$2/$6, Pro $5/$10/$18, Ultra $10/$20/$36; the regular
 * monthly price ($20/$60/$120; Egypt EGP 350/1,050/2,100) applies from
 * month four. The step is decided atomically in the database from the
 * count of prior paid monthly subscription orders (gifts and the legacy
 * trial card check do not consume a step; any prior paid yearly order
 * ends the ladder). Yearly plans and gift cards are never discounted.
 * Web checkout charges the EGP equivalent of the step price through
 * Kashier, shown before payment; the regular price is always shown
 * next to it. This array is the single source for the step prices. */
export const INTRO_LADDER_USD_BY_TIER: Record<Tier, readonly [number, number, number]> = {
  plus: [1, 2, 6],
  pro: [5, 10, 18],
  ultra: [10, 20, 36],
};
/** Fixed EGP intro ladder (owner Dec 29, 2026): Kashier intro months are
 * charged these exact pounds — never a live-FX equivalent that changes
 * between visits (Plus was EGP 54 one day and a different amount the
 * next). Frozen at EGP 54 per intro USD, the amount already shown live. */
export const INTRO_LADDER_EGP_BY_TIER: Record<Tier, readonly [number, number, number]> = {
  plus: [54, 108, 324],
  pro: [270, 540, 972],
  ultra: [540, 1080, 1944],
};
/** The three fixed EGP intro-step prices for a tier (Plus when unknown). */
export function introLadderEgpForTier(tier: string | null | undefined): readonly [number, number, number] {
  return INTRO_LADDER_EGP_BY_TIER[tier as Tier] ?? INTRO_LADDER_EGP_BY_TIER.plus;
}
/** Fixed EGP price of ladder step 1/2/3 for a tier, or null for no step. */
export function introStepEgp(step: number | null | undefined, tier?: string | null): number | null {
  return step === 1 || step === 2 || step === 3 ? introLadderEgpForTier(tier)[step - 1] : null;
}
/** Plus ladder, kept for Plus-specific copy; never use for Pro/Ultra. */
export const INTRO_LADDER_USD = INTRO_LADDER_USD_BY_TIER.plus; export const INTRO_LADDER_EGP = INTRO_LADDER_EGP_BY_TIER.plus;
export type IntroStep = 1 | 2 | 3;

/** The three intro-step USD prices for a tier (Plus when unknown). */
export function introLadderForTier(tier: string | null | undefined): readonly [number, number, number] {
  return INTRO_LADDER_USD_BY_TIER[tier as Tier] ?? INTRO_LADDER_USD_BY_TIER.plus;
}

/** USD price of ladder step 1/2/3 for a tier, or null for no step. */
export function introStepUsd(step: number | null | undefined, tier?: string | null): number | null {
  return step === 1 || step === 2 || step === 3 ? introLadderForTier(tier)[step - 1] : null;
}

/** Tier whose regular monthly USD price is fullUsd, if any. */
function tierForMonthlyUsd(fullUsd: number): Tier | undefined {
  return (Object.keys(PLAN_PRICES) as Tier[]).find((t) => PLAN_PRICES[t].monthly === fullUsd);
}

/** USD price charged for a monthly plan at the given ladder step
 * (the full price when the ladder is exhausted / not applicable). */
export function introLadderPriceUsd(fullUsd: number, step: number | null | undefined, tier?: string | null): number {
  if (!Number.isFinite(fullUsd) || fullUsd <= 0) throw new Error("Invalid subscription promotion");
  const stepUsd = introStepUsd(step, tier ?? tierForMonthlyUsd(fullUsd));
  return stepUsd === null ? fullUsd : Math.min(stepUsd, fullUsd);
}

/** Approximate percent saved at a ladder step, for the discount_percent
 * column and display only — the charged amount is always the fixed step
 * equivalent, never derived from this percent. Clamped to 0..99. */
/** Percent saved between two amounts IN THE SAME CURRENCY — the only
 * percent a badge may show next to that pair. The USD ladder percent
 * (-95% for $1 vs $20) is wrong next to Egypt's fixed EGP 350 headline
 * when the charged step equivalent is ~EGP 54 (that pair is -85%).
 * Returns 0 (no badge) for invalid amounts or no real saving. */
export function discountPercentForPrices(fullAmount: number | null | undefined, amount: number | null | undefined): number {
  if (typeof fullAmount !== "number" || typeof amount !== "number" || !Number.isFinite(fullAmount) || !Number.isFinite(amount) || fullAmount <= 0 || amount < 0 || amount >= fullAmount) return 0;
  return Math.min(99, Math.max(0, Math.round((1 - amount / fullAmount) * 100)));
}

export function introStepDiscountPercent(fullUsd: number, step: number | null | undefined, tier?: string | null): number {
  const stepUsd = introStepUsd(step, tier ?? tierForMonthlyUsd(fullUsd));
  if (stepUsd === null || !Number.isFinite(fullUsd) || fullUsd <= stepUsd) return 0;
  return Math.min(99, Math.max(0, Math.round((1 - stepUsd / fullUsd) * 100)));
}

/** @deprecated Step 1 of the ladder; kept for copy/UI files not yet
 * migrated to INTRO_LADDER_USD. */
export const FIRST_MONTH_USD = INTRO_LADDER_USD[0];

/** @deprecated Use introLadderPriceUsd(fullUsd, step). */
export function firstMonthPriceUsd(fullUsd: number, eligible: boolean): number {
  return introLadderPriceUsd(fullUsd, eligible ? 1 : null);
}

/** @deprecated Use introStepDiscountPercent(fullUsd, step). */
export function firstMonthDiscountPercent(fullUsd: number): number {
  return introStepDiscountPercent(fullUsd, 1);
}

/** Daily token allowance per plan, renewing every UTC day. The free tier is
 * permanent (500,000 tokens/day, one bot, no card). The database RPCs enforce the caps and must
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

