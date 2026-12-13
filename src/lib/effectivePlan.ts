import { supabase } from "@/integrations/supabase/legacyClient";
import { activePaidTier, type SubscriptionRow } from "@/lib/ceyo/usage";

/**
 * The user's real plan can live in `subscriptions` (an active paid subscription)
 * while `profiles.plan` still says "free" — that mismatch made paid users see a
 * Free badge. The reverse also happens (admin/manual grant or trial date only
 * on the profile), and this helper used to miss that entirely, so profile-only
 * subscribers were gated as free in the UI (bot limit, cost dialog). Resolve
 * with the same entitlement rule as the usage gate: subscriptions first,
 * profile plan / trial date as fallback.
 */
export interface EffectivePlan {
  plan: string;
  isPaid: boolean;
}

const TTL_MS = 30_000;
let cachedUserId: string | null = null;
let cached: EffectivePlan | null = null;
let cachedAt = 0;
let inflight: Promise<EffectivePlan | null> | null = null;

export function invalidateEffectivePlan() {
  cachedUserId = null;
  cached = null;
  cachedAt = 0;
  inflight = null;
}

supabase.auth.onAuthStateChange(() => invalidateEffectivePlan());

async function readRows(userId: string): Promise<{ rows: SubscriptionRow[]; ok: boolean }> {
  // Rich columns first (status/tier/product_id exist live but not in the
  // generated types), degrade to known columns. The minimal attempt must
  // not order by created_at — that may be the missing column.
  const attempts = [
    "plan,tier,product_id,provider,interval,status,amount,amount_cents,current_period_end,expires_at,end_date,next_billing_date,created_at",
    "plan,provider,interval,status,current_period_end,created_at",
    "plan,provider,interval,current_period_end,created_at",
    "plan,current_period_end",
  ];
  for (const cols of attempts) {
    try {
      let q = (supabase as never as { from: (t: string) => any }).from("subscriptions").select(cols).eq("user_id", userId);
      if (cols.includes("created_at")) q = q.order("created_at", { ascending: false });
      const { data, error } = await q.limit(10);
      if (!error) return { rows: (data ?? []) as SubscriptionRow[], ok: true };
    } catch { /* next column set */ }
  }
  return { rows: [], ok: false };
}

async function readProfile(userId: string): Promise<{ plan: string | null; trialEndsAt: string | null; ok: boolean }> {
  for (const cols of ["plan,trial_ends_at", "plan"]) {
    try {
      const { data, error } = await (supabase as never as { from: (t: string) => any })
        .from("profiles").select(cols).eq("id", userId).maybeSingle();
      if (!error) return { plan: data?.plan ?? null, trialEndsAt: data?.trial_ends_at ?? null, ok: true };
    } catch { /* next column set */ }
  }
  return { plan: null, trialEndsAt: null, ok: false };
}

export async function getActiveSubscriptionPlan(userId: string): Promise<EffectivePlan | null> {
  if (cachedUserId === userId && Date.now() - cachedAt < TTL_MS) return cached;
  if (inflight && cachedUserId === userId) return inflight;

  cachedUserId = userId;
  inflight = (async () => {
    try {
      const [subs, profile] = await Promise.all([readRows(userId), readProfile(userId)]);
      const tier = activePaidTier(subs.rows, profile.plan, Date.now(), profile.trialEndsAt);
      const result: EffectivePlan | null = tier ? { plan: tier, isPaid: true } : null;
      // Never cache a failed read as "free" for 30s: a transient error (or a
      // read racing purchase settlement) pinned subscribers to the free
      // badge/gates until the TTL expired. Only successful reads cache.
      if (subs.ok || profile.ok) { cached = result; cachedAt = Date.now(); }
      return result;
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}
