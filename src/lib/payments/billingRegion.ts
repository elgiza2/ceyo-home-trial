import { useEffect, useState } from "react";
/** Manual billing-region choice (Dec 28): checkout never pauses because
 * IP-country detection failed. Default: Egypt timezone -> Egypt (EGP,
 * card + Vodafone Cash); everyone else -> Global (USD prices, card via
 * Kashier charged at the disclosed EGP equivalent). The user can switch
 * in Plans and in the checkout dialog; the choice is sent to the server
 * quote/order so display and charge always agree. */
export type BillingRegion = "EG" | "GLOBAL";
const KEY = "ceyo_billing_region";
const EVENT = "ceyo-billing-region";
export function defaultBillingRegion(): BillingRegion {
  try { const r=new URLSearchParams(location.search).get("region"); if(r==="eg") return "EG"; if(r==="global") return "GLOBAL"; } catch {}
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "EG" || saved === "GLOBAL") return saved;
  } catch { /* private mode */ }
  // Timezone is only a first-paint hint. Checkout charges from the platform
  // country header; a US visitor with a Cairo clock cannot buy Egypt prices.
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone === "Africa/Cairo" ? "EG" : "GLOBAL";
  } catch { return "GLOBAL"; }
}

/** Align the first-paint hint with the platform country when the visitor
 * has not already chosen a region. */
export async function syncBillingRegionFromGeo(): Promise<BillingRegion | null> {
  try {
    const q = new URLSearchParams(location.search).get("region");
    if (q === "eg" || q === "global") return null;
    if (localStorage.getItem(KEY) === "EG" || localStorage.getItem(KEY) === "GLOBAL") return null;
  } catch { /* private mode */ }
  try {
    const res = await fetch("/api/public/geo", { cache: "no-store" });
    const body = await res.json() as { country?: string | null };
    const next: BillingRegion = body.country === "EG" ? "EG" : "GLOBAL";
    setBillingRegion(next);
    return next;
  } catch { return null; }
}
export function setBillingRegion(region: BillingRegion) {
  try { localStorage.setItem(KEY, region); } catch { /* ignore */ }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: region }));
}
export function useBillingRegion(): [BillingRegion, (r: BillingRegion) => void] {
  const [region, setRegion] = useState<BillingRegion>(() => defaultBillingRegion());
  useEffect(() => {
    const on = (e: Event) => setRegion((e as CustomEvent<BillingRegion>).detail);
    window.addEventListener(EVENT, on);
    void syncBillingRegionFromGeo();
    return () => window.removeEventListener(EVENT, on);
  }, []);
  return [region, (r) => { setRegion(r); setBillingRegion(r); }];
}
export const regionCurrency = (region: BillingRegion) => (region === "EG" ? "EGP" : "USD");
