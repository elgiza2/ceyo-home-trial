import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/legacyClient";
import { egyptIntroStepEgp, egyptPriceOf, introStepUsd, priceOf, type BillingInterval, type Tier } from "@/lib/payments/plans";
import { countryFromTimeZone, methodsFor } from "@/lib/payments/regions";
import { getAuthState } from "@/lib/authStore";
import { isPlayApp } from "@/lib/native/playBilling";

type Quote = { country: string; provider?: string; methods?: string[]; amount: number; currency: string; usd?: number; fullAmount?: number; fullUsd?: number; discountPercent?: number; introEligible?: boolean; firstMonthUsd?: number | null; introStep?: number | null; introUsd?: number | null; ladderUsd?: number[] | null; approximate?: boolean };
async function quote(tier: Tier, interval: BillingInterval, signal: AbortSignal): Promise<Quote> {
  const { data } = await supabase.auth.getSession();
  const response = await fetch("/api/billing", {
    method: "POST", signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token || ""}` },
    body: JSON.stringify({ action: "quote", tier, interval, platform: isPlayApp() ? "google_play" : "web", tz: Intl.DateTimeFormat().resolvedOptions().timeZone || "" }),
  });
  const result = await response.json();
  if (!response.ok || !Number.isFinite(result.amount) || !/^[A-Z]{3}$/.test(result.currency) || !/^[A-Z]{2}$/.test(result.country)) throw new Error("Local price is unavailable");
  return result;
}

export function useLocalPlanPrices(tier: Tier, hasYearly: boolean) {
  const owner = getAuthState().userId;
  const monthly = useQuery({ queryKey: ["plan-price", owner, tier, "monthly"], queryFn: ({ signal }) => quote(tier, "monthly", signal), staleTime: 60_000, retry: 1 });
  const yearly = useQuery({ queryKey: ["plan-price", owner, tier, "yearly"], queryFn: ({ signal }) => quote(tier, "yearly", signal), enabled: hasYearly, staleTime: 60_000, retry: 1 });
  const tzCountry = countryFromTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone || "");
  const displayCountry = monthly.data?.country === "EG" || yearly.data?.country === "EG" ? "EG" : tzCountry ?? monthly.data?.country ?? null;
  // SINGLE SOURCE (Dec 27 flips $3 / EGP 419): display amounts come only
  // from plans.ts catalogue. Quote decides eligibility/step/country only;
  // its amount and any FX conversion are never displayed. Egypt = fixed
  // EGP (intro ladder fixed EGP); everywhere else = USD catalogue/intro.
  const egyptDisplay = displayCountry === "EG";
  const introStep = monthly.data?.introEligible ? (monthly.data.introStep ?? 1) : null;
  const month = egyptDisplay ? (egyptIntroStepEgp(tier, introStep) ?? egyptPriceOf(tier, "monthly")) : (introStepUsd(tier, introStep) ?? priceOf(tier, "monthly"));
  const year = hasYearly ? (egyptDisplay ? egyptPriceOf(tier, "yearly") : priceOf(tier, "yearly")) : null;
  const fullMonthly = egyptDisplay ? egyptPriceOf(tier, "monthly") : priceOf(tier, "monthly");
  const loading = (monthly.isFetching || (hasYearly && yearly.isFetching)) && !monthly.data;
  if (loading) return { monthly: null, fullMonthly: null, discountPercent: 0, introEligible: false, firstMonthUsd: null, introStep: null, introUsd: null, ladderUsd: null, yearly: null, currency: null, country: displayCountry, methods: [], provider: null, approximate: false, error: false, ready: false, retry: () => { void monthly.refetch(); if (hasYearly) void yearly.refetch(); } };
  return { monthly: month, fullMonthly, discountPercent: monthly.data?.discountPercent ?? 0, introEligible: introStep !== null, firstMonthUsd: introStepUsd(tier, introStep), introStep, introUsd: introStepUsd(tier, introStep), ladderUsd: monthly.data?.ladderUsd ?? null, yearly: year, currency: egyptDisplay ? "EGP" : "USD", country: displayCountry, methods: displayCountry ? methodsFor(displayCountry) : (monthly.data?.methods ?? []), provider: monthly.data?.provider ?? null, approximate: false, error: monthly.isError, ready: month !== null, retry: () => { void monthly.refetch(); if (hasYearly) void yearly.refetch(); } };
}
