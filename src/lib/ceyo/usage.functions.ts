import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { reconcileUsageStatus, type SubscriptionRow, type UsageStatus } from "./usage";
import { dailyTokenLimitForPlan } from "@/lib/payments/plans";
import { z } from "zod";
const statusSchema = z.object({ plan: z.string(), isPaid: z.boolean(), hasAccess: z.boolean().optional(), trialActive: z.boolean().optional(), trialEndsAt: z.string().nullable().optional(), trialUsed: z.boolean().optional(), trialEligible: z.boolean().optional(), trialEnded: z.boolean().optional(), tokensToday: z.number().nonnegative().optional(), tokenLimit: z.number().positive().optional(), allowanceUsd: z.number().nonnegative(), spentUsd: z.number().nonnegative(), remainingUsd: z.number().nonnegative(), stepUsd: z.number().positive() });
export const getUsageStatus = createServerFn({ method: "POST" }).handler(async (): Promise<UsageStatus> => {
  const { authenticate } = await import("./auth.server");
  const { db } = await authenticate(getRequest());
  setResponseHeader("Cache-Control", "no-store");
  const { data, error } = await db.rpc("agent_usage_status");
  if (error || !data) throw new Error("Could not load usage. Please try again.");
  const parsed = statusSchema.parse(data);
  const trialActive = parsed.trialActive === true;
  // Access is decided by the database, never the browser (see usage.server.ts).
  const base: UsageStatus = { plan: parsed.plan, isPaid: parsed.isPaid || trialActive, hasAccess: parsed.isPaid || trialActive || parsed.hasAccess === true, trialActive, trialEndsAt: parsed.trialEndsAt ?? null, trialUsed: parsed.trialUsed === true, trialEligible: parsed.trialEligible === true, trialEnded: parsed.trialEnded === true, tokensToday: parsed.tokensToday ?? 0, tokenLimit: parsed.tokenLimit ?? dailyTokenLimitForPlan(parsed.plan), allowanceUsd: parsed.allowanceUsd, spentUsd: parsed.spentUsd, remainingUsd: parsed.remainingUsd, stepUsd: parsed.stepUsd };
  try {
    const deadline = new Promise<never>((_, reject) => setTimeout(() => reject(new Error("entitlement check timed out")), 2_500));
    let subs = await Promise.race([(db as never as { from: (t: string) => any }).from("subscriptions").select("plan,provider,interval,current_period_end,created_at").order("created_at", { ascending: false }).limit(10), deadline]);
    if (subs.error) subs = await (db as never as { from: (t: string) => any }).from("subscriptions").select("plan,current_period_end,created_at").order("created_at", { ascending: false }).limit(10);
    const rows = (subs.error ? [] : subs.data ?? []) as SubscriptionRow[];
    let profilePlan: string | null = null;
    const prof = await (db as never as { from: (t: string) => any }).from("profiles").select("plan").maybeSingle();
    if (!prof.error) profilePlan = prof.data?.plan ?? null;
    return reconcileUsageStatus(base, rows, profilePlan);
  } catch { return reconcileUsageStatus(base, [], null); }
});