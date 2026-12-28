/**
 * Server-only Voice Control session start/end.
 *
 * REQUIRES patches/voiceSession.patch to be applied first: it adds the
 * optional `sessionId` + `voiceControl` input to startVoiceSession
 * (src/lib/livekit/voiceSession.server.ts), carries the validated
 * preferences in dispatch metadata, caps the per-call session length,
 * and skips the Ceyo chat-usage gate for voice-control calls (the paid
 * subscription is the gate).
 *
 * Paid plans have no minute quota anywhere in this flow. Users without
 * an active paid subscription are served on the free plan: the server
 * atomically claims one of today's 3 free calls in SQL
 * (voice_claim_free_call, advisory-locked per user) and caps the call at
 * 2 minutes before any LiveKit token is minted, so the app cannot
 * self-activate or exceed the limit. Session/end only closes the room
 * and marks the audit row ended (idempotent).
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { getEntitlementRow, rowToState } from "./entitlement.server";
import {
  sessionGate,
  validatePreferences,
  type PreferenceResult,
  type SessionGate,
  type VoicePreferences,
} from "./plans";

const db = () => supabaseAdmin as any;

export type VoiceControlFailure = { ok: false; status: number; code: string; message: string };
const fail = (status: number, code: string, message: string): VoiceControlFailure => ({ ok: false, status, code, message });

export type StartVoiceControlInput = {
  client?: { platform?: unknown; appVersion?: unknown };
  languageHint?: unknown;
  preferences?: { voiceId?: unknown; model?: unknown; speed?: unknown };
};

/**
 * A brand-new Taply/Voice-Control user has no Ceyo primary bot yet, and
 * startVoiceSession refuses with 409 primary_bot_missing — after the
 * free-call claim, so the failed attempt also burned one of the 3 daily
 * free calls. Ensure the primary bot BEFORE any claim/audit row: reuse
 * an owned bot when one exists, otherwise create the default bot (same
 * shape as the Telegram auto-account path) and point the profile at it.
 * Race-safe: the profile update only lands while primary_bot_id is
 * still null; a concurrent winner is re-read and used. Returns false
 * only when the bot truly could not be ensured (caller fails closed
 * before claiming, so no free call is burned).
 */
async function ensurePrimaryBot(userId: string): Promise<boolean> {
  const { data: profile } = await db()
    .from("profiles").select("primary_bot_id").eq("id", userId).maybeSingle();
  if (profile?.primary_bot_id) {
    const { data: bot } = await db()
      .from("bots").select("id").eq("id", profile.primary_bot_id).eq("owner_id", userId).maybeSingle();
    if (bot) return true;
    // Dangling primary_bot_id: fall through and repair it below.
  }
  const { data: owned } = await db()
    .from("bots").select("id").eq("owner_id", userId)
    .order("created_at", { ascending: true }).limit(1);
  let botId = owned?.[0]?.id as string | undefined;
  if (!botId) {
    const { data: created, error } = await db()
      .from("bots")
      .insert({ owner_id: userId, name: "Ceyo", instructions: "", look: {} })
      .select("id").single();
    if (error || !created?.id) return false;
    botId = created.id as string;
  }
  if (!profile) {
    const { error } = await db().from("profiles")
      .upsert({ id: userId, primary_bot_id: botId }, { onConflict: "id" });
    if (error) return false;
    return true;
  }
  const { data: updated } = await db().from("profiles")
    .update({ primary_bot_id: botId })
    .eq("id", userId)
    .or(`primary_bot_id.is.null,primary_bot_id.eq.${profile.primary_bot_id ?? "00000000-0000-0000-0000-000000000000"}`)
    .select("primary_bot_id");
  if (updated?.length) return true;
  // Lost a race: another request set a primary bot first — use theirs.
  const { data: after } = await db()
    .from("profiles").select("primary_bot_id").eq("id", userId).maybeSingle();
  return Boolean(after?.primary_bot_id);
}

export async function startVoiceControlSession(request: Request, input: StartVoiceControlInput) {
  const { authenticate } = await import("@/lib/ceyo/auth.server");
  const auth = await authenticate(request).catch(() => null);
  if (!auth) return fail(401, "unauthorized", "Please sign in");

  const ent = rowToState(await getEntitlementRow(auth.userId));
  // Read-side gate (paid vs free + cap). For free users the authoritative
  // daily-limit check is the atomic claim below, not this read.
  const gate = sessionGate(ent, new Date(), 0);
  // Extract<> casts: the repo tsconfig (strict: false) disables
  // discriminated-union narrowing, so variant fields need explicit types.
  if (!gate.ok) {
    const f = gate as Extract<SessionGate, { ok: false }>;
    return fail(f.status, f.code, f.message);
  }

  // Before ANY free-call claim or audit row (see ensurePrimaryBot):
  // a new user without a primary bot must not 409 or burn a free call.
  if (!(await ensurePrimaryBot(auth.userId))) {
    return fail(503, "usage_unavailable", "Voice Control is unavailable right now. Please try again.");
  }

  const languageHint = typeof input.languageHint === "string" ? input.languageHint.slice(0, 20) : "";
  const validated = validatePreferences(gate.plan, input.preferences, process.env, languageHint);
  if (!validated.ok) {
    const f = validated as Extract<PreferenceResult, { ok: false }>;
    return fail(f.status, f.code, f.message);
  }
  const preferences: VoicePreferences = validated.preferences;

  // Server-side record BEFORE minting the token, so session/end can
  // verify ownership. Free users atomically claim one of today's calls
  // (voice_claim_free_call inserts the audit row under a per-user lock;
  // over-limit claims insert nothing). Paid users get a plain audit row.
  // If the SQL has not been applied this fails closed (no token without
  // a server-side record).
  const sessionId = crypto.randomUUID();
  let freeCallsRemainingToday: number | null = null;
  if (gate.plan === "free") {
    const { data: claim, error: claimError } = await db().rpc("voice_claim_free_call", {
      p_user: auth.userId,
      p_session: sessionId,
    });
    if (claimError) return fail(503, "usage_unavailable", "Voice Control is unavailable right now. Please try again.");
    const row = Array.isArray(claim) ? claim[0] : claim;
    if (!row?.allowed) {
      return fail(
        429,
        "free_limit_reached",
        "You used your 3 free calls today. Upgrade to Voice ($5/month) for unlimited calls.",
      );
    }
    freeCallsRemainingToday = typeof row.remaining === "number" ? row.remaining : null;
  } else {
    const { error: insertError } = await db().from("voice_usage_sessions").insert({
      id: sessionId,
      user_id: auth.userId,
      plan: gate.plan,
      state: "active",
    });
    if (insertError) return fail(503, "usage_unavailable", "Voice Control is unavailable right now. Please try again.");
  }

  const { startVoiceSession } = await import("@/lib/livekit/voiceSession.server");
  const result = await startVoiceSession(request, {
    languageHint: languageHint || undefined,
    // Added by patches/voiceSession.patch:
    sessionId,
    voiceControl: {
      voiceId: preferences.voiceId,
      ttsModel: "cartesia/sonic-3.6",
      model: preferences.model,
      speed: preferences.speed,
      // Paid: technical per-call cap. Free: 2-minute free-plan cap.
      maxSeconds: gate.maxSeconds,
      plan: gate.plan,
    },
  } as Parameters<typeof startVoiceSession>[1]);

  if (!result.ok) {
    await db()
      .from("voice_usage_sessions")
      .update({ state: "failed", ended_at: new Date().toISOString() })
      .eq("id", sessionId)
      .eq("state", "active")
      .then(() => null, () => null);
    const f = result as { status: number; code: string; message: string };
    return fail(f.status, f.code, f.message);
  }

  return {
    ok: true as const,
    sessionId: result.sessionId,
    room: result.room,
    token: result.token,
    livekitUrl: result.livekitUrl,
    expiresAt: result.expiresAt,
    maxSeconds: gate.maxSeconds,
    bot: result.bot,
    language: result.language,
    plan: gate.plan,
    preferences,
    freeCallsRemainingToday,
  };
}

export type EndVoiceControlInput = {
  sessionId: string;
  room: string;
  state: "ended" | "failed" | "interrupted";
  durationSeconds?: number;
};

export async function endVoiceControlSession(request: Request, input: EndVoiceControlInput) {
  const { authenticate } = await import("@/lib/ceyo/auth.server");
  const auth = await authenticate(request).catch(() => null);
  if (!auth) return fail(401, "unauthorized", "Please sign in");

  const { data: session } = await db()
    .from("voice_usage_sessions")
    .select("id,user_id,state")
    .eq("id", input.sessionId)
    .maybeSingle();
  if (!session || session.user_id !== auth.userId) {
    return fail(404, "session_not_found", "This voice session was not found");
  }

  // Mark ended exactly once (replays keep the first ended_at and change
  // nothing), then close the room. durationSeconds is accepted for wire
  // compatibility and ignored — nothing is charged or decremented.
  await db()
    .from("voice_usage_sessions")
    .update({ state: input.state, ended_at: new Date().toISOString() })
    .eq("id", input.sessionId)
    .eq("state", "active")
    .then(() => null, () => null);

  const { endVoiceSession } = await import("@/lib/livekit/voiceSession.server");
  const ended = await endVoiceSession(request, {
    sessionId: input.sessionId,
    room: input.room,
    state: input.state,
    durationSeconds: input.durationSeconds,
  });
  const roomClosed = ended.ok ? ended.roomClosed : false;

  return {
    ok: true as const,
    sessionId: input.sessionId,
    state: input.state,
    roomClosed,
  };
}
