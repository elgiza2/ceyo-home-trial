import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import type { BillingInterval, Tier } from "@/lib/payments/plans";

const CheckoutSheet = lazy(() => import("@/components/billing/CheckoutSheet").then((m) => ({ default: m.CheckoutSheet })));

const NAMES: Record<Tier, string> = { plus: "Plus", pro: "Pro", ultra: "Ultra" };

type CheckoutSearch = { tier: Tier; interval: BillingInterval; gift?: boolean };

/** Full checkout page (owner Dec 30): Configure your plan as its own page,
 * never a sheet/modal over pricing. Plan/interval/gift come from the URL;
 * billing region is auto-detected, there is no currency switcher. */
export const Route = createFileRoute("/checkout")({
  ssr: false,
  validateSearch: (search: Record<string, unknown>): CheckoutSearch => ({
    tier: search.tier === "pro" || search.tier === "ultra" ? search.tier : "plus",
    interval: search.interval === "yearly" ? "yearly" : "monthly",
    gift: search.gift === true || search.gift === "1" || search.gift === "true" ? true : undefined,
  }),
  component: CheckoutPage,
  head: () => ({
    meta: [
      { title: "Checkout — Ceyo" },
      { name: "description", content: "Configure your Ceyo plan and pay securely with local payment methods or card." },
      { name: "robots", content: "noindex" },
    ],
  }),
});

function CheckoutPage() {
  const { tier, interval, gift } = Route.useSearch(); if (window.location.hostname === "app.ceyo.si") { window.location.replace(`https://web.ceyo.si${window.location.pathname}${window.location.search}`); return null; }
  return (
    <Suspense fallback={null}>
      <CheckoutSheet
        page
        tier={tier}
        name={NAMES[tier]}
        interval={interval}
        gift={gift}
        onClose={() => window.location.assign(gift ? "/settings/gift-cards" : "/settings/plans")}
      />
    </Suspense>
  );
}
