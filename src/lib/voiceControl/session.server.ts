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
 * No minute quota exists anywhere in this flow: the server checks an
 * active subscription, validates preferences against the plan, records
 * an audit row, and only then mints the LiveKit token. Nothing is
 * decremented at start or end; session/end only closes the room and
 * marks the audit row ended (idempotent).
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

export async function startVoiceControlSession(request: Request, input: StartVoiceControlInput) {
  const { authenticate } = await import("@/lib/ceyo/auth.server");
  const auth = await authenticate(request).catch(() => null);
  if (!auth) return fail(401, "unauthorized", "Please sign in");

  const ent = rowToState(await getEntitlementRow(auth.userId));
  const gate = sessionGate(ent, new Date());
  // Extract<> casts: the repo tsconfig (strict: false) disables
  // discriminated-union narrowing, so variant fields need explicit types.
  if (!gate.ok) {
    const f = gate as Extract<SessionGate, { ok: false }>;
    return fail(f.status, f.code, f.message);
  }

  const languageHint = typeof input.languageHint === "string" ? input.languageHint.slice(0, 20) : "";
  const validated = validatePreferences(gate.plan, input.preferences, process.env, languageHint);
  if (!validated.ok) {
    const f = validated as Extract<PreferenceResult, { ok: false }>;
    return fail(f.status, f.code, f.message);
  }
  const preferences: VoicePreferences = validated.preferences;

  // Audit row BEFORE minting the token, so session/end can verify
  // ownership. If the SQL has not been applied this insert fails and the
  // endpoint fails closed (no token without a server-side record).
  const sessionId = crypto.randomUUID();
  const { error: insertError } = await db().from("voice_usage_sessions").insert({
    id: sessionId,
    user_id: auth.userId,
    plan: gate.plan,
    state: "active",
  });
  if (insertError) return fail(503, "usage_unavailable", "Voice Control is unavailable right now. Please try again.");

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
      // Technical per-call session cap only (same ceiling as every Ceyo
      // call); not a quota and never displayed as minutes.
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
