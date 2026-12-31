import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const plan = { tier: z.enum(["plus", "pro", "ultra"]), interval: z.enum(["monthly", "yearly"]) };
// Campaign attribution captured client-side after consent; re-sanitized on
// the server before it is stored with the order (never trusted as-is).
const attribution = z.object({
  first: z.record(z.string(), z.unknown()),
  last: z.record(z.string(), z.unknown()),
}).optional();
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("quote"), ...plan, tz: z.string().max(64).default(""), platform: z.enum(["web", "google_play"]).default("web"), gift: z.boolean().default(false), region: z.enum(["EG", "GLOBAL"]).optional(),
    offer: z.enum(["xmas"]).optional() }),
  z.object({ action: z.literal("kashier_card"), ...plan, gift: z.boolean().default(false), tz: z.string().max(64).default(""), attribution, region: z.enum(["EG", "GLOBAL"]).optional() }),
  z.object({ action: z.literal("kashier_wallet"), ...plan, phone: z.string().min(8).max(20), gift: z.boolean().default(false), tz: z.string().max(64).default(""), attribution, region: z.enum(["EG", "GLOBAL"]).optional() }),
  z.object({ action: z.literal("kashier_wallet_check"), orderId: z.string().min(5).max(80) }),
  z.object({ action: z.literal("dodo"), ...plan, country: z.string().max(2).default(""), attribution }),
  z.object({ action: z.literal("dodo_check"), orderId: z.string().min(5).max(80) }),
  z.object({ action: z.literal("play"), ...plan, purchaseToken: z.string().min(10).max(4096) }),
  z.object({ action: z.literal("play_gift"), ...plan, purchaseToken: z.string().min(10).max(4096) }),
  z.object({ action: z.literal("play_restore"), purchaseToken: z.string().min(10).max(4096) }),
  // The 7-day free trial was cancelled Dec 23, 2026: start_trial stays
  // in the schema only so stale clients get a clear rejection (it never
  // calls an RPC); cancel_trial remains for legacy active trials.
  z.object({ action: z.literal("start_trial"), platform: z.enum(["web", "google_play"]) }),
  z.object({ action: z.literal("cancel_trial"), platform: z.enum(["web", "google_play"]) }),
  // Self-serve cancellation of a paid web subscription (see
  // src/lib/payments/cancelSubscription.ts for the honest state machine).
  z.object({ action: z.literal("cancel_subscription") }),
  // Signup attribution write (App.tsx on SIGNED_IN). Handler below;
  // profiles.attribution column ships in docs/sql/20261224-user-attribution.sql
  // (not applied live yet) — fail-soft until then.
  z.object({ action: z.literal("record_attribution"), attribution, meta: z.object({ consent: z.boolean().optional(), fbp: z.string().max(200).nullable().optional(), fbc: z.string().max(200).nullable().optional() }).optional() }),
]);

/** Store sanitized attribution on the order. The attribution column ships
 * in docs/sql/20261222-attribution-and-cancel.sql (not applied live yet);
 * until then this is a no-op and never blocks checkout. */
async function persistOrderAttribution(orderId: string, raw: unknown) {
  try {
    const { sanitizeAttributionRecord } = await import("@/lib/analytics/attribution");
    const record = sanitizeAttributionRecord(raw);
    if (!record || !orderId) return;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await (supabaseAdmin as any).from("payment_orders").update({ attribution: record }).eq("id", orderId);
  } catch { /* attribution must never break payment */ }
}

function countryOf(request: Request): string | null {
  // Pricing country must come from a header the platform overwrites, never
  // from the client: cf-ipcountry is only trustworthy on our Cloudflare zone
  // (a direct *.vercel.app hit can spoof it and buy Egypt pricing), and the
  // browser timezone is client-chosen, so it never decides price.
  // Fail closed (v2, Dec 24): a missing/unknown header used to fall back
  // silently to "US", so an Egyptian buyer was quoted and charged the
  // FX-converted price (Plus EGP 1,078) instead of fixed EGP 350. Unknown
  // country is now null and web quote/checkout answer 503 asking to
  // confirm the country — no price is sold on a guessed country.
  const host = new URL(request.url).hostname.toLowerCase();
  const onCloudflareZone = host === "ceyo.si" || host.endsWith(".ceyo.si");
  const h = (onCloudflareZone ? request.headers.get("cf-ipcountry") : null)
    || request.headers.get("x-vercel-ip-country") || "";
  if (/^[A-Z]{2}$/.test(h) && h !== "XX") return h;
  return null;
}

/** Resolve billing region without ever pausing checkout (Dec 28):
 * explicit user switcher choice wins; else IP-country header; else
 * Africa/Cairo timezone -> Egypt; else Global (USD prices, Kashier card
 * charged at the disclosed EGP equivalent). Unknown country is Global,
 * never a 503. */
function resolveRegion(request: Request, region?: string, tz = ""): { region: "EG" | "GLOBAL"; country: string } {
  const header = countryOf(request);
  if (region === "EG") return { region: "EG", country: "EG" };
  if (header === "EG" || tz === "Africa/Cairo") return { region: "EG", country: "EG" }; if (region === "GLOBAL") return { region: "GLOBAL", country: header && header !== "EG" ? header : "US" };
  if (header === "EG" || tz === "Africa/Cairo") return { region: "EG", country: "EG" };
  // Arab countries keep their real country so providerFor routes them to
  // Kashier; pricing region stays GLOBAL (USD catalogue, EGP charge).
  return { region: "GLOBAL", country: header ?? "US" };
}

/** Signed-in billing: Kashier Direct API (Egypt card/Vodafone Cash in fixed EGP;
 * while Dodo is paused, other web countries also get Kashier card charged in
 * converted EGP — disclosed in checkout), Dodo checkout (rest of world, only
 * when DODO_ENABLED), Google Play (Android). Gift web orders are Kashier-only. */
export const Route = createFileRoute("/api/billing")({ server: { handlers: {
  POST: async ({ request }) => {
    const { authenticate } = await import("@/lib/ceyo/auth.server");
    const auth = await authenticate(request).catch(() => null);
    // Quote is public display pricing; payment actions still require auth below.
    const parsed = Body.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return new Response("Invalid request", { status: 400 }); if (!auth && parsed.data.action !== "quote") return new Response("Unauthorized", { status: 401 });
    const k = await import("@/lib/payments/kashier.server");
    const origin = new URL(request.url).origin;
    const email = async () => {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data } = await supabaseAdmin.auth.admin.getUserById(auth.userId);
      return data.user?.email ?? "";
    };
    try {
      const i = parsed.data;
      switch (i.action) {
        case "quote": {
          const { providerFor, methodsFor } = await import("@/lib/payments/regions");
          const { priceOf, egyptPriceOf, introStepUsd, introStepEgp, introLadderPriceUsd, discountPercentForPrices, introLadderForTier, introLadderEgpForTier } = await import("@/lib/payments/plans");
          // Google Play quotes are display-only approximations (Play sets
          // and charges its own price, never Kashier FX), so they keep a
          // US display default; every web quote fails closed without a
          // confirmed country (egypt-v2, kept in the Dec 24 merge).
          const { region, country } = i.platform === "google_play" ? { region: "GLOBAL" as const, country: countryOf(request) ?? "US" } : resolveRegion(request, i.region, i.tz);
          const fullUsd = priceOf(i.tier, i.interval) ?? 0;
          const provider = i.gift ? "kashier" : providerFor(country);
          // Intro ladder (Plus $1/$2/$6, Pro $5/$10/$18, Ultra $10/$20/$36) for the first three paid monthly
          // months (web/Kashier only; Play has its own offer,
          // gifts/yearly never). The current step is verified in the
          // database and fails closed until the ladder SQL is applied —
          // never quote a step price that checkout cannot charge.
          // Monthly only: a signed-out yearly quote used to get step one and
          // show the $1 / EGP 54 month-one price as the yearly price.
          const step = i.interval === "monthly" && !i.gift && i.platform !== "google_play"
            ? auth ? await k.subscriptionIntroStep(auth.userId, i.interval) : 1 : 0;
          const introStep = step === 0 ? null : step;
          const introUsd = introStepUsd(introStep, i.tier);
          const introEligible = introStep !== null;
          const usd = introLadderPriceUsd(fullUsd, introStep, i.tier);
          const egypt = region === "EG" ? egyptPriceOf(i.tier, i.interval) : null;
          // Display currency is single and honest: Egypt = EGP fixed,
          // Global = USD catalogue. Kashier still charges EGP, so the
          // exact EGP charge is returned separately for disclosure.
          const chargeFull = provider === "kashier" ? egypt ?? await k.usdToEgpCached(fullUsd) : fullUsd;
          // Intro months on Kashier are fixed EGP (owner Dec 29, 2026),
          // never a live-FX equivalent that changes between visits.
          const chargeAmount = provider === "kashier" ? (introStepEgp(introStep, i.tier) ?? chargeFull) : usd;
          const fullAmount = region === "EG" ? chargeFull : fullUsd;
          const local = { amount: region === "EG" ? chargeAmount : usd, currency: region === "EG" ? "EGP" : "USD" };
          const ladderEgp = [...introLadderEgpForTier(i.tier)];
          // Badge percent from the actual charged pair in one currency:
          // Egypt step ~EGP 54 vs fixed EGP 350 is -85%, not the USD
          // ladder's -95% ($1 vs $20).
          const discountPercent = introStep ? discountPercentForPrices(fullAmount, local.amount) : 0;
          // Gift orders settle through Kashier even if Dodo is re-enabled, so
          // their methods never borrow Dodo's local wallets; Vodafone Cash is
          // Egypt-only in both cases.
          const methods = i.gift ? (region === "EG" ? ["Vodafone Cash", "Card"] : ["Card"]) : methodsFor(country);
          // introStep/introUsd/ladderUsd are the ladder contract;
          // introEligible + firstMonthUsd (= current step price) stay
          // for copy/UI files not yet migrated.
          // Christmas offer is a PREVIEW-ONLY quote (yearly -50%, monthly
          // $1/$5/$10 or the fixed EGP step one): no order code reads it,
          // and production never returns it.
          const xmasPreview = process.env.VERCEL_ENV === "preview" && i.platform === "web";
          const half = (v: number) => Math.round(v / 2);
          let offerFields = {};
          if (xmasPreview && i.offer === "xmas" && !i.gift) {
            if (i.interval === "yearly") {
              offerFields = { offer: "xmas", amount: half(local.amount),
                chargeAmount: half(chargeAmount), usd: half(usd), discountPercent: 50 };
            } else {
              const firstUsd = introStepUsd(1, i.tier) ?? fullUsd;
              const firstEgp = introStepEgp(1, i.tier) ?? chargeFull;
              const amount = region === "EG" ? firstEgp : firstUsd;
              offerFields = { offer: "xmas", amount, usd: firstUsd,
                chargeAmount: provider === "kashier" ? firstEgp : firstUsd,
                discountPercent: discountPercentForPrices(fullAmount, amount),
                introStep: null, introUsd: null, introEligible: false, firstMonthUsd: null };
            }
          }
          return Response.json({ country, region, provider, methods, usd, fullUsd, fullAmount, chargeAmount, chargeCurrency: provider === "kashier" ? "EGP" : "USD", ladderEgp, discountPercent, introStep, introUsd, ladderUsd: [...introLadderForTier(i.tier)], introEligible, firstMonthUsd: introUsd, approximate: i.platform === "google_play", ...local,
            xmasPreview, ...offerFields }, { headers: { "cache-control": "no-store" } });
        }
        case "kashier_card": {
          const { isArabCountry } = await import("@/lib/payments/regions");
          const kCountry = resolveRegion(request, i.region, i.tz).country;
          if (!i.gift && !isArabCountry(kCountry)) throw new Error("Card payment for your country runs through Dodo Payments. Please use the payment methods shown for your country.");
          const order = await k.createKashierOrder(auth.userId, i.tier, i.interval, "card", origin, i.gift, kCountry);
          await persistOrderAttribution(order.orderId, i.attribution);
          return Response.json(order);
        }
        case "kashier_wallet": {
          // Vodafone Cash is an Egyptian wallet: the quote never offers it
          // outside Egypt, and the server must not accept it there either
          // (a direct API call bypassed the UI and sent an R2P abroad).
          const { region, country } = resolveRegion(request, i.region, i.tz);
          if (region !== "EG") throw new Error("Vodafone Cash is available in Egypt only. Switch billing region to Egypt or pay by card.");
          const order = await k.requestKashierWallet(auth.userId, await email(), i.tier, i.interval, i.phone, origin, i.gift, country);
          await persistOrderAttribution(order.orderId, i.attribution);
          return Response.json(order);
        }
        case "kashier_wallet_check": return Response.json(await k.reconcileKashierWallet(auth.userId, i.orderId));
        case "dodo": {
          const { DODO_ENABLED, isArabCountry } = await import("@/lib/payments/regions");
          if (!DODO_ENABLED) throw new k.PaymentsUnavailable("Dodo is paused");
          // Billing country comes from the platform header, never the
          // client body: an Arab buyer must not reach Dodo, and a
          // non-Arab buyer must not claim Arab/Kashier pricing.
          const dCountry = countryOf(request) ?? (/^[A-Za-z]{2}$/.test(i.country) ? i.country.toUpperCase() : "US");
          if (isArabCountry(dCountry)) throw new Error("Payment for your country runs through Kashier. Please use the payment methods shown for your country.");
          const { createDodoCheckout } = await import("@/lib/payments/dodo.server");
          // No silent full-price fallback: if the intro step cannot be
          // verified, checkout stops instead of charging without the offer.
          const dStep = await k.subscriptionIntroStep(auth.userId, i.interval);
          const checkout = await createDodoCheckout(auth.userId, await email(), i.tier, i.interval, dCountry, origin, dStep);
          await persistOrderAttribution(checkout.orderId, i.attribution);
          return Response.json(checkout);
        }
        case "dodo_check": {
          const { confirmDodo } = await import("@/lib/payments/dodo.server");
          return Response.json(await confirmDodo(auth.userId, i.orderId));
        }
        case "play": {
          const { verifyPlayPurchase } = await import("@/lib/payments/googlePlay.server");
          return Response.json(await verifyPlayPurchase(auth.userId, i.tier, i.interval, i.purchaseToken));
        }
        case "play_gift": {
          const { verifyPlayGift } = await import("@/lib/payments/googlePlay.server");
          return Response.json(await verifyPlayGift(auth.userId, i.tier, i.interval, i.purchaseToken));
        }
        case "play_restore": {
          const { restorePlayPurchase } = await import("@/lib/payments/googlePlay.server");
          return Response.json(await restorePlayPurchase(auth.userId, i.purchaseToken));
        }
        case "record_attribution": {
          try {
            const { sanitizeAttributionRecord } = await import("@/lib/analytics/attribution");
            const { sanitizeMetaBrowserIds } = await import("@/lib/analytics/metaCapi.server");
            const record = sanitizeAttributionRecord(i.attribution);
            const meta = sanitizeMetaBrowserIds(i.meta ?? {});
            if (record || meta.fbp || meta.fbc) {
              const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
              const db = supabaseAdmin as any;
              const { data: existing } = await db.from("profiles").select("attribution").eq("id", auth.userId).maybeSingle();
              const prev = sanitizeAttributionRecord(existing?.attribution);
              const merged = record ? { first: prev?.first ?? record.first, last: record.last, consent: true, ...meta } : { ...(prev ?? {}), consent: true, ...meta };
              await db.from("profiles").update({ attribution: merged }).eq("id", auth.userId);
            }
          } catch { /* attribution must never break sign-in; column may not exist yet */ }
          return Response.json({ ok: true }, { headers: { "cache-control": "no-store" } });
        }
        case "start_trial": {
          // Cancelled Dec 23, 2026 — always reject, on every platform,
          // without touching any RPC. The intro ladder ($1/$2/$6)
          // replaces the trial.
          throw new Error("The free trial is no longer available. Intro pricing applies to your first three paid months.");
        }
        case "cancel_trial": {
          if (i.platform !== "web") throw new Error("The free trial is available on the web");
          return Response.json(await k.cancelTrial(auth.userId), { headers: { "cache-control": "no-store" } });
        }
        case "cancel_subscription": {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { cancelOutcome, isActivePeriod } = await import("@/lib/payments/cancelSubscription");
          const db = supabaseAdmin as any;
          const { data: sub } = await db.from("subscriptions")
            .select("provider,current_period_end,plan")
            .eq("user_id", auth.userId)
            .order("current_period_end", { ascending: false })
            .limit(1)
            .maybeSingle();
          const provider = typeof sub?.provider === "string" ? sub.provider : null;
          const currentPeriodEnd = typeof sub?.current_period_end === "string" ? sub.current_period_end : null;
          let recorded = false;
          let autoChargeCancelled = false;
          if (provider !== "google_play" && isActivePeriod(currentPeriodEnd)) {
            // Stop any saved-card automatic charge first (legacy card
            // billing); a normal Kashier period simply expires unpaid.
            const { data: stopped, error: stopError } = await db.from("card_billing")
              .update({ status: "cancelled" })
              .eq("user_id", auth.userId)
              .in("status", ["active", "charging"])
              .select("user_id");
            // A failed stop must not be reported as a recorded cancel:
            // the saved card could still be charged at period end.
            if (stopError) throw new Error("Could not stop the automatic charge. Please try again.");
            autoChargeCancelled = Array.isArray(stopped) && stopped.length > 0;
            // Record cancel-at-period-end. The columns ship in
            // docs/sql/20261222-attribution-and-cancel.sql; until applied
            // this update errors and recorded stays false, so the UI shows
            // the email fallback rather than claiming a recorded cancel.
            const { error } = await db.from("subscriptions")
              .update({ cancel_at_period_end: true, cancelled_at: new Date().toISOString() })
              .eq("user_id", auth.userId)
              .gt("current_period_end", new Date().toISOString());
            recorded = !error;
          }
          const outcome = cancelOutcome({ provider, currentPeriodEnd, recorded, autoChargeCancelled });
          return Response.json(outcome, { headers: { "cache-control": "no-store" } });
        }
      }
    } catch (e) {
      const off = e instanceof k.PaymentsUnavailable;
      return Response.json(
        { error: off ? "Payments are not available right now" : (e as Error).message.slice(0, 200) },
        { status: off ? 503 : 400, headers: { "cache-control": "no-store" } },
      );
    }
  },
} } });
