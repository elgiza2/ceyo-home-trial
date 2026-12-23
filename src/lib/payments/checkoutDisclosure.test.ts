import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** Source guards for checkout/trial/cancel disclosure fixes (Dec 22 review):
 * amounts follow the billing country, gift checkout never says
 * "subscription", and a verified payment/redeem shows the plan at once. */
const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("checkout disclosure guards", () => {
  it("gift checkout is a one-time code purchase, never a subscription", () => {
    const sheet = read("../../components/billing/CheckoutSheet.tsx");
    expect(sheet).toContain("One-time gift card");
    expect(sheet).toContain('gift ? "Buy gift card" : "Subscribe"');
    expect(sheet).toContain("invalidateEffectivePlan()");
  });

  it("gift page headline shows the EGP charge and redeem refreshes the plan", () => {
    const page = read("../../pages/ceyo/GiftCardsPage.tsx");
    expect(page).toContain('quote?.currency === "EGP"');
    expect(page).toContain("invalidateEffectivePlan()");
    expect(page).toContain("Charged in Egyptian pounds (EGP) through Kashier");
  });

  it("intro-ladder copy states all three steps, the EGP equivalent and the regular price, no 50% remnants", () => {
    const settings = read("../../pages/ceyo/CeyoSettings.tsx");
    const sheet = read("../../components/billing/CheckoutSheet.tsx");
    expect(settings).toContain("Monthly intro pricing: month one $");
    expect(settings).toContain("then the regular price");
    expect(settings).toContain("from month four");
    expect(settings).toContain("الشهر الأول بـ");
    expect(sheet).toContain("Intro pricing, applied automatically: month one $");
    expect(sheet).toContain("charged as its EGP equivalent:");
    expect(sheet).toContain("regular price");
    expect(settings).not.toContain("175");
    expect(settings).not.toContain("50% off");
    expect(sheet).not.toContain("50% off");
    // A recorded cancel survives reload.
    expect(settings).toContain('select("cancel_at_period_end")');
  });

  it("cancel SQL clears the flag when a later purchase extends the period", () => {
    const sql = read("../../../docs/sql/20261222-attribution-and-cancel.sql");
    expect(sql).toContain("subscriptions_clear_cancel_on_extend");
    expect(sql).toContain("new.cancel_at_period_end := false");
  });
});
