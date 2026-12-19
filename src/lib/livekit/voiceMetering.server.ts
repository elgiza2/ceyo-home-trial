/**
 * Voice-call usage metering: a finished call counts toward the SAME daily
 * allowance as chat (recordDailyTokens), priced per minute by model
 * (voiceRateForModel). Before this, the end report only wrote a
 * voice_call_sessions row — calls never moved the usage page at all.
 *
 * Idempotent across the two end reports (worker "end" + client follow-up):
 * the row's metadata.usageTokens is the already-charged total for the call;
 * a replay charges only the delta above it (usually 0, or the extra seconds
 * when the second report measured a longer call).
 */
import { estimateVoiceCostUsd, voiceUsageTokens } from "./session";

export type VoiceCallMeterInput = {
  callId: string; userId: string; botId: string;
  conversationId: string | null; groupId?: string | null;
  startedAt?: string | null; durationSeconds: number;
  turns?: number; ttsChars?: number; sttSeconds?: number;
  language: string; model?: string | null;
  usage?: unknown; source: string;
};

export async function recordVoiceCallUsage(db: any, input: VoiceCallMeterInput): Promise<{ minutes: number; estCostUsd: number; tokens: number; chargedTokens: number; recorded: boolean }> {
  const duration = Math.max(0, Math.round(input.durationSeconds || 0));
  const minutes = Math.round((duration / 60) * 100) / 100;
  const estCostUsd = estimateVoiceCostUsd(duration, input.model);
  const tokens = voiceUsageTokens(duration, input.model);
  let alreadyCharged = 0;
  let existingMeta: Record<string, unknown> = {};
  try {
    const { data: existing } = await db.from("voice_call_sessions")
      .select("duration_seconds,metadata").eq("id", input.callId).maybeSingle();
    if (existing) {
      existingMeta = (existing.metadata ?? {}) as Record<string, unknown>;
      const prev = Number(existingMeta.usageTokens);
      alreadyCharged = Number.isFinite(prev) && prev > 0 ? Math.floor(prev) : 0;
      // A shorter second report never un-charges or shrinks the row.
      if (Number(existing.duration_seconds) > duration && alreadyCharged >= tokens) {
        return { minutes, estCostUsd, tokens: alreadyCharged, chargedTokens: 0, recorded: true };
      }
    }
  } catch { /* metering table pending; charge below still counts usage */ }
  const chargedTokens = Math.max(0, tokens - alreadyCharged);
  const metadata = {
    ...existingMeta,
    ...(input.usage !== undefined ? { usage: input.usage ?? null } : {}),
    source: input.source,
    model: input.model || (typeof existingMeta.model === "string" ? existingMeta.model : null),
    usageTokens: Math.max(tokens, alreadyCharged),
  };
  let recorded = false;
  try {
    const { error } = await db.from("voice_call_sessions").upsert({
      id: input.callId, user_id: input.userId, bot_id: input.botId,
      conversation_id: input.conversationId, group_id: input.groupId ?? null,
      started_at: input.startedAt || null, ended_at: new Date().toISOString(),
      duration_seconds: duration, turns: input.turns ?? 0,
      tts_chars: input.ttsChars ?? 0, stt_seconds: Math.round(input.sttSeconds ?? duration),
      est_cost_usd: estCostUsd, language: input.language, metadata,
    }, { onConflict: "id" });
    recorded = !error;
    if (error) console.warn("[voice-metering] session row not recorded:", error.message);
  } catch (error) {
    console.warn("[voice-metering] session row failed; call unaffected", error);
  }
  if (chargedTokens > 0) {
    try {
      const { recordDailyTokens } = await import("@/lib/ceyo/usage.server");
      await recordDailyTokens(input.userId, chargedTokens);
    } catch (error) {
      // Roll the claim back so a later end report retries the charge
      // instead of the row claiming tokens that never landed.
      console.warn("[voice-metering] usage charge failed; will retry on next report", error);
      if (recorded) {
        await db.from("voice_call_sessions")
          .update({ metadata: { ...metadata, usageTokens: alreadyCharged } })
          .eq("id", input.callId).then(() => undefined, () => undefined);
      }
      return { minutes, estCostUsd, tokens, chargedTokens: 0, recorded };
    }
  }
  return { minutes, estCostUsd, tokens: Math.max(tokens, alreadyCharged), chargedTokens, recorded };
}
