/**
 * Server-only Voice Control entitlement reads. Auth follows the project
 * pattern (authenticate() from @/lib/ceyo/auth.server, Supabase bearer);
 * entitlement rows are read with the service-role client (supabaseAdmin,
 * same `db()` pattern as src/lib/payments/kashier.server.ts) so the answer
 * never depends on client-visible RLS state. Paid plans have no minute
 * balance; the free plan reports calls remaining today (server-counted).
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  FREE_CALLS_PER_DAY,
  cataloguePayload,
  effectivePlan,
  freeCallsRemaining,
  isPlanId,
  type EffectivePlanId,
  type EntitlementState,
  type VoiceControlPlanId,
} from "./plans";

const db = () => supabaseAdmin as any;

export type EntitlementRow = {
  user_id: string;
  plan: VoiceControlPlanId;
  status: string;
  period_start: string;
  period_end: string;
};

export function rowToState(row: EntitlementRow | null): EntitlementState {
  if (!row || !isPlanId(row.plan)) return null;
  return {
    plan: row.plan,
    status: row.status,
    periodStart: row.period_start,
    periodEnd: row.period_end,
  };
}

export async function getEntitlementRow(userId: string): Promise<EntitlementRow | null> {
  const { data, error } = await db()
    .from("voice_plan_entitlements")
    .select("user_id,plan,status,period_start,period_end")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error("Entitlement could not be read");
  return (data as EntitlementRow | null) ?? null;
}

/**
 * Start of today in Africa/Cairo as an ISO instant. The free daily
 * counter resets at Cairo midnight; voice_claim_free_call uses the same
 * boundary in SQL ((now() at time zone 'Africa/Cairo')::date).
 */
export function cairoDayStartISO(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  // Offset between Cairo wall time and UTC at this instant.
  const wallAsUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  const offsetMs = wallAsUtc - Math.floor(now.getTime() / 1000) * 1000;
  const midnightWallAsUtc = Date.UTC(get("year"), get("month") - 1, get("day"));
  return new Date(midnightWallAsUtc - offsetMs).toISOString();
}

/** Free calls already claimed today (failed starts do not count). */
export async function getFreeCallsUsedToday(userId: string, now = new Date()): Promise<number> {
  const { count, error } = await db()
    .from("voice_usage_sessions")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("plan", "free")
    .in("state", ["active", "ended", "interrupted"])
    .gte("started_at", cairoDayStartISO(now));
  if (error) throw new Error("Free usage could not be read");
  return count ?? 0;
}

/** Wire payload for GET /api/native/voice-control/entitlement (contract v1). */
export function entitlementPayload(
  row: EntitlementRow | null,
  env: Record<string, string | undefined>,
  now = new Date(),
  freeCallsUsedToday = 0,
) {
  const ent = rowToState(row);
  const plan: EffectivePlanId = effectivePlan(ent, now);
  const catalogue = cataloguePayload(env);
  return {
    version: 1 as const,
    plan,
    status: (plan === "free" ? "free" : "active") as "free" | "active",
    periodEnd: plan === "free" ? null : ent?.periodEnd ?? null,
    ...catalogue,
    free: {
      ...catalogue.free,
      callsUsedToday: Math.min(FREE_CALLS_PER_DAY, Math.max(0, freeCallsUsedToday)),
      callsRemainingToday: freeCallsRemaining(freeCallsUsedToday),
    },
  };
}
