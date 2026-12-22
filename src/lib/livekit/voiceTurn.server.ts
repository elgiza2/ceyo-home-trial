/**
 * Signed voice-turn endpoint logic (Phase 4).
 *
 * The LiveKit worker posts each spoken turn here (HMAC-signed, see
 * voiceTurnSign.ts). The server verifies the dispatch identity against real
 * ownership, saves the user's words in the SAME conversation (background only), runs the
 * shared chat-turn builder (same bot/persona/memory/model chain/tools/
 * permissions/cards/background tasks as text chat), saves the reply with
 * its cards in that conversation, and streams back cleaned sentences for
 * the worker to speak. Call words are stored in the background (internal: true) for bot
 * memory and command execution, but never render as chat bubbles.
 *
 * Kinds: "turn" (NDJSON sentence stream), "greeting" (persist the ready-
 * made greeting), "task-poll" (bot task updates to speak/show mid-call),
 * "end" (call minutes + estimated cost metering, fail-soft).
 */
import { poolSecret } from "@/lib/keys/secrets.server";
import { z } from "zod";
import { disabledTools } from "@/lib/ceyo/botSkills";
import { normalizeChatHistory } from "@/lib/ceyo/chatHistory";
import { hasInteractiveHandoff } from "@/lib/ceyo/taskOutcome";
import { promiseTimeout } from "@/lib/ceyo/promiseTimeout";
import { redactSecrets } from "@/lib/secrets";
import {
  SpeechSentenceStream,
  approvalSpokenLine,
  cleanForSpeech,
  detailsInChatLine,
  splitSpeechSentences,
} from "./session";
import { deriveCallTurnKey, deterministicUuid, verifyVoiceTurnAny, VOICE_TURN_SIGNATURE_HEADER, VOICE_TURN_TIMESTAMP_HEADER } from "./voiceTurnSign";
import { parsePhoneCommand, shortPhoneReply } from "@/lib/ceyo/phoneFastPath";
import { isSensitivePhoneTask, voiceApprovalDecision } from "@/lib/ceyo/phoneSensitivity";
import { runPhoneTask } from "@/lib/ceyo/control.server";

const identity = {
  callId: z.string().uuid(),
  userId: z.string().uuid(),
  botId: z.string().uuid(),
  conversationId: z.string().uuid(),
  groupId: z.string().uuid().nullable().optional(),
  language: z.string().max(20).default("en"),
};
const bodySchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("turn"), ...identity, turnId: z.string().min(8).max(80), transcript: z.string().trim().min(1).max(4000), timeZone: z.string().max(64).optional() }),
  z.object({ kind: z.literal("greeting"), ...identity, text: z.string().trim().min(1).max(600) }),
  z.object({ kind: z.literal("store-turn"), ...identity, turnId: z.string().min(8).max(80), transcript: z.string().trim().min(1).max(4000), reply: z.string().trim().min(1).max(4000), execute: z.boolean().optional() }),
  z.object({ kind: z.literal("task-poll"), ...identity, since: z.string().max(40) }),
  z.object({
    kind: z.literal("end"), ...identity,
    startedAt: z.string().max(40).optional(),
    durationSeconds: z.number().min(0).max(4 * 3600),
    turns: z.number().int().min(0).max(1000).default(0),
    ttsChars: z.number().int().min(0).max(1_000_000).default(0),
    sttSeconds: z.number().min(0).max(4 * 3600).default(0),
    usage: z.unknown().optional(),
    model: z.string().max(80).optional(),
  }),
]);
export type VoiceTurnBody = z.infer<typeof bodySchema>;

/** Spoken cap per turn: beyond this the rest lives in chat (said out loud). */
export const MAX_SPOKEN_CHARS_PER_TURN = 240;
const TURN_DEADLINE_MS = 12 * 60_000;
const TURN_HARD_TIMEOUT_MS = 13 * 60_000;

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/**
 * Every legitimate copy of the signing secret. The worker signs with its
 * injected LIVEKIT_API_SECRET (LiveKit Cloud) or CEYO_VOICE_TURN_SECRET,
 * while this server may hold the same credentials in the Supabase pool, in
 * env, or both — and a pool row can shadow a different env value. Picking
 * only one copy caused live 401s on every turn, silently dropping calls to
 * the no-memory/no-tools fallback LLM (wrong name, refusals). Verify
 * against all copies instead; each is still a server-only secret.
 */
let secretsCache: { at: number; value: string[] } | null = null;
let secretsInFlight: Promise<string[]> | null = null;
async function signingSecrets(): Promise<string[]> {
  if (secretsCache && Date.now() - secretsCache.at < 30_000) return secretsCache.value;
  if (secretsInFlight) return secretsInFlight;
  secretsInFlight = (async () => {
    const { getLivekitCredentialsAsync, parseLivekitPoolValue } = await import("./credentials.server");
    const { getProviderKey } = await import("@/lib/keys/providerKey.server");
    const [explicitPool, livekitPool, creds, bundle] = await Promise.all([
      poolSecret("CEYO_VOICE_TURN_SECRET").catch(() => null),
      poolSecret("LIVEKIT_API_SECRET").catch(() => null),
      getLivekitCredentialsAsync().catch(() => null),
      getProviderKey("livekit").then((v) => parseLivekitPoolValue(v)?.apiSecret || "").catch(() => ""),
    ]);
    const value = [explicitPool, process.env.CEYO_VOICE_TURN_SECRET, livekitPool,
      process.env.LIVEKIT_API_SECRET, creds?.apiSecret, bundle]
      .map((v) => (v || "").trim()).filter(Boolean);
    if (value.length) secretsCache = { at: Date.now(), value };
    return value;
  })().finally(() => { secretsInFlight = null; });
  return secretsInFlight;
}

/** Verify identity against ownership. Returns conv row or an error response. */
const verifiedCache = new Map<string, { at: number; conv: any }>();
async function verifiedConversation(db: any, body: VoiceTurnBody) {
  const cacheKey = `${body.callId}:${body.userId}:${body.botId}:${body.conversationId}:${body.groupId || ""}`;
  const hit = verifiedCache.get(cacheKey);
  if (hit && Date.now() - hit.at < 5 * 60_000) return { conv: hit.conv };
  const { data: conv } = await db.from("conversations").select("id,bot_id,group_id")
    .eq("id", body.conversationId).eq("user_id", body.userId).maybeSingle();
  if (!conv) return { error: json({ error: "Conversation not found for this user" }, 403) };
  if (body.groupId && conv.group_id !== body.groupId) return { error: json({ error: "Group mismatch" }, 403) };
  if (conv.bot_id === body.botId) { verifiedCache.set(cacheKey, { at: Date.now(), conv }); return { conv }; }
  // Group call foundation: the speaking bot must be a member of the group.
  if (conv.group_id) {
    const { data: member } = await db.from("bot_group_members").select("bot_id")
      .eq("group_id", conv.group_id).eq("bot_id", body.botId).maybeSingle();
    const { data: grp } = await db.from("bot_groups").select("id,coordinator_id")
      .eq("id", conv.group_id).eq("owner_id", body.userId).maybeSingle();
    if (grp && (member || grp.coordinator_id === body.botId)) { verifiedCache.set(cacheKey, { at: Date.now(), conv }); return { conv }; }
  }
  return { error: json({ error: "Bot does not belong to this conversation" }, 403) };
}

export async function handleVoiceTurn(request: Request): Promise<Response> {
  const raw = await request.text().catch(() => "");
  const baseSecrets = await signingSecrets();
  if (!baseSecrets.length) return json({ error: "Voice turns are not configured" }, 503);
  // Per-call derived keys first: the worker signs with the key the dispatch
  // carried, derived from the dispatching server's LiveKit secret. Re-derive
  // from every base-secret copy held here; legacy raw-secret signing (old
  // worker) stays accepted during transition.
  let secrets = baseSecrets;
  try {
    const peek = JSON.parse(raw) as Record<string, unknown>;
    const callId = typeof peek.callId === "string" ? peek.callId : "";
    const userId = typeof peek.userId === "string" ? peek.userId : "";
    const conversationId = typeof peek.conversationId === "string" ? peek.conversationId : "";
    if (callId && userId && conversationId)
      secrets = [...baseSecrets.map((b) => deriveCallTurnKey(b, callId, userId, conversationId)), ...baseSecrets];
  } catch { /* invalid JSON handled after signature check */ }
  const ok = verifyVoiceTurnAny(secrets, raw, request.headers.get(VOICE_TURN_TIMESTAMP_HEADER), request.headers.get(VOICE_TURN_SIGNATURE_HEADER));
  if (!ok) {
    console.warn(`[voice-turn] bad signature (candidates=${new Set(secrets).size})`);
    return json({ error: "Bad signature" }, 401);
  }
  let parsedJson: unknown = null;
  try { parsedJson = JSON.parse(raw); } catch { /* handled below */ }
  const parsed = bodySchema.safeParse(parsedJson);
  if (!parsed.success) return json({ error: "Invalid voice turn" }, 400);
  const body = parsed.data;
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const verified = await verifiedConversation(db, body);
  if (verified.error) return verified.error;
  const conv = verified.conv;
  const origin = new URL(request.url).origin;

  if (body.kind === "greeting") {
    const id = deterministicUuid(`${body.callId}:greeting`);
    const { error } = await db.from("messages").upsert({
      id, conversation_id: conv.id, user_id: body.userId, bot_id: conv.bot_id,
      role: "assistant", content: body.text,
      metadata: { internal: true, voiceOrigin: "call", callId: body.callId, greeting: true },
    }, { onConflict: "id", ignoreDuplicates: true });
    if (error) return json({ error: "Could not save greeting" }, 500);
    await db.from("conversations").update({ updated_at: new Date().toISOString() }).eq("id", conv.id);
    return json({ ok: true, messageId: id });
  }

  if (body.kind === "store-turn") {
    // Inference-fallback turn (server turn unreachable/failed): the spoken
    // words and the fallback reply still land in the SAME conversation,
    // and the command is started as a background task so it executes
    // exactly like a typed chat command instead of dying as talk.
    // Instant phone access first (idempotent commandId): no saves,
    // replay check, approval lookup or background job in front of it.
    const storeCmd = parsePhoneCommand(body.transcript);
    if (storeCmd && !isSensitivePhoneTask(storeCmd.task)) {
      const r: any = await runPhoneTask(body.userId, storeCmd.task, 12_000,
        { source: "voice", commandId: deterministicUuid(`${body.turnId}:phone`) })
        .catch((e: any) => ({ error: String(e?.message || e) }));
      void db.from("messages").upsert([
        { id: deterministicUuid(`${body.turnId}:user`), conversation_id: conv.id, user_id: body.userId, bot_id: conv.bot_id,
          role: "user", content: body.transcript,
          metadata: { internal: true, voiceOrigin: "call", callId: body.callId, turnId: body.turnId, fallbackStored: true } },
        { id: deterministicUuid(`${body.turnId}:assistant`), conversation_id: conv.id, user_id: body.userId, bot_id: conv.bot_id,
          role: "assistant", content: body.reply,
          metadata: { internal: true, voiceOrigin: "call", callId: body.callId, turnId: body.turnId, fallbackStored: true } },
      ], { onConflict: "id", ignoreDuplicates: true }).then(()=>undefined,()=>undefined);
      return json({ ok: true, stored: true, commandStarted: true, executed: !r?.error && !r?.pending,
        spoken: shortPhoneReply(storeCmd.task, !r?.error && !r?.pending, body.language) });
    }
    const userId2 = deterministicUuid(`${body.turnId}:user`);
    const assistantId2 = deterministicUuid(`${body.turnId}:assistant`);
    const { data: already } = await db.from("messages").select("id,content").eq("id", assistantId2).maybeSingle();
    if (already?.content?.trim()) return json({ ok: true, stored: true, replay: true });
    await db.from("messages").upsert({
      id: userId2, conversation_id: conv.id, user_id: body.userId, bot_id: conv.bot_id,
      role: "user", content: body.transcript,
      metadata: { internal: true, voiceOrigin: "call", callId: body.callId, turnId: body.turnId, fallbackStored: true },
    }, { onConflict: "id", ignoreDuplicates: true });
    await db.from("messages").upsert({
      id: assistantId2, conversation_id: conv.id, user_id: body.userId, bot_id: conv.bot_id,
      role: "assistant", content: body.reply,
      metadata: { internal: true, voiceOrigin: "call", callId: body.callId, turnId: body.turnId, fallbackStored: true },
    }, { onConflict: "id", ignoreDuplicates: true });
    await db.from("conversations").update({ updated_at: new Date().toISOString() }).eq("id", conv.id);
    // Language-mess root fix (Dec 15 screenshot): GPT-Live direct small
    // talk ("هلا") was stored AND started as a background job, whose final
    // landed visibly in chat in Spanish/English with an invented name.
    // Direct conversation is store-only (execute:false from the worker);
    // greetings/small talk NEVER become jobs even from an old worker that
    // sends no flag. Only a real fallback command executes.
    try {
      const resolved = voiceApprovalDecision(body.transcript)
        ? await (await import("@/lib/ceyo/actionApproval.server")).resolveVoicePhoneApproval({ userId: body.userId, conversationId: conv.id, transcript: body.transcript, language: body.language })
        : null;
      if (resolved) return json({ ok: true, stored: true, commandStarted: false, voiceApproval: true, spoken: resolved.spoken });
    } catch { /* fall through to normal handling */ }
    const { isSmallTalk } = await import("@/lib/ceyo/orchestrator");
    const shouldExecute = body.execute !== false && !isSmallTalk(body.transcript);
    if (!shouldExecute) return json({ ok: true, stored: true, commandStarted: false });
    let started = false;
    try {
      const jobs = await import("@/lib/ceyo/backgroundJobs.server");
      if (await jobs.backgroundReady()) {
        const { loadChatTurnContext, VOICE_CALL_GUIDANCE } = await import("@/lib/ceyo/chatTurn.server");
        const ctx = await loadChatTurnContext(db, { userId: body.userId, conv, extraGuidance: VOICE_CALL_GUIDANCE });
        const job = await jobs.startLongTask({ origin, system: ctx.system, goal: body.transcript, userId: body.userId, conversationId: conv.id, botId: conv.bot_id, cursorAt: ctx.cursor, notifyCall: false });
        started = Boolean(job?.jobId);
      }
    } catch (error) { console.warn("[voice-turn] fallback command not started", error instanceof Error ? error.message.slice(0, 200) : String(error)); }
    if (!started) {
      // No background runner: queue the words so the chat queue executes
      // them on the next turn instead of losing the command.
      await db.from("messages").update({ metadata: { internal: true, voiceOrigin: "call", callId: body.callId, turnId: body.turnId, fallbackStored: true, queued: true } })
        .eq("id", userId2).eq("user_id", body.userId);
    }
    return json({ ok: true, stored: true, commandStarted: started });
  }

  if (body.kind === "task-poll") {
    const { data } = await db.from("messages").select("id,content,created_at,metadata")
      .eq("conversation_id", conv.id).eq("role", "assistant")
      .gt("created_at", body.since).order("created_at").limit(30);
    const updates = (data || [])
      .filter((m: any) => typeof m.metadata?.taskUpdate === "string" && m.content?.trim())
      .slice(-5)
      .map((m: any) => ({
        taskId: String(m.metadata.fromJob || m.id),
        kind: m.metadata.taskUpdate,
        text: String(m.content).slice(0, 600),
        speak: ["waiting", "failed", "completed", "cancelled"].includes(m.metadata.taskUpdate),
        at: m.created_at,
      }));
    // Cursor always advances to the last row read, even when none of the
    // first 30 were task updates — otherwise later updates never arrive.
    const cursor = data?.length ? data[data.length - 1].created_at : body.since;
    return json({ ok: true, updates, cursor });
  }

  if (body.kind === "end") {
    // Counts toward the daily allowance (per minute by model), idempotent
    // against the client follow-up report for the same call.
    const { recordVoiceCallUsage } = await import("./voiceMetering.server");
    const metered = await recordVoiceCallUsage(db, {
      callId: body.callId, userId: body.userId, botId: body.botId,
      conversationId: conv.id, groupId: conv.group_id,
      startedAt: body.startedAt || null, durationSeconds: body.durationSeconds,
      turns: body.turns, ttsChars: body.ttsChars, sttSeconds: body.sttSeconds,
      language: body.language, model: body.model ?? null,
      usage: body.usage ?? null, source: "worker",
    });
    return json({ ok: true, ...metered });
  }

  // ---- kind: turn (NDJSON sentence stream) ----
  const userMessageId = deterministicUuid(`${body.turnId}:user`);
  const assistantId = deterministicUuid(`${body.turnId}:assistant`);
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (obj: unknown) => { try { controller.enqueue(encoder.encode(`${JSON.stringify(obj)}\n`)); } catch { /* worker gone; turn still saves */ } };
      let spokenChars = 0;
      let spokenAny = false;
      // Phase 5 group call: sentences carry their speaker so the worker
      // speaks each member in its own voice, one at a time.
      let currentSpeaker = "";
      const speak = (sentence: string, speaker = currentSpeaker) => {
        const clean = cleanForSpeech(sentence);
        if (!clean || spokenChars >= MAX_SPOKEN_CHARS_PER_TURN) return;
        spokenChars += clean.length;
        spokenAny = true;
        send({ type: "sentence", text: clean, ...(speaker ? { speaker } : {}) });
      };
      // Short system lines (approval ask, details-in-chat, failure note)
      // must be heard even after the reply hit the spoken cap.
      const speakSystem = (sentence: string) => {
        const clean = cleanForSpeech(sentence);
        if (!clean) return;
        spokenAny = true;
        send({ type: "sentence", text: clean });
      };
      try {
        // INSTANT phone access: a clear phone command goes straight to
        // the phone — no other tool, no model, no context, no tool card /
        // dynamic, and no DB save/replay/approval check in front of it.
        // Deterministic commandId makes worker retries idempotent.
        const phoneCmd = parsePhoneCommand(body.transcript);
        if (phoneCmd && !isSensitivePhoneTask(phoneCmd.task)) {
          const saveUser = db.from("messages").upsert({
            id: userMessageId, conversation_id: conv.id, user_id: body.userId, bot_id: conv.bot_id,
            role: "user", content: body.transcript,
            metadata: { internal: true, voiceOrigin: "call", callId: body.callId, turnId: body.turnId },
          }, { onConflict: "id", ignoreDuplicates: true }).then(()=>undefined,()=>undefined);
          void saveUser;
          const r: any = await runPhoneTask(body.userId, phoneCmd.task, 12_000,
            { source: "voice", commandId: deterministicUuid(`${body.turnId}:phone`) })
            .catch((e: any) => ({ error: String(e?.message || e) }));
          // Never speak the raw runner/DB error (it leaked internals
          // like "db.from(...).is is not a function" out loud). Map the
          // known user-facing cases; everything else is a plain retry.
          const ar = body.language.startsWith("ar");
          const errText = String(r?.error || "");
          let spoken = r?.pending
            ? (ar ? "بعتها للتليفون، لسه ما ردش." : "Sent to your phone; no answer yet.")
            : r?.error
              ? (/No phone linked/i.test(errText)
                  ? (ar ? "تليفونك مش مربوط. افتح Ceyo Control واربطه الأول." : "Your phone is not linked. Open Ceyo Control and link it first.")
                  : /never types passwords/i.test(errText)
                    ? (ar ? "دي خطوة لازم تعملها بنفسك على التليفون." : "That step has to be done by you on the phone.")
                    : shortPhoneReply(phoneCmd.task, false, body.language))
              : shortPhoneReply(phoneCmd.task, true, body.language);
          if (phoneCmd.task === "read screen" && r?.result) spoken = String(r.result?.text || r.result).slice(0, 500);
          void db.from("messages").upsert({
            id: assistantId, conversation_id: conv.id, user_id: body.userId, bot_id: conv.bot_id,
            role: "assistant", content: spoken,
            metadata: { internal: true, voiceOrigin: "call", callId: body.callId, turnId: body.turnId, phoneFastPath: true, ...(r?.error ? { phoneError: redactSecrets(errText).text.slice(0, 200) } : {}) },
          }, { onConflict: "id", ignoreDuplicates: true }).then(()=>undefined,()=>undefined);
          speak(spoken);
          send({ type: "final", conversationId: conv.id, messageId: assistantId, fullText: spoken, waiting: false });
          controller.close();
          return;
        }
        // Idempotent replay check + saving the user's words in parallel
        // (both idempotent): neither waits on the other before the model.
        const [existingResult, userSaveResult] = await Promise.all([
          db.from("messages").select("id,content,metadata").eq("id", assistantId).eq("conversation_id", conv.id).maybeSingle(),
          db.from("messages").upsert({
            id: userMessageId, conversation_id: conv.id, user_id: body.userId, bot_id: conv.bot_id,
            role: "user", content: body.transcript,
            metadata: { internal: true, voiceOrigin: "call", callId: body.callId, turnId: body.turnId },
          }, { onConflict: "id", ignoreDuplicates: true }),
        ]);
        const { data: existing } = existingResult;
        if (existing?.content?.trim() && !(existing.metadata as any)?.in_progress) {
          for (const block of existing.content.split(/\n\n+/)) {
            const m = block.match(/^\[\[speaker:\s*([^\]]+)\]\]\s*/);
            const speaker = m ? m[1].trim() : "";
            for (const sentence of splitSpeechSentences(m ? block.slice(m[0].length) : block)) speak(sentence, speaker);
          }
          send({ type: "final", replay: true, conversationId: conv.id, messageId: assistantId, fullText: existing.content, waiting: false });
          controller.close();
          return;
        }
        if (userSaveResult.error) throw new Error(userSaveResult.error.message);
        // Spoken approve/deny for a sensitive phone step resolves it here,
        // by voice — no chat card, no model turn, no old-task restart.
        try {
          const resolved = voiceApprovalDecision(body.transcript)
            ? await (await import("@/lib/ceyo/actionApproval.server")).resolveVoicePhoneApproval({ userId: body.userId, conversationId: conv.id, transcript: body.transcript, language: body.language })
            : null;
          if (resolved) {
            await db.from("messages").upsert({
              id: assistantId, conversation_id: conv.id, user_id: body.userId, bot_id: conv.bot_id,
              role: "assistant", content: resolved.spoken,
              metadata: { internal: true, voiceOrigin: "call", callId: body.callId, turnId: body.turnId, voiceApproval: true },
            }, { onConflict: "id", ignoreDuplicates: true });
            speak(resolved.spoken);
            send({ type: "final", conversationId: conv.id, messageId: assistantId, fullText: resolved.spoken, waiting: false });
            controller.close();
            return;
          }
        } catch (e) { console.warn("[voice-turn] voice approval resolve failed", e instanceof Error ? e.message.slice(0, 200) : String(e)); }
        void db.from("conversations").update({ updated_at: new Date().toISOString() }).eq("id", conv.id).then(()=>undefined,()=>undefined);

        // Sensitive phone step: voice approval only, still no other tool.
        if (phoneCmd && isSensitivePhoneTask(phoneCmd.task)) {
          const { requestVoicePhoneApproval } = await import("@/lib/ceyo/actionApproval.server");
          await requestVoicePhoneApproval({ userId: body.userId, conversationId: conv.id, botId: conv.bot_id, task: phoneCmd.task });
          const spoken = body.language.startsWith("ar") ? "دي خطوة حساسة. قول وافق أنفذ، أو إلغاء." : "That's sensitive. Say approve to do it, or cancel.";
          void db.from("messages").upsert({
            id: assistantId, conversation_id: conv.id, user_id: body.userId, bot_id: conv.bot_id,
            role: "assistant", content: spoken,
            metadata: { internal: true, voiceOrigin: "call", callId: body.callId, turnId: body.turnId, phoneFastPath: true },
          }, { onConflict: "id", ignoreDuplicates: true }).then(()=>undefined,()=>undefined);
          speak(spoken);
          send({ type: "final", conversationId: conv.id, messageId: assistantId, fullText: spoken, waiting: false });
          controller.close();
          return;
        }
        const { loadChatTurnContext, buildChatTools, registerChatTurnTask, runGroupChatTurn, finalizeChatTurn, VOICE_CALL_GUIDANCE, MemoryUnavailableError } =
          await import("@/lib/ceyo/chatTurn.server");
        let ctx: Awaited<ReturnType<typeof loadChatTurnContext>>;
        try {
          ctx = await loadChatTurnContext(db, { userId: body.userId, conv, timeZone: body.timeZone, extraGuidance: VOICE_CALL_GUIDANCE });
        } catch (error) {
          if (error instanceof MemoryUnavailableError) {
            const line = body.language.startsWith("ar") ? "معلش، مش قادر أوصل لذاكرتي دلوقتي. كلامك اتسجل عندي، جرّب تاني بعد شوية." : "Sorry, I can't reach my memory right now. Your words are saved with me — try again in a bit.";
            speak(line);
            send({ type: "final", conversationId: conv.id, messageId: null, fullText: "", waiting: false, error: "memory_unavailable" });
            controller.close();
            return;
          }
          throw error;
        }
        if (ctx.alreadyRunning) {
          // A reply is already running in this chat: mark the spoken words
          // queued so that run's steering poll folds them into the work in
          // progress (and consumes them) instead of starting a second brain.
          await db.from("messages").update({ metadata: { internal: true, voiceOrigin: "call", callId: body.callId, turnId: body.turnId, queued: true } })
            .eq("id", userMessageId).eq("user_id", body.userId);
          // Reply always: silence after a command reads as broken. One
          // short line; the words still steer the running work.
          speak(body.language.startsWith("ar") ? "شغال على اللي قبله، قولها تاني لما أخلص." : "Still on the previous one; say it again when I finish.");
          send({ type: "final", conversationId: conv.id, messageId: null, fullText: "", waiting: true });
          controller.close();
          return;
        }

        const { runAgentLoop } = await import("@/lib/ceyo/agentLoop.server");
        // Off the critical path: only needed at finalize, fetched in parallel.
        const appMetadataPromise = db.auth.admin.getUserById(body.userId)
          .then(({ data: me }) => (me?.user?.app_metadata ?? {}) as Record<string, unknown>)
          .catch(() => ({} as Record<string, unknown>));

        const runCtl = new AbortController();
        const startedAt = new Date().toISOString();
        const checkStop = async () => {
          const { data: c } = await db.from("conversations").select("stop_requested_at").eq("id", conv.id).maybeSingle();
          const at = (c as { stop_requested_at?: string | null } | null)?.stop_requested_at;
          if (at && at > startedAt) runCtl.abort();
        };
        let lastSeen = ctx.cursor;
        const poll = async () => {
          // Stop check + steer read together (independent; runs between tools).
          const [, polled] = await Promise.all([
            promiseTimeout(checkStop(), 10_000, "stop check timed out").catch(() => undefined),
            promiseTimeout(
              (async () => db.from("messages").select("id,content,created_at,metadata").eq("conversation_id", conv.id).eq("role", "user").gt("created_at", lastSeen).order("created_at").limit(50))(),
              20_000, "steering check timed out",
            ).catch((e) => (/timed out/.test((e as Error)?.message || "") ? null : Promise.reject(e))),
          ]);
          if (!polled) return [];
          const { data, error } = polled;
          if (error) throw new Error(error.message);
          if (data?.length) lastSeen = data[data.length - 1].created_at;
          // Steering (item 2), same as text chat: words sent/typed while
          // work runs (marked queued:true) steer the running work, and
          // are consumed so the queue loop does not answer them again.
          const steerTexts: string[] = [];
          for (const message of data || []) {
            const metadata = message.metadata as Record<string, unknown> | null;
            if (metadata?.queued === true) {
              const consumed = await promiseTimeout(
                (async () => db.from("messages").update({ metadata: { ...metadata, queued: false, steered: true } as never }).eq("id", message.id).eq("user_id", body.userId))(),
                10_000, "steer consume timed out",
              ).catch(() => null);
              if (!consumed || consumed.error) console.warn("[voice-turn] could not mark steered message consumed; queue loop may re-answer it", message.id);
            }
            if (metadata?.deleted_at) continue;
            steerTexts.push(message.content);
          }
          return steerTexts;
        };

        let turnHistory = ctx.history;
        let turnCursor = ctx.cursor;
        let finalText = "";
        let finalWaiting = false;
        let finalMessageId: string | null = null;

        for (let turn = 0; turn < 3; turn++) {
          const rid = turn === 0 ? assistantId : crypto.randomUUID();
          finalMessageId = rid;
          const events: any[] = [];
          const sentences = new SpeechSentenceStream();
          const emit = (e: any) => {
            if (e.type !== "agent.reasoning") events.push(e);
            if (e.type === "agent.message" && Array.isArray(e.parts)) {
              for (const part of e.parts) {
                // Verification drafts are never spoken (Phase 1 rule).
                if (typeof part?.stream_id === "string" && part.stream_id.endsWith("-verify-draft")) continue;
                if (typeof part?.text === "string") {
                  const marker = part.text.match(/\[\[speaker:\s*([^\]]+)\]\]/);
                  if (marker) currentSpeaker = marker[1].trim();
                  for (const sentence of sentences.push(part.text)) speak(sentence);
                }
              }
            }
          };
          await db.from("messages").upsert({
            id: rid, conversation_id: conv.id, user_id: body.userId, bot_id: conv.bot_id,
            role: "assistant", content: "",
            metadata: { in_progress: true, heartbeat: new Date().toISOString(), transcript: [], internal: true, voiceOrigin: "call", callId: body.callId, turnId: body.turnId },
          }, { onConflict: "id", ignoreDuplicates: true });
          const heartbeat = setInterval(() => {
            void db.from("messages").update({ metadata: { in_progress: true, heartbeat: new Date().toISOString(), transcript: events, internal: true, voiceOrigin: "call", callId: body.callId, turnId: body.turnId } })
              .eq("id", rid).eq("user_id", body.userId).contains("metadata", { in_progress: true })
              .then(() => undefined, () => undefined);
            void checkStop().catch(() => undefined);
          }, 5000);
          const turnUserText = (() => {
            const last = [...turnHistory].reverse().find((m) => m.role === "user") as { content?: unknown } | undefined;
            return typeof last?.content === "string" ? last.content : body.transcript;
          })();
          const { registry, control, trackedTask } = await registerChatTurnTask({
            db, userId: body.userId, conv, turnUserText, turnCursor, origin, source: "voice",
          });
          const turnSystem = ctx.system + (control.note ? `\n${control.note}` : "");
          let timedOut = false;
          const runWithTimeout = <T>(run: Promise<T>): Promise<T> => {
            let timer: ReturnType<typeof setTimeout> | undefined;
            const timeout = new Promise<never>((_, reject) => {
              timer = setTimeout(() => { timedOut = true; runCtl.abort(); reject(new Error("The task hit the time limit before finishing.")); }, TURN_HARD_TIMEOUT_MS);
            });
            return Promise.race([run, timeout]).finally(() => clearTimeout(timer));
          };
          try {
            const tools = await buildChatTools({
              db, userId: body.userId, conv, bot: ctx.bot, primary: ctx.primary, emit,
              signal: runCtl.signal, poll, origin,
              ...(body.timeZone ? { timeZone: body.timeZone } : {}),
              turnSystem, turnCursor, source: "voice",
            });
            let text: string;
            let turnProvider: { provider: string; model: string } | undefined;
            let memberProviders: { bot_id: string; provider: string; model: string }[] = [];
            if (conv.group_id) {
              const group = await runGroupChatTurn({
                db, userId: body.userId, conv, ctx, rid, turnHistory, emit,
                signal: runCtl.signal, poll, checkStop, origin,
                ...(body.timeZone ? { timeZone: body.timeZone } : {}),
                controlNote: control.note, runWithTimeout,
                deadlineMs: TURN_DEADLINE_MS, maxSteps: 12, source: "voice",
              });
              text = group.text;
              turnProvider = group.turnProvider;
              memberProviders = group.memberProviders;
            } else {
              text = await runWithTimeout(runAgentLoop(turnSystem, turnHistory, emit, runCtl.signal, poll, {
                usageOwner: body.userId, botId: conv.bot_id, conversationId: conv.id,
                disabledTools: disabledTools(ctx.bot?.look), deadlineMs: TURN_DEADLINE_MS,
                chatModel: true, extras: tools, maxSteps: 12, planDb: db,
                contextCheckpoint: ctx.contextCheckpoint,
                onProvider: (info) => { turnProvider = info; },
              }));
            }
            for (const s of sentences.flush()) speak(s);
            if (!text.trim() && !hasInteractiveHandoff(events)) throw new Error("No answer was completed. Please try again.");
            clearInterval(heartbeat);
            const done = await finalizeChatTurn({
              db, userId: body.userId, conv, bot: ctx.bot, rid, text, events,
              turnProvider, memberProviders, registry, trackedTask, turnHistory,
              appMetadata: await appMetadataPromise, notify: false,
              extraMetadata: { internal: true, voiceOrigin: "call", callId: body.callId, turnId: body.turnId },
            });
            finalText = text.trim();
            finalWaiting = done.waiting;
            if (done.waiting && done.waitingDetail === "approval") speakSystem(body.language.startsWith("ar") ? "قول وافق أنفذ، أو إلغاء." : "Say approve to do it, or cancel.");
            else if (!spokenAny) {
              for (const block of text.split(/\n\n+/)) {
                const m = block.match(/^\[\[speaker:\s*([^\]]+)\]\]\s*/);
                for (const sentence of splitSpeechSentences(m ? block.slice(m[0].length) : block)) speak(sentence, m ? m[1].trim() : "");
              }
            }
            const hasCards = events.some((e) => e.type.startsWith("agent.tool"));
            if (hasCards && spokenChars >= MAX_SPOKEN_CHARS_PER_TURN) speakSystem(detailsInChatLine(body.language));
          } catch (error) {
            clearInterval(heartbeat);
            const arabic = /[؀-ۿ]/.test(body.transcript) || body.language.startsWith("ar");
            const note = timedOut
              ? (arabic ? "المهمة خدت وقت طويل أوي ووقفت قبل ما تخلص. تقدمك محفوظ عندي — قول «كمل» وهكمل." : "That took too long and stopped before finishing. Progress is saved with me — say continue and I'll pick it up.")
              : (arabic ? "حصلت مشكلة عندي ومقدرتش أكمل الرد ده. كلامك محفوظ عندي، جرّب تاني." : "Something went wrong and I couldn't finish that. Your words are saved with me — please try again.");
            console.error("[voice-turn] turn failed:", error instanceof Error ? error.message.slice(0, 300) : String(error));
            await db.from("messages").upsert({
              id: rid, conversation_id: conv.id, user_id: body.userId, bot_id: conv.bot_id,
              role: "assistant", content: note,
              metadata: { incomplete: true, transcript: events, internal: true, voiceOrigin: "call", callId: body.callId, turnId: body.turnId },
            }, { onConflict: "id" }).then(() => undefined, () => undefined);
            if (registry && trackedTask.registered) {
              const { toolLedgerFromEvents } = await import("@/lib/ceyo/taskReliability");
              await registry.updateTrackedTask(db, trackedTask, {
                status: "failed", error: "voice turn failed", result: note,
                toolLog: toolLedgerFromEvents(events as never),
                progress: { phase: "failed", finishedAt: new Date().toISOString() },
              }).catch(() => false);
            }
            if (!spokenAny) speakSystem(note);
            finalText = note;
            break;
          }
          // Messages typed (or queued spoken words) during the turn get
          // their own answer in order, exactly like the chat queue.
          const { data: waiting } = await db.from("messages").select("id").eq("conversation_id", conv.id)
            .eq("role", "user").gt("created_at", turnCursor).contains("metadata", { queued: true }).limit(1);
          if (!waiting?.length) break;
          const { data: fresh } = await db.from("messages").select("role,content,created_at,metadata")
            .eq("conversation_id", conv.id).order("created_at", { ascending: false }).limit(80);
          turnHistory = normalizeChatHistory(fresh || [], { speakerLabels: Boolean(conv.group_id) });
          turnCursor = fresh?.[0]?.created_at || turnCursor;
          lastSeen = turnCursor > lastSeen ? turnCursor : lastSeen;
        }
        send({
          type: "final", conversationId: conv.id, messageId: finalMessageId,
          fullText: redactSecrets(finalText).text, waiting: finalWaiting,
        });
      } catch (error) {
        console.error("[voice-turn] failed:", error instanceof Error ? error.message.slice(0, 300) : String(error));
        const line = body.language.startsWith("ar") ? "معلش، حصلت مشكلة. جرّب تقول تاني." : "Sorry, something went wrong. Please say that again.";
        if (!spokenAny) send({ type: "sentence", text: line });
        send({ type: "final", conversationId: conv.id, messageId: null, fullText: "", waiting: false, error: "turn_failed" });
      } finally {
        try { controller.close(); } catch { /* already closed */ }
      }
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store" } });
}
