/**
 * Deprecated compatibility shim.
 *
 * The old $7/$15 "Pro/Max + MC credits" catalogue that lived here was dead
 * code (only its own test imported it) but remained a trap: any future
 * import would have resurrected cancelled prices. Current pricing lives in
 * src/lib/payments/plans.ts — import from there. This module only re-exports
 * the live catalogue so stale import paths resolve to truthful numbers.
 */
import { EGYPT_PLAN_PRICES_EGP, PLAN_PRICES, TRIAL_DAYS, type Tier } from "@/lib/payments/plans";

export type PlanTier = Tier;
export const PLANS = (["plus", "pro", "ultra"] as const).map((tier) => ({
  tier,
  name: tier[0].toUpperCase() + tier.slice(1),
  monthlyPrice: PLAN_PRICES[tier].monthly ?? 0,
  yearlyPrice: PLAN_PRICES[tier].yearly ?? 0,
  egyptMonthlyPrice: EGYPT_PLAN_PRICES_EGP[tier].monthly ?? 0,
  egyptYearlyPrice: EGYPT_PLAN_PRICES_EGP[tier].yearly ?? 0,
}));
export const TRIAL = { days: TRIAL_DAYS, tier: "plus" as const, cardRequired: false };
export const getPlan = (tier: PlanTier) => PLANS.find((p) => p.tier === tier);
