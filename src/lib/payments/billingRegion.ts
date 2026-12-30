import { useEffect, useState } from "react";
export type BillingRegion = "EG" | "GLOBAL";
const KEY = "ceyo_billing_region";
const EVENT = "ceyo-billing-region";
export const isCairoTimezone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone === "Africa/Cairo"; } catch { return false; } };
export function defaultBillingRegion(): BillingRegion {
  try { const r = (new URLSearchParams(location.search).get("region") || "").trim().toLowerCase(); if (r === "eg" || r === "egypt" || r === "egy") return "EG"; if (r === "global" || r === "world" || r === "intl") return "GLOBAL"; } catch {}
  if (isCairoTimezone()) return "EG";
  try { const saved = localStorage.getItem(KEY); if (saved === "EG" || saved === "GLOBAL") return saved; } catch {}
  return "GLOBAL";
}
export function setBillingRegion(region: BillingRegion) {
  try { localStorage.setItem(KEY, region); } catch {}
  window.dispatchEvent(new CustomEvent(EVENT, { detail: region }));
}
export function useBillingRegion(): [BillingRegion, (r: BillingRegion) => void] {
  const [region, setRegion] = useState<BillingRegion>(() => defaultBillingRegion());
  useEffect(() => {
    const on = (e: Event) => setRegion((e as CustomEvent<BillingRegion>).detail);
    window.addEventListener(EVENT, on);
    let manual = false;
    const mark = () => { manual = true; };
    window.addEventListener(EVENT, mark, { once: true });
    if (isCairoTimezone()) { setRegion("EG"); try { localStorage.setItem(KEY, "EG"); } catch {} }
    else {
      try {
        const p = new URLSearchParams(location.search).get("region");
        if (!p) fetch("/api/public/geo").then((r) => r.json()).then((d) => {
          if (manual) return;
          const c = String(d?.country || "").toUpperCase();
          if (!c) return;
          const next: BillingRegion = c === "EG" ? "EG" : "GLOBAL";
          setRegion(next);
          try { localStorage.setItem(KEY, next); } catch {}
        }).catch(() => {});
      } catch {}
    }
    return () => window.removeEventListener(EVENT, on);
  }, []);
  return [region, (r) => { setRegion(r); setBillingRegion(r); }];
}
export const regionCurrency = (region: BillingRegion) => (region === "EG" ? "EGP" : "USD");
