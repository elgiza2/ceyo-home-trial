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
  try { const r=(new URLSearchParams(location.search).get("region")||"").trim().toLowerCase(); if(r==="eg"||r==="egypt"||r==="egy") return "EG"; if(r==="global"||r==="world"||r==="intl") return "GLOBAL"; } catch {}
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "EG" || saved === "GLOBAL") return saved;
  } catch { /* private mode */ }
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone === "Africa/Cairo" ? "EG" : "GLOBAL";
  } catch { return "GLOBAL"; }
}
export function setBillingRegion(region: BillingRegion) {
  try { localStorage.setItem(KEY, region); } catch { /* ignore */ }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: region }));
}
export function useBillingRegion(): [BillingRegion, (r: BillingRegion) => void] {
  const [region, setRegion] = useState<BillingRegion>(() => defaultBillingRegion());
  useEffect(() => {
    const on = (e: Event) => setRegion((e as CustomEvent<BillingRegion>).detail);
    window.addEventListener(EVENT, on); let manual=false; const mark=()=>{manual=true;}; window.addEventListener(EVENT,mark,{once:true}); try{ const p=new URLSearchParams(location.search).get("region"); if(!p){ fetch("/api/public/geo").then(r=>r.json()).then(g=>{ if(manual) return; const c=String(g?.country||"").toUpperCase(); if(c) setBillingRegion(c==="EG"?"EG":"GLOBAL"); }).catch(()=>{}); } }catch{}
    return () => window.removeEventListener(EVENT, on);
  }, []);
  return [region, (r) => { setRegion(r); setBillingRegion(r); }];
}
export const regionCurrency = (region: BillingRegion) => (region === "EG" ? "EGP" : "USD");
