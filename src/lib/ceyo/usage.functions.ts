import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { freshTrialActive, reconcileUsageStatus, type UsageStatus } from "./usage";
import { dailyTokenLimitForPlan } from "@/lib/payments/plans";

/** Client usage read (settings / chat warning). Shares the exact
 * entitlement reconciliation with the server gate (usage.server.ts) —
 * this file used to duplicate a weaker version: unfiltered subscriptions,
 * an unfiltered profiles maybeSingle() that errored (losing profile
 * grants) whenever profiles was readable beyond the owner, a deadline
 * that discarded the profile read, and a strict zod schema that threw
 * the whole status away when the RPC returned null/negative legacy USD
 * fields. A subscribed account could therefore show Free / exhausted in
 * the UI while the server gate let it through, or vice versa. */
export const getUsageStatus = createServerFn({ method: "POST" }).handler(async (): Promise<UsageStatus> => {
  const { authenticate } = await import("./auth.server");
  const { db, userId } = await authenticate(getRequest());
  setResponseHeader("Cache-Control", "no-store");
  const { data, error } = await db.rpc("agent_usage_status");
  if (error || !data || typeof data !== "object") throw new Error("Could not load usage. Please try again.");
  const truthy = (v: unknown) => v === true || v === 1 || v === "true" || v === "t";
  const num = (v: unknown): number | null => { const n = Number(v); return v !== null && v !== undefined && v !== "" && Number.isFinite(n) ? n : null; };
  const trialActive = freshTrialActive(truthy(data.trialActive), typeof data.trialEndsAt === "string" ? data.trialEndsAt : null);
  const plan = typeof data.plan === "string" && data.plan ? data.plan : "free";
  const tokenLimitRaw = num(data.tokenLimit);
  // Access is decided by the database, never the browser (see usage.server.ts).
  const base: UsageStatus = {
    plan,
    isPaid: truthy(data.isPaid) || trialActive,
    hasAccess: truthy(data.isPaid) || trialActive || truthy(data.hasAccess),
    trialActive,
    trialEndsAt: typeof data.trialEndsAt === "string" ? data.trialEndsAt : null,
    trialUsed: truthy(data.trialUsed),
    trialEligible: truthy(data.trialEligible),
    trialEnded: truthy(data.trialEnded) || (truthy(data.trialActive) && !trialActive),
    tokensToday: Math.max(0, num(data.tokensToday) ?? 0),
    tokenLimit: tokenLimitRaw !== null && tokenLimitRaw > 0 ? tokenLimitRaw : dailyTokenLimitForPlan(plan),
    allowanceUsd: Math.max(0, num(data.allowanceUsd) ?? 0),
    spentUsd: Math.max(0, num(data.spentUsd) ?? 0),
    remainingUsd: Math.max(0, num(data.remainingUsd) ?? 0),
    stepUsd: num(data.stepUsd) ?? 0.01,
  };
  // Voice minutes today (owner-scoped read; fail-soft to 0 before the
  // metering table exists). Call tokens already count in tokensToday.
  let voiceMinutesToday = 0; let voiceTokensToday = 0;
  try {
    const dayStart = new Date(); dayStart.setUTCHours(0, 0, 0, 0);
    const { data: calls } = await (db as any).from("voice_call_sessions")
      .select("duration_seconds,metadata").eq("user_id", userId)
      .gte("ended_at", dayStart.toISOString()).limit(200);
    for (const c of calls ?? []) {
      voiceMinutesToday += Math.max(0, Number(c.duration_seconds) || 0) / 60;
      const t = Number((c.metadata as any)?.usageTokens);
      if (Number.isFinite(t) && t > 0) voiceTokensToday += t;
    }
    voiceMinutesToday = Math.round(voiceMinutesToday * 10) / 10;
  } catch { /* metering table pending */ }
  const withVoice = { ...base, voiceMinutesToday, voiceTokensToday };
  try {
    const { fetchEntitlement } = await import("./usage.server");
    const ent = await fetchEntitlement(db as never, userId);
    return reconcileUsageStatus(withVoice, ent.rows, ent.profilePlan, Date.now(), ent.profileTrialEndsAt);
  } catch { return reconcileUsageStatus(withVoice, [], null); }
});
