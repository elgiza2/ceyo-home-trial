/**
 * Ceyo Voice Control — pure catalogue + decision logic (no project imports,
 * no I/O). Everything the client sends is untrusted: plan/price are only
 * ever read from this server catalogue, never from a request body.
 *
 * Pricing (owner decision, Dec 28 2026): Kashier only, NO minute quota.
 *   voice = $5/month  = phone control + basic voices/models
 *   pro   = $10/month = phone control + all voices/models + speaking
 *                       speed + priority (catalogue copy; see APPLY.md)
 * There is deliberately no monthly minute limit, no minute balance, and
 * nothing to decrement or display. The only duration bound is the
 * technical per-call session cap below (operational protection, the same
 * ceiling every Ceyo voice call already has) — it is not a quota and
 * must not be marketed as minutes. Cost exposure of unlimited calling is
 * documented in APPLY.md; it is an owner decision, not enforced here.
 */

export type VoiceControlPlanId = "voice" | "pro";
export type VoiceTier = "basic" | "pro";

export type VoiceControlPlan = {
  id: VoiceControlPlanId;
  usd: number;
  /** Higher rank wins when periods overlap (see SQL grant rules). */
  rank: number;
};

export const PLANS: readonly VoiceControlPlan[] = [
  { id: "voice", usd: 5, rank: 1 },
  { id: "pro", usd: 10, rank: 2 },
] as const;

export const PERIOD_DAYS = 30;
/**
 * Technical per-call session cap in seconds. Mirrors MAX_CALL_SECONDS in
 * src/lib/livekit/session.ts (30 * 60), the ceiling the worker already
 * enforces on every Ceyo call. Operational protection only — after it
 * the user simply starts a new call; it is never a balance.
 */
export const SESSION_CAP_SECONDS = 30 * 60;
export const SPEED = { min: 0.75, max: 1.25, default: 1 } as const;

export function isPlanId(value: unknown): value is VoiceControlPlanId {
  return value === "voice" || value === "pro";
}

export function planById(id: unknown): VoiceControlPlan | null {
  return PLANS.find((p) => p.id === id) ?? null;
}

/** Server catalogue price for a plan. Client-sent prices never reach here. */
export function priceForPlan(id: unknown): { plan: VoiceControlPlanId; usd: number } | null {
  const plan = planById(id);
  return plan ? { plan: plan.id, usd: plan.usd } : null;
}

export type VoiceControlVoice = {
  id: string;
  name: string;
  language: "ar" | "en";
  tier: VoiceTier;
};

/**
 * Voice catalogue. Ids are the Cartesia library ids already verified in
 * src/lib/livekit/catalogue.ts (NATIVE_VOICES); "Ceyo default" is
 * LIVEKIT_DEFAULT_VOICE_ID from src/lib/livekit/session.ts.
 * Basic tier = Maryam (ar) + Ceyo default (en) only; everything else is pro.
 */
export const DEFAULT_VOICE_ID = "a0e99841-438c-4a64-b679-ae501e7d6091"; // LIVEKIT_DEFAULT_VOICE_ID
export const DEFAULT_ARABIC_VOICE_ID = "9825cf5f-6aff-412a-80c5-bc58a8d55bc4"; // Maryam

export const VOICES: readonly VoiceControlVoice[] = [
  { id: DEFAULT_ARABIC_VOICE_ID, name: "Maryam", language: "ar", tier: "basic" },
  { id: "002622d8-19d0-4567-a16a-f99c7397c062", name: "Huda", language: "ar", tier: "pro" },
  { id: "fc923f89-1de5-4ddf-b93c-6da2ba63428a", name: "Nour", language: "ar", tier: "pro" },
  { id: "9cbad5f7-fbf6-4416-a22f-1ecc75ad40a2", name: "Youssef", language: "ar", tier: "pro" },
  { id: "e3087ad8-7018-4154-9a87-11577f916cd4", name: "Omar", language: "ar", tier: "pro" },
  { id: DEFAULT_VOICE_ID, name: "Ceyo default", language: "en", tier: "basic" },
  { id: "9626c31c-bec5-4cca-baa8-f8ba9e84c8bc", name: "Jacqueline", language: "en", tier: "pro" },
  { id: "a167e0f3-df7e-4d52-a9c3-f949145efdab", name: "Blake", language: "en", tier: "pro" },
  { id: "6f84f4b8-58a2-430c-8c79-688dad597532", name: "Warm narrator", language: "en", tier: "pro" },
] as const;

export function voiceById(id: unknown): VoiceControlVoice | null {
  return VOICES.find((v) => v.id === id) ?? null;
}

export type VoiceControlModel = { id: string; label: string; tier: VoiceTier };

export const MODEL_DEFAULT = "openai/gpt-live-1.1";
export const MODEL_FALLBACK = "openai/gpt-live-1";
export const MODEL_CANDIDATE = "openai/gpt-live-1.2";

/**
 * Model allowlist. gpt-live-1.2 is pro-tier AND only exists when the server
 * env CEYO_GPT_LIVE_MODEL enables it (same gate as duplexModelForEnv in
 * session.ts: LiveKit Inference must list it first). Never client-enabled.
 */
export function modelsForEnv(env: Record<string, string | undefined>): VoiceControlModel[] {
  const models: VoiceControlModel[] = [
    { id: MODEL_DEFAULT, label: "GPT-Live 1.1", tier: "basic" },
    { id: MODEL_FALLBACK, label: "GPT-Live 1", tier: "basic" },
  ];
  if ((env.CEYO_GPT_LIVE_MODEL || "").trim() === MODEL_CANDIDATE) {
    models.push({ id: MODEL_CANDIDATE, label: "GPT-Live 1.2", tier: "pro" });
  }
  return models;
}

export function clampSpeed(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return SPEED.default;
  return Math.min(SPEED.max, Math.max(SPEED.min, n));
}

export type VoicePreferences = { voiceId: string; model: string; speed: number };

export type PreferenceResult =
  | { ok: true; preferences: VoicePreferences }
  | { ok: false; status: number; code: string; message: string };

/**
 * Validate client preferences against the SERVER-known plan. Defaults:
 * Arabic hint -> Maryam, otherwise Ceyo default; model -> gpt-live-1.1.
 * Speaking speed is a pro feature: the basic plan always gets the default
 * speed (a requested value is ignored, not an error, so a client that
 * always sends the field still works); pro speed clamps to 0.75–1.25.
 */
export function validatePreferences(
  plan: VoiceControlPlanId,
  prefs: { voiceId?: unknown; model?: unknown; speed?: unknown } | null | undefined,
  env: Record<string, string | undefined>,
  languageHint?: string,
): PreferenceResult {
  const p = prefs ?? {};
  const arabic = (languageHint || "").toLowerCase().startsWith("ar");
  const voiceId = typeof p.voiceId === "string" && p.voiceId ? p.voiceId : arabic ? DEFAULT_ARABIC_VOICE_ID : DEFAULT_VOICE_ID;
  const voice = voiceById(voiceId);
  if (!voice) return { ok: false, status: 400, code: "voice_not_found", message: "Unknown voice" };
  if (voice.tier === "pro" && plan !== "pro") {
    return { ok: false, status: 403, code: "voice_not_in_plan", message: "This voice needs the Pro plan" };
  }
  const modelId = typeof p.model === "string" && p.model ? p.model : MODEL_DEFAULT;
  const model = modelsForEnv(env).find((m) => m.id === modelId);
  if (!model) return { ok: false, status: 400, code: "model_not_allowed", message: "This model is not available" };
  if (model.tier === "pro" && plan !== "pro") {
    return { ok: false, status: 403, code: "model_not_in_plan", message: "This model needs the Pro plan" };
  }
  return {
    ok: true,
    preferences: {
      voiceId: voice.id,
      model: model.id,
      speed: plan === "pro" ? clampSpeed(p.speed) : SPEED.default,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Entitlement state (mirrors voice_plan_entitlements row shape)       */
/* ------------------------------------------------------------------ */

export type EntitlementState = {
  plan: VoiceControlPlanId;
  status: string;
  periodStart: string | null;
  periodEnd: string | null;
} | null;

export function isEntitlementActive(ent: EntitlementState, now: Date): boolean {
  if (!ent || ent.status !== "active" || !ent.periodEnd) return false;
  return new Date(ent.periodEnd).getTime() > now.getTime();
}

export type SessionGate =
  | { ok: true; plan: VoiceControlPlanId; maxSeconds: number }
  | { ok: false; status: 402; code: "subscription_required"; message: string };

/**
 * Gate for POST /session: an active subscription is the whole check.
 * No balance is read or decremented; maxSeconds is the technical
 * per-call session cap only.
 */
export function sessionGate(ent: EntitlementState, now: Date): SessionGate {
  if (!isEntitlementActive(ent, now) || !ent) {
    return { ok: false, status: 402, code: "subscription_required", message: "Voice Control needs an active subscription" };
  }
  return { ok: true, plan: ent.plan, maxSeconds: SESSION_CAP_SECONDS };
}

/* ------------------------------------------------------------------ */
/* Checkout: client body can only name a plan                          */
/* ------------------------------------------------------------------ */

export type CheckoutDecision =
  | { ok: true; plan: VoiceControlPlanId; usd: number; amountEgp: number; currency: "EGP" }
  | { ok: false; status: 400; code: "invalid_plan"; message: string };

/**
 * Price a checkout from the server catalogue. Any price/amount/usd fields
 * in the client body are ignored by construction — they are never read.
 * `amountEgp` is computed by the server (usdToEgp) and passed in.
 */
export function decideCheckout(body: unknown, amountEgpForUsd: (usd: number) => number): CheckoutDecision {
  const plan = (body as { plan?: unknown } | null)?.plan;
  const priced = priceForPlan(plan);
  if (!priced) return { ok: false, status: 400, code: "invalid_plan", message: "Choose the voice or pro plan" };
  return {
    ok: true,
    plan: priced.plan,
    usd: priced.usd,
    amountEgp: amountEgpForUsd(priced.usd),
    currency: "EGP",
  };
}

/* ------------------------------------------------------------------ */
/* Webhook decision (pure mirror of webhook.server.ts + SQL grant)     */
/* ------------------------------------------------------------------ */

export type WebhookOrder = { id: string; amountEgp: number; currency: string; status: string } | null;

export type WebhookDecision =
  | { action: "reject"; status: 401 }
  | { action: "ignore"; status: 200; reason: string }
  | { action: "grant"; status: 200 }
  | { action: "mark_failed"; status: 200 }
  | { action: "keep_pending_review"; status: 200 };

/**
 * Decide what a Kashier webhook may do. Signature verification itself is
 * HMAC in webhook.server.ts (same pattern as handleKashierWebhook); this
 * pure function owns the policy: merchantOrderId+status must be pinned in
 * signatureKeys, only SUCCESS/PAID grants, amount/currency must match the
 * server-priced order exactly, mismatch stays pending for manual review
 * (never failed — that invites a second payment — and never granted).
 */
export function decideWebhook(input: {
  signatureValid: boolean;
  signedKeys: string[];
  status: string;
  amount: unknown;
  currency: unknown;
  order: WebhookOrder;
}): WebhookDecision {
  if (!input.signatureValid) return { action: "reject", status: 401 };
  if (!input.signedKeys.includes("merchantOrderId") || !input.signedKeys.includes("status")) {
    return { action: "reject", status: 401 };
  }
  if (!input.order) return { action: "ignore", status: 200, reason: "unknown order" };
  const status = input.status.toUpperCase();
  if (status === "SUCCESS" || status === "PAID") {
    if (Number(input.amount) !== Number(input.order.amountEgp) || String(input.currency ?? "").toUpperCase() !== input.order.currency) {
      return { action: "keep_pending_review", status: 200 };
    }
    return { action: "grant", status: 200 };
  }
  if (status === "FAILURE" || status === "FAILED" || status === "DECLINED" || status === "REJECT") {
    return { action: "mark_failed", status: 200 };
  }
  return { action: "ignore", status: 200, reason: `status ${status || "(empty)"}` };
}

/* ------------------------------------------------------------------ */
/* Pure simulation of the SQL grant RPC (tested; SQL is the truth)     */
/* ------------------------------------------------------------------ */

export type SimOrder = { id: string; plan: VoiceControlPlanId; status: "pending" | "paid" | "failed" };
export type SimState = {
  entitlement: EntitlementState;
  orders: SimOrder[];
};

/**
 * Mirror of voice_grant_entitlement: pending order -> paid once; a replay
 * returns granted=false and changes nothing (no double grant, no double
 * extension). Active period: extend period_end by 30 days from the
 * current period_end and keep the higher-rank plan for the whole active
 * period (a downgrade never strips already-paid pro time; it applies
 * from the next fresh period). Expired/none: fresh 30-day period.
 */
export function simulateGrant(state: SimState, orderId: string, now: Date): { state: SimState; granted: boolean } {
  const order = state.orders.find((o) => o.id === orderId);
  if (!order || order.status !== "pending") return { state, granted: false };
  const plan = planById(order.plan)!;
  const orders = state.orders.map((o) => (o.id === orderId ? { ...o, status: "paid" as const } : o));
  const ent = state.entitlement;
  let entitlement: EntitlementState;
  if (isEntitlementActive(ent, now) && ent && ent.periodEnd) {
    const current = planById(ent.plan)!;
    entitlement = {
      plan: plan.rank >= current.rank ? plan.id : ent.plan,
      status: "active",
      periodStart: ent.periodStart,
      periodEnd: new Date(new Date(ent.periodEnd).getTime() + PERIOD_DAYS * 86_400_000).toISOString(),
    };
  } else {
    entitlement = {
      plan: plan.id,
      status: "active",
      periodStart: now.toISOString(),
      periodEnd: new Date(now.getTime() + PERIOD_DAYS * 86_400_000).toISOString(),
    };
  }
  return { state: { ...state, orders, entitlement }, granted: true };
}

/** Entitlement wire payload fields (catalogue part), shared by routes/tests. */
export function cataloguePayload(env: Record<string, string | undefined>) {
  return {
    plans: PLANS.map((p) => ({ id: p.id, usd: p.usd })),
    voices: VOICES.map((v) => ({ id: v.id, name: v.name, language: v.language, tier: v.tier })),
    models: modelsForEnv(env),
    speed: { min: SPEED.min, max: SPEED.max, default: SPEED.default },
  };
}
