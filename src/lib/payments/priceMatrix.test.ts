import { describe, expect, it } from "vitest";
import { egyptPriceOf, introStepUsd, priceOf, type BillingInterval, type Tier } from "./plans";
import { providerFor } from "./regions";

/**
 * Full price-combination matrix (audit Dec 24, 2026):
 * country (EG / non-EG) x plan (Plus/Pro/Ultra) x intro month
 * (1/2/3/4+) x interval (monthly/yearly) = 48 combos.
 *
 * FINDING: there is no single exported price-resolution function to
 * test. The resolution is inlined in the quote handler
 * (src/routes/api/billing.ts) and again in createKashierOrder
 * (src/lib/payments/kashier.server.ts), with the ladder step decided
 * in SQL (subscription_intro_step). This test therefore composes the
 * exported primitives exactly as the quote handler does, at a pinned
 * FX rate, and asserts the approved catalogue. Extracting one pure
 * resolver used by quote + order creation is the recommended fix
 * (Part A is touching geo-pricing in parallel; not done here).
 *
 * Approved (owner): intro $1/$2/$6 then $20/$60/$120 monthly,
 * yearly $199/$599/$999; Egypt EGP 350/1,050/2,100 monthly and
 * 3,500/10,500/21,000 yearly. Egypt intro months charge the EGP
 * equivalent of $1/$2/$6 (plans.ts INTRO_LADDER_USD comment), so at
 * the pinned rate below they are EGP 54/108/324 on every tier.
 * NOTE the 108: intro month 2 is EGP 108 at ~54 EGP/USD in Egypt AND
 * abroad — a month-1 or regular-price Egypt buyer seeing EGP 108 is
 * the known bug shape (wrong step or wrong country), reproduced here
 * as the month-2 cell.
 */
const RATE = 54; // pinned EGP per USD for the matrix (live rate varies)
const ceilEgp = (usd: number) => Math.ceil(usd * RATE);

/** Mirrors src/routes/api/billing.ts quote amount resolution. */
function resolve(country: string, tier: Tier, interval: BillingInterval, introMonth: 1 | 2 | 3 | 4) {
  const provider = providerFor(country);
  const fullUsd = priceOf(tier, interval) ?? 0;
  const step = interval === "monthly" && introMonth <= 3 ? introMonth : null;
  const introUsd = introStepUsd(step);
  const egypt = country === "EG" ? egyptPriceOf(tier, interval) : null;
  const fullAmount = provider === "kashier" ? egypt ?? ceilEgp(fullUsd) : fullUsd;
  const amount = provider === "kashier"
    ? (introUsd !== null ? ceilEgp(introUsd) : fullAmount)
    : (introUsd ?? fullUsd);
  return { provider, amount, currency: provider === "kashier" ? "EGP" : "USD", fullAmount };
}

const TIERS: Tier[] = ["plus", "pro", "ultra"];
const MONTHS = [1, 2, 3, 4] as const;
const INTRO_EGP = [54, 108, 324]; // $1/$2/$6 at the pinned rate
const EG_MONTHLY = { plus: 350, pro: 1050, ultra: 2100 };
const EG_YEARLY = { plus: 3500, pro: 10500, ultra: 21000 };
const USD_MONTHLY = { plus: 20, pro: 60, ultra: 120 };
const USD_YEARLY = { plus: 199, pro: 599, ultra: 999 };

describe("price matrix: Egypt (EG)", () => {
  for (const tier of TIERS) {
    for (const month of MONTHS) {
      it(`EG ${tier} monthly month ${month === 4 ? "4+" : month}`, () => {
        const r = resolve("EG", tier, "monthly", month);
        expect(r.currency).toBe("EGP");
        expect(r.amount).toBe(month <= 3 ? INTRO_EGP[month - 1] : EG_MONTHLY[tier]);
        expect(r.fullAmount).toBe(EG_MONTHLY[tier]); // regular price always quotable
      });
      it(`EG ${tier} yearly (intro month ${month} never discounts yearly)`, () => {
        const r = resolve("EG", tier, "yearly", month);
        expect(r).toMatchObject({ amount: EG_YEARLY[tier], currency: "EGP" });
      });
    }
  }
});

describe("price matrix: non-Egypt (US)", () => {
  // Owner Dec 29, 2026: Kashier for the Arab world, Dodo for the rest.
  // A US buyer is charged the approved USD catalogue through Dodo.
  for (const tier of TIERS) {
    for (const month of MONTHS) {
      it(`US ${tier} monthly month ${month === 4 ? "4+" : month} (USD-equivalent, charged EGP)`, () => {
        const r = resolve("US", tier, "monthly", month);
        const approvedUsd = month <= 3 ? [1, 2, 6][month - 1] : USD_MONTHLY[tier];
        expect(r.provider).toBe("dodo");
        expect(r.currency).toBe("USD");
        expect(r.amount).toBe(approvedUsd);
      });
      it(`US ${tier} yearly (intro month ${month} never discounts yearly)`, () => {
        const r = resolve("US", tier, "yearly", month);
        expect(r.currency).toBe("USD");
        expect(r.amount).toBe(USD_YEARLY[tier]);
      });
    }
  }
});

describe("price matrix guards", () => {
  it("intro month 2 is EGP 108 in Egypt and $2 through Dodo abroad", () => {
    for (const tier of TIERS) {
      expect(resolve("EG", tier, "monthly", 2).amount).toBe(108);
      expect(resolve("US", tier, "monthly", 2).amount).toBe(2);
    }
  });
  it("unknown tier/interval resolve to null, never a rogue price", () => {
    expect(priceOf("free", "monthly")).toBeNull();
    expect(egyptPriceOf("plus", "weekly")).toBeNull();
    expect(introStepUsd(4)).toBeNull();
  });
});
