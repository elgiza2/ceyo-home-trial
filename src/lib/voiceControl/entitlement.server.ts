/**
 * Server-only Voice Control entitlement reads. Auth follows the project
 * pattern (authenticate() from @/lib/ceyo/auth.server, Supabase bearer);
 * entitlement rows are read with the service-role client (supabaseAdmin,
 * same `db()` pattern as src/lib/payments/kashier.server.ts) so the answer
 * never depends on client-visible RLS state. There is no minute balance:
 * the payload is plan + status + period end + the server catalogue.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  cataloguePayload,
  isEntitlementActive,
  isPlanId,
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

/** Wire payload for GET /api/native/voice-control/entitlement (contract v1). */
export function entitlementPayload(row: EntitlementRow | null, env: Record<string, string | undefined>, now = new Date()) {
  const ent = rowToState(row);
  const active = isEntitlementActive(ent, now);
  return {
    version: 1 as const,
    plan: (ent ? ent.plan : "none") as "none" | VoiceControlPlanId,
    status: (!ent ? "none" : active ? "active" : "expired") as "none" | "active" | "expired",
    periodEnd: ent?.periodEnd ?? null,
    ...cataloguePayload(env),
  };
}
