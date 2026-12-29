import { lazy, Suspense, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type { BillingInterval, Tier } from "@/lib/payments/plans";

const CheckoutSheet = lazy(() =>
  import("@/components/billing/CheckoutSheet").then((m) => ({ default: m.CheckoutSheet })),
);

const NAMES: Record<Tier, string> = { plus: "Plus", pro: "Pro", ultra: "Ultra" };

/**
 * Full checkout page in the web app router (owner Dec 30, 2026).
 * /checkout existed only in the TanStack route tree, so on web.ceyo.si the
 * SPA router matched "*" and bounced Subscribe taps home — the separate
 * payment page never appeared. This page renders Configure your plan as
 * its own page (never a sheet/modal over pricing); tier/interval/gift
 * come from the URL (plan= is accepted as an alias for tier=), billing
 * region is auto-detected, there is no currency switcher.
 */
export default function CheckoutPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const q = new URLSearchParams(location.search);
  const rawTier = q.get("tier") ?? q.get("plan");
  const tier: Tier = rawTier === "pro" || rawTier === "ultra" ? rawTier : "plus";
  const interval: BillingInterval = q.get("interval") === "yearly" ? "yearly" : "monthly";
  const gift = q.get("gift") === "1" || q.get("gift") === "true";

  useEffect(() => {
    document.title = "Checkout — Ceyo";
  }, []);

  return (
    <Suspense fallback={null}>
      <CheckoutSheet
        page
        tier={tier}
        name={NAMES[tier]}
        interval={interval}
        gift={gift}
        onClose={() => navigate(gift ? "/settings/gift-cards" : "/settings/plans")}
      />
    </Suspense>
  );
}
