import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/legacyClient";
import type { BillingInterval, Tier } from "@/lib/payments/plans";
import { getAuthState } from "@/lib/authStore";
import { isPlayApp } from "@/lib/native/playBilling";

type Quote = { country: string; provider?: string; methods?: string[]; amount: number; currency: string; usd?: number; fullAmount?: number; fullUsd?: number; discountPercent?: number; introEligible?: boolean; firstMonthUsd?: number | null; introStep?: number | null; introUsd?: number | null; ladderUsd?: number[] | null; approximate?: boolean };
async function quote(tier: Tier, interval: BillingInterval, signal: AbortSignal): Promise<Quote> {
  const { data } = await supabase.auth.getSession();
  const response = await fetch("/api/billing", {
    method: "POST", signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token || ""}` },
    // No tz/language/country/amount/currency: the server prices from the
    // IP country header only. Sending browser signals here is what made
    // Egypt (Africa/Cairo) display EGP + Vodafone Cash over a US-priced
    // server quote (EGP 1,078/3,234/6,468 strikethrough, card-only gateway).
    body: JSON.stringify({ action: "quote", tier, interval, platform: isPlayApp() ? "google_play" : "web" }),
  });
  const result = await response.json();
  if (!response.ok || !Number.isFinite(result.amount) || !/^[A-Z]{3}$/.test(result.currency) || !/^[A-Z]{2}$/.test(result.country)) throw new Error("Local price is unavailable");
  return result;
}

/** Server quote is the only price ever shown: no catalogue-USD placeholder
 * while loading (the $20.00 -> EGP flicker), no USD fallback on error, no
 * client FX conversion, no timezone country. Until the quote resolves the
 * amounts are null (UI renders a skeleton/"…") and checkout stays
 * disabled; on failure `error` is true with a retry, never a wrong price. */
export function useLocalPlanPrices(tier: Tier, hasYearly: boolean) {
  const owner = getAuthState().userId;
  const monthly = useQuery({ queryKey: ["plan-price", owner, tier, "monthly"], queryFn: ({ signal }) => quote(tier, "monthly", signal), staleTime: 60_000, retry: 1 });
  const yearly = useQuery({ queryKey: ["plan-price", owner, tier, "yearly"], queryFn: ({ signal }) => quote(tier, "yearly", signal), enabled: hasYearly, staleTime: 60_000, retry: 1 });
  const retry = () => { void monthly.refetch(); if (hasYearly) void yearly.refetch(); };
  const m = monthly.data, y = hasYearly ? yearly.data : undefined;
  const mismatch = !!m && !!y && (m.country !== y.country || m.currency !== y.currency);
  const error = monthly.isError || (hasYearly && yearly.isError) || mismatch;
  const ready = !!m && (!hasYearly || !!y) && !error;
  return {
    monthly: m && !error ? m.amount : null,
    yearly: y && !error ? y.amount : null,
    fullMonthly: m && !error ? (m.fullAmount ?? m.amount) : null,
    discountPercent: m?.discountPercent ?? 0,
    introEligible: m?.introEligible === true,
    firstMonthUsd: m?.firstMonthUsd ?? null,
    introStep: m?.introStep ?? null,
    introUsd: m?.introUsd ?? null,
    ladderUsd: m?.ladderUsd ?? null,
    currency: m && !error ? m.currency : null,
    country: m && !error ? m.country : null,
    methods: m && !error ? (m.methods ?? []) : [],
    provider: m && !error ? (m.provider ?? null) : null,
    approximate: m?.approximate === true,
    error,
    ready,
    retry,
  };
}
