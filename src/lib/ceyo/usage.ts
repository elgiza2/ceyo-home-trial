import { dailyTokenLimitForPlan, normalizePlanTier, PLAN_DAILY_TOKEN_LIMITS, type Tier } from "@/lib/payments/plans";

export type UsageStatus = {
  plan: string; isPaid: boolean; hasAccess: boolean;
  /** 7-day Plus trial state, returned by the database usage RPCs. `trialUsed`
   * means the one lifetime trial was already consumed; `trialEnded` is true only
   * after that trial expired/cancelled without converting. */
  trialActive: boolean; trialEndsAt: string | null; trialUsed: boolean;
  trialEligible?: boolean; trialEnded?: boolean;
  tokensToday: number; tokenLimit: number;
  allowanceUsd: number; spentUsd: number; remainingUsd: number; stepUsd: number;
  /** Voice calls today: minutes + allowance tokens they counted. */
  voiceMinutesToday?: number; voiceTokensToday?: number;
};
export function usagePercent(status: UsageStatus): number {
  // The limit users hit is the DAILY TOKEN cap, and reconcileUsageStatus
  // raises tokenLimit for paid accounts — but it cannot fix the legacy USD
  // allowance fields the RPC returns (often the free allowance, or 0).
  // Percent from USD therefore showed subscribed accounts at 80–100% of
  // "today's limit" while they were far under their paid token cap.
  if (Number.isFinite(status.tokenLimit) && status.tokenLimit > 0 && Number.isFinite(status.tokensToday)) {
    return Math.max(0, Math.min(100, Math.round(status.tokensToday / status.tokenLimit * 100)));
  }
  if (!Number.isFinite(status.allowanceUsd) || status.allowanceUsd <= 0) return 100;
  if (!Number.isFinite(status.spentUsd)) return 0; // no spend recorded yet; unknown spend must not render as NaN
  return Math.max(0, Math.min(100, Math.round(status.spentUsd / status.allowanceUsd * 100)));
}
/**
 * A trial flag is only live while its end date is in the future. The usage
 * RPC can keep returning trialActive=true after the trial row expired (the
 * expiry sweep runs on a scheduler tick, and legacy rows may never flip):
 * trusting the flag alone kept expired trials on Plus forever. A missing
 * end date keeps the flag (older RPC shapes omit it); a past/invalid one
 * does not.
 */
export function freshTrialActive(trialActive: boolean, trialEndsAt: string | number | null | undefined, now = Date.now()): boolean {
  if (!trialActive) return false;
  if (trialEndsAt === null || trialEndsAt === undefined || trialEndsAt === "") return true;
  const end = periodEndMs(trialEndsAt);
  return end !== null && end > now;
}
/** Whole days left in the trial (ceil), or null when there is no valid end date. */
export function trialDaysLeft(trialEndsAt: string | null | undefined, now = Date.now()): number | null {
  if (!trialEndsAt) return null;
  const end = new Date(trialEndsAt).getTime();
  if (!Number.isFinite(end)) return null;
  return Math.max(0, Math.ceil((end - now) / 86_400_000));
}
/** Free tier: 500,000 tokens per UTC day, no card, one bot. Token numbers stay internal — never publish them in public copy. */
export const FREE_DAILY_TOKEN_LIMIT = PLAN_DAILY_TOKEN_LIMITS.free;
/** Free plan includes exactly one bot; paid plans (and the Plus trial) can add more. */
export const FREE_BOT_LIMIT = 1;
/** Daily token cap for a plan name (free tier when unknown). Re-exported for gating code. */
export const dailyLimitForPlan = dailyTokenLimitForPlan;
/** Today's token cap is used up. Paid users can move to a higher plan; everyone's cap renews tomorrow. */
export const DAILY_LIMIT_MESSAGE = "You've used today's usage. Your limit renews tomorrow — Ultra raises the daily limit.";
/** An account with no access at all (fail-closed; the free plan normally always has access). */
export const NO_ACCESS_MESSAGE = "You're on the free plan, no card needed.";
/** The 7-day Plus trial ended without subscribing; the account is back on free. */
export const TRIAL_ENDED_MESSAGE = "Your free Plus trial has ended. Subscribe to keep Plus — first month $1, second $2, third $6, then the regular price — or continue on the free plan.";
const USAGE_MESSAGES: Record<string, string> = {
  [DAILY_LIMIT_MESSAGE]: "استخدمت حد النهارده كله. الحد بيتجدد بكرة — وباقة Ultra بترفع الحد اليومي.",
  [NO_ACCESS_MESSAGE]: "انت على الباقة المجانية، من غير كارت.",
  [TRIAL_ENDED_MESSAGE]: "تجربة Plus المجانية خلصت. اشترك عشان تكمل على Plus — أول شهر بـ1 دولار، التاني بـ2، التالت بـ6، وبعدها السعر العادي — أو كمّل على الباقة المجانية.",
};
/** Trial-era messages the database may still return until its usage RPCs are updated;
 * they still count as usage exhaustion, but the app never shows them to users anymore. */
const LEGACY_USAGE_MESSAGES = ["Your 3-day free trial has ended", "Start your 3-day free trial", "1,000,000 free trial tokens", "subscribe for a higher daily limit"];
export function isUsageExhausted(message: string | null | undefined) { return Boolean(message && (Object.keys(USAGE_MESSAGES).some((m) => message.includes(m)) || LEGACY_USAGE_MESSAGES.some((m) => message.includes(m)))); }
/** The usage message to show the customer, in their language. */
export function usageMessageText(message: string, ar: boolean): string {
  const key = Object.keys(USAGE_MESSAGES).find((m) => message.includes(m)) ?? NO_ACCESS_MESSAGE;
  return ar ? USAGE_MESSAGES[key] : key;
}
/** Why a customer without access is blocked. */
export function blockedMessage(status: Pick<UsageStatus, "hasAccess" | "tokensToday" | "tokenLimit"> & Partial<Pick<UsageStatus, "trialActive" | "trialEnded">>): string {
  if (status.tokensToday >= status.tokenLimit && status.tokenLimit > 0) return DAILY_LIMIT_MESSAGE;
  if (!status.hasAccess) return status.trialEnded && !status.trialActive ? TRIAL_ENDED_MESSAGE : NO_ACCESS_MESSAGE;
  return NO_ACCESS_MESSAGE;
}

export type SubscriptionRow = { plan?: string | null; tier?: string | null; product_id?: string | null; provider?: string | null; interval?: string | null; status?: string | null; amount?: number | string | null; amount_cents?: number | string | null; current_period_end?: string | number | null; expires_at?: string | number | null; end_date?: string | number | null; next_billing_date?: string | number | null };
const DEAD_STATUSES = new Set(["expired", "refunded", "revoked", "failed", "incomplete_expired", "cancelled_immediately", "canceled_immediately", "cancelled_now", "canceled_now", "terminated", "voided", "chargeback"]);
/** Every spelling a provider writes for a live/paid subscription. Missing
 * one (Play's SUBSCRIPTION_STATE_ACTIVE, Kashier/Dodo "completed"/
 * "succeeded") classified a paying account as free whenever the row had
 * no future period end. */
const LIVE_STATUSES = ["", "active", "trialing", "past_due", "paid", "lifetime", "subscribed", "current", "in_trial", "on_trial", "completed", "complete", "success", "succeeded", "successful", "approved", "verified", "confirmed", "subscription_state_active", "subscription_state_in_grace_period", "in_grace_period", "grace_period", "renewing", "auto_renewing"];
/** Providers that only write a subscription row after a real payment. A row
 * from one of these with a future period end (or a positive amount) is a paid
 * subscription even when its plan column carries an unrecognizable spelling
 * ("monthly", a SKU, empty) — the RPC capped exactly those rows as free. */
const PAID_PROVIDERS = new Set(["kashier", "dodo", "dodopayments", "google_play", "googleplay", "play", "apple", "app_store", "telegram_stars", "telegram", "stripe", "polar", "paddle", "lemon_squeezy", "lemonsqueezy", "gift_card", "giftcard", "manual", "admin"]);
/** Period ends arrive as ISO strings, but some providers wrote epoch seconds
 * or milliseconds; new Date(epochSeconds) lands in 1970 and read as expired. */
export function periodEndMs(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  if (typeof raw === "number" || /^\d+(\.\d+)?$/.test(String(raw).trim())) {
    const n = Number(raw);
    if (!Number.isFinite(n) || n <= 0) return null;
    return n < 10_000_000_000 ? n * 1000 : n; // seconds vs milliseconds
  }
  const t = new Date(raw).getTime();
  return Number.isFinite(t) ? t : null;
}
function rowTier(row: SubscriptionRow, now = Date.now()): "free" | Tier {
  // Live rows have varied in shape over time: plan may be a product id, the
  // tier may live in its own column, and a trial row can carry
  // provider="trial" with a free/empty plan. Any of those is paid. Check
  // EVERY name-bearing column, not just the first non-null one: a row with
  // plan="monthly" and tier="pro" was read as free by `plan ?? tier`.
  for (const name of [row.plan, row.tier, row.product_id]) {
    const t = normalizePlanTier(name);
    if (t !== "free") return t;
  }
  const provider = (row.provider || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (provider === "trial") return "plus";
  if (PAID_PROVIDERS.has(provider)) {
    const end = periodEndMs(row.current_period_end ?? row.expires_at ?? row.end_date ?? row.next_billing_date);
    const amount = Number(row.amount_cents ?? row.amount ?? 0);
    const status = (row.status || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
    if ((end !== null && end > now) || amount > 0 || (LIVE_STATUSES.includes(status) && status !== "")) return "plus";
  }
  return "free";
}
/**
 * Best active paid tier from subscription rows, or null. Active means: period
 * end in the future (a cancelled-but-paid-up row still counts until then), or
 * no period end with a live status (manual/lifetime grants and providers that
 * never sent next_billing_date — the usage RPC required a future period end,
 * so exactly those subscribers fell back to the free cap). When there are NO
 * subscription rows at all, a paid profiles.plan is honoured (admin-granted
 * accounts); an expired row never resurrects via a stale profile column.
 * A future profiles.trial_ends_at is a live Plus trial even when
 * profiles.plan still says free/trial (the Dodo trial writer sets both, but
 * only the date is reliable).
 */
export function activePaidTier(rows: SubscriptionRow[] | null | undefined, profilePlan?: string | null, now = Date.now(), profileTrialEndsAt?: string | number | null): Tier | null {
  const list = rows ?? [];
  let best: Tier | null = null;
  const rank: Record<Tier, number> = { plus: 1, pro: 2, ultra: 3 };
  for (const row of list) {
    const tier = rowTier(row, now);
    if (tier === "free") continue;
    const status = (row.status || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
    if (DEAD_STATUSES.has(status)) continue;
    const end = periodEndMs(row.current_period_end ?? row.expires_at ?? row.end_date ?? row.next_billing_date);
    const active = end !== null ? end > now
      : LIVE_STATUSES.includes(status);
    if (active && (!best || rank[tier] > rank[best])) best = tier;
  }
  if (best) return best;
  const trialEnd = periodEndMs(profileTrialEndsAt);
  if (trialEnd !== null && trialEnd > now) {
    const t = normalizePlanTier(profilePlan);
    return t === "free" ? "plus" : t;
  }
  // Profile grant: honoured when there are no rows, or when no row carries a
  // recognizable paid plan at all (admin/manual grants that only updated the
  // profile). A recognizable-but-expired paid row still blocks resurrection.
  const recognizable = list.some((r) => rowTier(r, now) !== "free");
  if (!list.length || !recognizable) { const t = normalizePlanTier(profilePlan); return t === "free" ? null : t; }
  return null;
}
/**
 * Reconcile the database usage RPC with the real entitlement. Fixes the
 * subscribed-account-hit-free-limit bug from every side: RPC says paid but
 * returns the free cap, RPC misses a null-period/profile subscription, or a
 * trial is capped as free. Paid access is still bounded by the PAID cap —
 * never unlimited — and free users are untouched.
 */
export function reconcileUsageStatus<T extends Pick<UsageStatus, "plan" | "isPaid" | "hasAccess" | "tokensToday" | "tokenLimit"> & Partial<Pick<UsageStatus, "trialActive" | "trialEnded" | "trialEndsAt">>>(
  status: T, rows: SubscriptionRow[] | null | undefined, profilePlan?: string | null, now = Date.now(), profileTrialEndsAt?: string | number | null,
): T {
  // Stale trial: the RPC flag outlived its end date and no real paid row
  // backs it — the isPaid the readers derived from that flag must not
  // resurrect Plus here either.
  const trialLive = freshTrialActive(Boolean(status.trialActive), status.trialEndsAt ?? profileTrialEndsAt, now);
  const staleTrialOnly = Boolean(status.trialActive) && !trialLive;
  const realTier = activePaidTier(rows, profilePlan, now, profileTrialEndsAt)
    ?? (status.isPaid && !staleTrialOnly ? (normalizePlanTier(status.plan) === "free" ? "plus" : normalizePlanTier(status.plan) as Tier) : null);
  const tier = realTier ?? (trialLive ? "plus" : null);
  if (!tier) {
    // Free is permanent, not trial-only: legacy DB RPCs return
    // hasAccess=false for free accounts, which sent every free user to
    // the subscribe gate. Free access is bounded only by the daily cap.
    const tokensToday = Number(status.tokensToday) || 0;
    const tokenLimit = Math.max(Number(status.tokenLimit) || 0, PLAN_DAILY_TOKEN_LIMITS.free);
    return { ...status, plan: "free", isPaid: false, tokensToday, tokenLimit, hasAccess: tokensToday < tokenLimit, ...(staleTrialOnly ? { trialActive: false, trialEnded: true } : {}) };
  }
  const tokensToday = Number(status.tokensToday) || 0;
  // Floored at the free cap (dailyTokenLimitForPlan): a subscriber must
  // never be capped below a free account.
  const tokenLimit = Math.max(Number(status.tokenLimit) || 0, dailyTokenLimitForPlan(tier));
  // A real paid entitlement supersedes a stale trialEnded flag: without
  // this, a subscriber who once trialled and then paid was told "your trial
  // has ended" (checkUsageAvailable / settings) instead of the daily limit.
  return { ...status, plan: tier, isPaid: true, tokensToday, tokenLimit, hasAccess: tokensToday < tokenLimit, ...(realTier ? { trialEnded: false } : {}) };
}
