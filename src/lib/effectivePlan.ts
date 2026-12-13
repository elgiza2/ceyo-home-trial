import { supabase } from "@/integrations/supabase/legacyClient";
import { activePaidTier } from "@/lib/ceyo/usage";

/**
 * The user's real plan can live in `subscriptions` (an active paid subscription)
 * while `profiles.plan` still says "free" — that mismatch made paid users see a
 * Free badge. This helper resolves the effective plan: an active, unexpired
 * subscription always wins over the profile column.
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

export async function getActiveSubscriptionPlan(userId: string): Promise<EffectivePlan | null> {
  if (cachedUserId === userId && Date.now() - cachedAt < TTL_MS) return cached;
  if (inflight && cachedUserId === userId) return inflight;

  cachedUserId = userId;
  inflight = (async () => {
    // Same entitlement rule as the usage gate (activePaidTier): scan recent
    // rows, not just the latest — an expired newest row must not hide an
    // older active one, and a cancelled null-period row is not paid.
    // subscriptions has no status column in the generated types; selecting
    // it errored and paid users showed Free. Known columns first, degrade.
    let { data, error } = await supabase
      .from("subscriptions")
      .select("plan, provider, interval, current_period_end, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(10);
    if (error) ({ data, error } = await supabase
      .from("subscriptions")
      .select("plan, current_period_end, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(10) as never);

    let result: EffectivePlan | null = null;
    if (!error && data) {
      const tier = activePaidTier(data as never[]);
      if (tier) result = { plan: tier, isPaid: true };
    }
    cached = result;
    cachedAt = Date.now();
    inflight = null;
    return result;
  })();
  return inflight;
}
