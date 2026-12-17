import { activePaidTier, periodEndMs, type SubscriptionRow } from "@/lib/ceyo/usage";
import type { Tier } from "@/lib/payments/plans";

/**
 * One account, both apps (Hamza, Dec 17 2026):
 * - Any paid Ceyo plan (Plus/Pro/Ultra, incl. the 7-day Plus trial) unlocks
 *   Shodi Plus free for as long as the Ceyo plan is active.
 * - A verified Shodi Plus purchase grants Ceyo Plus free for the paid period
 *   (written as a `shodi_play` subscription row by the server linker).
 * Pure logic only — no secrets, no I/O. Server code lives in
 * entitlement.server.ts; the public contract is docs/cross-shodi-auth.md.
 */
export interface CrossEntitlement {
  ceyoTier: Tier | null;
  ceyoPaid: boolean;
  shodiPlus: boolean;
  /** Where the Shodi Plus unlock comes from, when it is on. */
  shodiSource: "ceyo_plan" | "shodi_purchase" | null;
  /** Latest active period end across the rows that grant access (ISO). */
  expiresAt: string | null;
}

const rank: Record<Tier, number> = { plus: 1, pro: 2, ultra: 3 };

function latestEnd(rows: SubscriptionRow[], now: number): string | null {
  let best: number | null = null;
  for (const row of rows) {
    const end = periodEndMs(row.current_period_end ?? row.expires_at ?? row.end_date ?? row.next_billing_date);
    if (end !== null && end > now && (best === null || end > best)) best = end;
  }
  return best === null ? null : new Date(best).toISOString();
}

export function crossEntitlement(
  rows: SubscriptionRow[] | null | undefined,
  profilePlan?: string | null,
  now = Date.now(),
  profileTrialEndsAt?: string | number | null,
): CrossEntitlement {
  const list = rows ?? [];
  const ceyoTier = activePaidTier(list, profilePlan, now, profileTrialEndsAt);
  const fromShodi = list.some(
    (r) => (r.provider || "").trim().toLowerCase() === "shodi_play" && activePaidTier([r], null, now) !== null,
  );
  const shodiPlus = ceyoTier !== null;
  return {
    ceyoTier,
    ceyoPaid: ceyoTier !== null,
    shodiPlus,
    shodiSource: !shodiPlus ? null : fromShodi && ceyoTier === "plus" ? "shodi_purchase" : "ceyo_plan",
    expiresAt: latestEnd(list, now) ?? (profileTrialEndsAt ? latestEnd([{ current_period_end: profileTrialEndsAt }], now) : null),
  };
}

/**
 * May a verified Shodi Plus purchase write its Ceyo Plus grant?
 * `subscriptions` holds ONE row per user (upsert onConflict user_id), so the
 * grant must never clobber a live Ceyo plan of equal/higher tier bought
 * elsewhere, and never shorten a longer paid period. It may refresh its own
 * `shodi_play` row (renewal / restore) and replace an expired row.
 */
export function shodiGrantDecision(
  existing: SubscriptionRow | null | undefined,
  grantEndMs: number,
  now = Date.now(),
): { write: boolean; reason: "no_existing" | "refresh_own" | "replace_expired" | "already_covered" } {
  if (!existing) return { write: true, reason: "no_existing" };
  const tier = activePaidTier([existing], null, now);
  if (!tier) return { write: true, reason: "replace_expired" };
  const provider = (existing.provider || "").trim().toLowerCase();
  const end = periodEndMs(existing.current_period_end ?? existing.expires_at ?? existing.end_date ?? existing.next_billing_date);
  if (provider === "shodi_play") {
    return end !== null && end >= grantEndMs
      ? { write: false, reason: "already_covered" }
      : { write: true, reason: "refresh_own" };
  }
  if (rank[tier] > rank.plus) return { write: false, reason: "already_covered" };
  return end !== null && end >= grantEndMs
    ? { write: false, reason: "already_covered" }
    : { write: false, reason: "already_covered" };
}

export const SHODI_PACKAGE = "si.ceyo.waneesa";
export const SHODI_PLUS_PRODUCTS = ["plus_monthly", "plus_yearly"] as const;

export interface ShodiPlaySub {
  subscriptionState?: string;
  acknowledgementState?: string;
  lineItems?: { productId?: string; expiryTime?: string }[];
}

/** Entitlement from a Play subscriptionsv2 payload (same rules as the Shodi proxy). */
export function shodiPlayEntitlement(sub: ShodiPlaySub | null | undefined, claimedProductId?: string, now = Date.now()) {
  const items = (sub?.lineItems ?? []).filter((i) =>
    (SHODI_PLUS_PRODUCTS as readonly string[]).includes(i.productId ?? ""),
  );
  if (!sub || !items.length) return { ok: false as const, reason: sub ? "product_not_plus" : "purchase_not_active" };
  if (claimedProductId && !items.some((i) => i.productId === claimedProductId)) {
    return { ok: false as const, reason: "product_mismatch" };
  }
  const matched = claimedProductId
    ? items.find((i) => i.productId === claimedProductId)!
    : [...items].sort((a, b) => String(b.expiryTime).localeCompare(String(a.expiryTime)))[0];
  const expiryMs = Date.parse(matched.expiryTime || "");
  const expiryFuture = Number.isFinite(expiryMs) && expiryMs > now;
  const state = sub.subscriptionState ?? "";
  const entitled = ["SUBSCRIPTION_STATE_ACTIVE", "SUBSCRIPTION_STATE_IN_GRACE_PERIOD", "SUBSCRIPTION_STATE_CANCELED"].includes(state);
  const ok = entitled && (state === "SUBSCRIPTION_STATE_CANCELED" ? expiryFuture : !Number.isFinite(expiryMs) || expiryFuture);
  if (!ok) return { ok: false as const, reason: "purchase_not_active" };
  return {
    ok: true as const,
    productId: matched.productId!,
    interval: matched.productId === "plus_yearly" ? ("yearly" as const) : ("monthly" as const),
    // Play omits expiryTime for some active subs; fall back to one period so
    // the grant is bounded and refreshed on the next link/restore.
    expiryMs: Number.isFinite(expiryMs) ? expiryMs : now + (matched.productId === "plus_yearly" ? 365 : 30) * 86_400_000,
    acknowledgementPending: sub.acknowledgementState !== "ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED",
  };
}
