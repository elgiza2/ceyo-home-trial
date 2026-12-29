/**
 * LiveKit voice agent worker: `ceyo-voice-agent` (Phase 4).
 *
 * Long-running process — run with `bun run agent:livekit` (Node >= 22.6,
 * erasable TS only, no build step), or deploy as a LiveKit Cloud managed
 * agent (`lk agent deploy`, see docs/livekit-voice-migration.md).
 *
 * Flow: the token endpoint embeds a server-verified identity in the agent
 * dispatch (user/bot/conversation/group/call ids — never persona text).
 * This worker builds an AgentSession on LiveKit Inference (STT/TTS, no
 * per-provider keys), speaks a ready-made greeting instantly (`session.say`,
 * no LLM), and for every user turn posts the transcript to the signed
 * /api/voice-turn endpoint, which saves it in the same chat conversation
 * and runs the shared chat-turn builder (same bot, memory, model chain,
 * tools, permissions, cards, background tasks). Cleaned sentences stream
 * back and are spoken as they arrive; the full reply with cards stays in
 * the chat. Barge-in aborts the in-flight turn request and the speech.
 *
 * Fallback honesty: if the turn endpoint is not configured/reachable
 * (no identity/turnUrl in dispatch, no signing secret, HTTP failure before
 * any sentence), the session falls back to the LiveKit Inference LLM with
 * instructions that plainly say tools/chat are unavailable on this call —
 * it never pretends to have done work.
 *
 * Signing secret: CEYO_VOICE_TURN_SECRET when set, else derived from
 * LIVEKIT_API_SECRET (managed agents receive LIVEKIT_* automatically), so
 * no new secret is required. Set CEYO_VOICE_TURN_SECRET on BOTH the app
 * server and the worker (`lk agent secret`) only to rotate independently.
 *
 * Metering: on close the worker posts duration/turns/TTS chars/STT seconds
 * + session usage summaries to the turn endpoint (kind "end"); the server
 * records minutes + estimated cost. A max-duration timer says goodbye and
 * hangs up at the dispatch's maxSeconds.
 */
import { fileURLToPath } from "node:url";
import {
  ServerOptions,
  cli,
  defineAgent,
  inference,
  llm,
  stt,
  tts,
  voice,
  type JobContext,
} from "@livekit/agents";
import {
  LIVEKIT_AGENT_NAME,
  duplexModelForEnv,
  LIVEKIT_LLM_FALLBACK_MODEL,
  LIVEKIT_LLM_MODEL,
  STT_FALLBACK_LANGUAGES,
  sttLanguageFor,
  LIVEKIT_STT_MODEL,
  LIVEKIT_TTS_FALLBACK_MODEL,
  SpeechSentenceStream,
  buildCallInstructions,
  buildLiveInstructions,
  realCallReason,
  wantsHangup,
  isRecentDuplicate,
  chatMessageText,
  cleanForSpeech,
  createSpeakerQueue,
  hasCallIdentity,
  parseDispatchMetadata,
  type LivekitCallMetadata,
} from "./session";
import { voiceTurnHeaders, voiceTurnSecret } from "./voiceTurnSign";
import { looksLikePhoneCommand } from "../ceyo/phoneFastPath";
import { PHONE_CONTROL_INSTRUCTIONS, isVoiceControlMetadata } from "./phoneControl";
import { attachPhoneControl } from "./phoneControlTool";

/** Reply-always guard: a clear phone command must never end in silence
 * because the duplex model neither delegated nor spoke. */
export const PHONE_WATCHDOG_MS = 0; // execute immediately, never wait
export function isPhoneWatchdogCommand(text: string): boolean {
  // Broad on purpose (reply-always); execution stays strict
  // server-side via parsePhoneCommand.
  return looksLikePhoneCommand(text || "");
}

const TURN_TOPIC = "ceyo-turns";

/**
 * Phase 2 task-update packet: published on TASK_UPDATE_TOPIC during a call;
 * the client shows it in chat and important kinds are also spoken briefly.
 * The same text already landed in the chat server-side.
 */
export const TASK_UPDATE_TOPIC = "ceyo-task-updates";
export function taskUpdatePacket(update: { taskId: string; kind: string; text: string; speak: boolean }): Uint8Array {
  return new TextEncoder().encode(JSON.stringify({ type: "ceyo.task_update", ...update }));
}
export async function publishTaskUpdate(
  room: { localParticipant: { publishData: (payload: Uint8Array, opts: { reliable: boolean; topic: string }) => Promise<unknown> } },
  update: { taskId: string; kind: string; text: string; speak: boolean },
): Promise<boolean> {
  try {
    await room.localParticipant.publishData(taskUpdatePacket(update), { reliable: true, topic: TASK_UPDATE_TOPIC });
    return true;
  } catch {
    return false;
  }
}

/** Last user transcript in a LiveKit chat context (the turn to answer). */
export function lastUserText(chatCtx: { items: readonly unknown[] }): string {
  let text = "";
  for (const item of chatCtx.items ?? []) {
    if (!item || typeof item !== "object") continue;
    const msg = item as { type?: unknown; role?: unknown; textContent?: unknown };
    if (msg.type !== "message" || msg.role !== "user") continue;
    const t = typeof msg.textContent === "string" ? msg.textContent.trim() : "";
    if (t) text = t;
  }
  return text;
}

export type TurnPoster = (input: {
  meta: LivekitCallMetadata;
  turnId: string;
  transcript: string;
  signal: AbortSignal;
  onSentence: (sentence: string, speaker?: string) => void;
}) => Promise<{ fullText: string; waiting: boolean }>;

/**
 * POST one spoken turn to the signed endpoint and stream its sentences.
 * Throws when nothing was spoken yet (so the Inference fallback can answer
 * honestly); after the first sentence, a stream failure ends the turn
 * quietly — the full reply is already saved in chat server-side.
 */
export const postVoiceTurn: TurnPoster = async ({ meta, turnId, transcript, signal, onSentence }) => {
  const secret = meta.turnKey || voiceTurnSecret();
  if (!meta.turnUrl || !secret) throw new Error("voice turn endpoint not configured");
  const body = JSON.stringify({
    kind: "turn",
    callId: meta.callId, userId: meta.userId, botId: meta.botId,
    conversationId: meta.conversationId, groupId: meta.groupId || null,
    language: meta.language, turnId, transcript,
  });
  const res = await fetch(meta.turnUrl, { method: "POST", headers: voiceTurnHeaders(secret, body), body, signal });
  if (!res.ok || !res.body) throw new Error(`voice turn endpoint ${res.status}`);
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let spoken = 0;
  let fullText = "";
  let waiting = false;
  const handleLine = (line: string) => {
    if (!line.trim()) return;
    let obj: { type?: string; text?: string; speaker?: string; fullText?: string; waiting?: boolean };
    try { obj = JSON.parse(line); } catch { return; }
    if (obj.type === "sentence" && obj.text) { spoken++; onSentence(obj.text, obj.speaker || ""); }
    if (obj.type === "final") { fullText = obj.fullText || ""; waiting = obj.waiting === true; }
  };
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let nl = buffer.indexOf("\n");
      while (nl !== -1) {
        handleLine(buffer.slice(0, nl));
        buffer = buffer.slice(nl + 1);
        nl = buffer.indexOf("\n");
      }
    }
    handleLine(buffer);
  } catch (error) {
    if (spoken === 0) throw error;
    // Barge-in / dropped stream after speech started: the server turn
    // still completes and lands in chat; we just stop speaking it.
  }
  return { fullText, waiting };
};

/** Fire-and-forget signed control post (greeting / task-poll / end). */
export async function postVoiceControl(meta: LivekitCallMetadata, payload: Record<string, unknown>): Promise<any | null> {
  const secret = meta.turnKey || voiceTurnSecret();
  if (!meta.turnUrl || !secret || !hasCallIdentity(meta)) return null;
  const body = JSON.stringify({
    callId: meta.callId, userId: meta.userId, botId: meta.botId,
    conversationId: meta.conversationId, groupId: meta.groupId || null,
    language: meta.language, ...payload,
  });
  try {
    const res = await fetch(meta.turnUrl, { method: "POST", headers: voiceTurnHeaders(secret, body), body });
    if (!res.ok) return null;
    return await res.json().catch(() => null);
  } catch {
    return null;
  }
}

type VoiceConnOptions = NonNullable<Parameters<llm.LLM["chat"]>[0]["connOptions"]>;
const DEFAULT_CONN_OPTIONS: VoiceConnOptions = { maxRetry: 0, retryIntervalMs: 2000, timeoutMs: 10000 };

export type CallStats = { turns: number; ttsChars: number; startedAt: number; voiceModel?: string; pendingFallback?: { turnId: string; transcript: string } | null };

/** Injected after the session exists: speak one sentence in a member's voice. */
export type SpeakerVoice = { speak: ((text: string, speaker: string) => Promise<void>) | null; interrupt: (() => void) | null };

class CeyoTurnLLMStream extends llm.LLMStream {
  private readonly meta: LivekitCallMetadata;
  private readonly poster: TurnPoster;
  private readonly stats: CallStats;
  private readonly speakerVoice: SpeakerVoice;

  constructor(
    owner: CeyoTurnLLM,
    opts: { chatCtx: llm.ChatContext; connOptions: VoiceConnOptions; meta: LivekitCallMetadata; poster: TurnPoster; stats: CallStats; speakerVoice?: SpeakerVoice },
  ) {
    super(owner, { chatCtx: opts.chatCtx, connOptions: opts.connOptions });
    this.meta = opts.meta;
    this.poster = opts.poster;
    this.stats = opts.stats;
    this.speakerVoice = opts.speakerVoice ?? { speak: null, interrupt: null };
  }

  protected async run(): Promise<void> {
    const transcript = lastUserText(this.chatCtx);
    if (!transcript) return;
    this.stats.turns++;
    let spoke = false;
    // Group call (Phase 5): members speak one at a time, each in its own
    // voice, through the injected say(); the LLM stream itself stays
    // silent so nobody is spoken twice. Barge-in aborts the request,
    // interrupts the current member and drops the queued sentences.
    const groupSpeech = this.meta.groupId && this.meta.members.length && this.speakerVoice.speak
      ? createSpeakerQueue(async (text, speaker) => {
          this.stats.ttsChars += text.length;
          await this.speakerVoice.speak!(text, speaker);
        }, this.abortController.signal)
      : null;
    const onAbort = () => { try { this.speakerVoice.interrupt?.(); } catch { /* already stopped */ } };
    this.abortController.signal.addEventListener("abort", onAbort, { once: true });
    const turnId = crypto.randomUUID();
    try {
      // Barge-in stops SPEECH only: the server turn keeps running so the
      // spoken words, the reply and any command execution still land in
      // the same chat exactly like a typed message. Sentences arriving
      // after an interruption are dropped, never spoken.
      // One retry with the SAME turnId (server idempotent) before the
      // Inference fallback, so a transient failure still stores+executes.
      let lastError: unknown = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          await this.poster({
            meta: this.meta,
            turnId,
            transcript,
            signal: new AbortController().signal,
            onSentence: (sentence, speaker) => {
              const clean = cleanForSpeech(sentence);
              if (!clean || this.abortController.signal.aborted) return;
              spoke = true;
              if (groupSpeech) { void groupSpeech.push(clean, speaker || this.meta.agentName); return; }
              this.stats.ttsChars += clean.length;
              try { this.queue.put({ id: crypto.randomUUID(), delta: { role: "assistant", content: `${clean} ` } }); } catch { /* stream interrupted; server turn continues */ }
            },
          });
          lastError = null;
          break;
        } catch (error) {
          lastError = error;
          if (spoke || this.abortController.signal.aborted) break;
        }
      }
      if (lastError) {
        if (!spoke && !this.abortController.signal.aborted) {
          // Inference fallback will answer; remember the turn so its
          // words+reply are stored in chat and the command still runs.
          this.stats.pendingFallback = { turnId, transcript };
        }
        throw lastError;
      }
      if (groupSpeech) await groupSpeech.drain();
    } finally {
      this.abortController.signal.removeEventListener("abort", onAbort);
    }
    if (!spoke && !this.abortController.signal.aborted) {
      throw new Error("voice turn produced no speech");
    }
  }
}

/**
 * The voice agent's LLM: the app server's shared chat-turn builder via the
 * signed voice-turn endpoint. Tool calls never reach the LiveKit session;
 * they run server-side and their cards land in the chat.
 */
export class CeyoTurnLLM extends llm.LLM {
  private readonly meta: LivekitCallMetadata;
  private readonly poster: TurnPoster;
  private readonly stats: CallStats;
  readonly speakerVoice: SpeakerVoice = { speak: null, interrupt: null };

  constructor(meta: LivekitCallMetadata, poster: TurnPoster = postVoiceTurn, stats: CallStats = { turns: 0, ttsChars: 0, startedAt: Date.now() }) {
    super();
    this.meta = meta;
    this.poster = poster;
    this.stats = stats;
  }

  label(): string { return "ceyo-voice-turn"; }
  get model(): string { return "ceyo-chat-turn"; }
  get provider(): string { return "ceyo"; }

  chat(args: Parameters<llm.LLM["chat"]>[0]): llm.LLMStream {
    return new CeyoTurnLLMStream(this, {
      chatCtx: args.chatCtx,
      connOptions: args.connOptions ?? DEFAULT_CONN_OPTIONS,
      meta: this.meta,
      poster: this.poster,
      stats: this.stats,
      speakerVoice: this.speakerVoice,
    });
  }
}

/**
 * Agent whose TTS input is cleaned sentence-by-sentence: links, markdown,
 * lists, code and markup are never read aloud, whichever LLM produced the
 * text (server turn or Inference fallback).
 */
export class CleanSpeechAgent extends voice.Agent {
  async ttsNode(
    text: ReadableStream<string> | AsyncIterable<string>,
    modelSettings: Parameters<voice.Agent["ttsNode"]>[1],
  ): ReturnType<voice.Agent["ttsNode"]> {
    const sentences = new SpeechSentenceStream();
    const cleaned = new ReadableStream<string>({
      async start(controller) {
        try {
          for await (const chunk of text as AsyncIterable<string>) {
            for (const s of sentences.push(chunk)) controller.enqueue(`${s} `);
          }
          for (const s of sentences.flush()) controller.enqueue(`${s} `);
        } catch { /* interrupted: stop feeding TTS */ }
        try { controller.close(); } catch { /* already closed */ }
      },
    });
    return voice.Agent.default.ttsNode(this, cleaned as unknown as AsyncIterable<string>, modelSettings);
  }
}

function memberTts(meta: LivekitCallMetadata, voiceId: string, ttsModel: string) {
  if (ttsModel === LIVEKIT_TTS_FALLBACK_MODEL) {
    return new tts.FallbackAdapter({ ttsInstances: [new inference.TTS({ model: LIVEKIT_TTS_FALLBACK_MODEL, language: meta.language })] });
  }
  return new tts.FallbackAdapter({
    ttsInstances: [
      new inference.TTS({ model: ttsModel, voice: voiceId && !voiceId.includes(":") ? voiceId : undefined, language: meta.language }),
      new inference.TTS({ model: LIVEKIT_TTS_FALLBACK_MODEL, language: meta.language }),
    ],
  });
}

function buildSession(meta: LivekitCallMetadata, stats: CallStats) {
  const turnLlm = new CeyoTurnLLM(meta, postVoiceTurn, stats);
  const useTurnEndpoint = hasCallIdentity(meta) && Boolean(meta.turnUrl) && Boolean(voiceTurnSecret());
  // Strongest natural live voice (owner order): GPT-Live 1.1 full-duplex
  // on LiveKit Inference credits for one-to-one calls. Client delegation
  // routes every substantive request to our signed voice-turn endpoint
  // (main bot memory/tools/storage); the model owns only conversation.
  // Group calls keep the pipeline (member voices in turn).
  // Voice Control sessions run the pipeline with the Inference LLM as
  // primary: it is the only LLM that can call the worker-registered
  // phone_control tool. Ordinary calls are untouched.
  const voiceControl = isVoiceControlMetadata(meta);
  const useLive = useTurnEndpoint && !meta.groupId && !voiceControl;
  // Voice Control: the server validated the requested duplex model against
  // the plan allowlist before minting; parseDispatchMetadata re-checks the
  // allowlist, so a metadata model here is always a known GPT-Live slug.
  const duplexModel = meta.voiceControl?.model || duplexModelForEnv(process.env);
  stats.voiceModel = useLive ? duplexModel : "pipeline";
  if (useLive) {
    const session = new voice.AgentSession({
      llm: new inference.DuplexModel({
        // Default gpt-live-1.1 (LiveKit Inference); CEYO_GPT_LIVE_MODEL can
        // switch to gpt-live-1.2 the moment LiveKit Inference lists it.
        model: duplexModel,
        // Duplex voice is an OpenAI voice name; Cartesia catalogue voices
        // (meta.voiceId / voiceControl.voiceId) only apply on the pipeline
        // TTS path below. Mapping plan voices onto duplex voices is an
        // open product decision — do not pass a Cartesia UUID here.
        voice: "marin",
        modelOptions: { delegation: "client" },
      }),
      // Explicit VAD so barge-in cuts playback fast (duplex requirement).
      vad: new inference.VAD({ minSpeechDuration: 160, minSilenceDuration: 350, activationThreshold: 0.65 }),
      turnHandling: { interruption: { mode: "adaptive", minDuration: 700, falseInterruptionTimeout: 1200, resumeFalseInterruption: true, backchannelBoundary: [1500, 1500] } },
    });
    return { session, turnLlm, useLive };
  }
  const ttsInstances = meta.ttsModel === LIVEKIT_TTS_FALLBACK_MODEL
    ? [new inference.TTS({ model: LIVEKIT_TTS_FALLBACK_MODEL, language: meta.language })]
    : [
        new inference.TTS({
          model: meta.ttsModel,
          voice: meta.voiceId && !meta.voiceId.includes(":") ? meta.voiceId : undefined,
          language: meta.language,
          // Voice Control speaking speed (Cartesia option; clamped 0.75-1.25
          // server-side and again in parseDispatchMetadata).
          ...(meta.voiceControl ? { modelOptions: { speed: meta.voiceControl.speed } } : {}),
        }),
        new inference.TTS({ model: LIVEKIT_TTS_FALLBACK_MODEL, language: meta.language }),
      ];
  const session = new voice.AgentSession({
    stt: new stt.FallbackAdapter({
      sttInstances: [
        new inference.STT({ model: LIVEKIT_STT_MODEL, language: sttLanguageFor(meta.language) }),
        ...(STT_FALLBACK_LANGUAGES.has((meta.language || "").slice(0, 2).toLowerCase())
          ? [new inference.STT({ model: "assemblyai/universal-streaming", language: sttLanguageFor(meta.language) })]
          : []),
      ],
    }),
    llm: new llm.FallbackAdapter({
      // Voice Control: generating the next phone_control step from a
      // snapshot regularly takes >5s; the adapter default abort +
      // fallback churn stalled follow-up commands (~60s observed).
      ...(voiceControl ? { attemptTimeout: 15 } : {}),
      llms: [
        ...(useTurnEndpoint && !voiceControl ? [turnLlm] : []),
        new inference.LLM({ model: LIVEKIT_LLM_MODEL }),
        new inference.LLM({ model: LIVEKIT_LLM_FALLBACK_MODEL }),
      ],
    }),
    tts: new tts.FallbackAdapter({ ttsInstances }),
    // Preemptive generation OFF: our "LLM" is a server turn with side
    // effects (stores the message, runs the chat loop). Starting it on a
    // partial transcript locked the conversation for 45s and every later
    // turn got a canned queue line (Hamza's 09:17 call). Turn detector +
    // dynamic endpointing stop Egyptian pauses fragmenting sentences.
    turnHandling: {
      turnDetection: new inference.TurnDetector(),
      endpointing: { mode: "dynamic", minDelay: 250, maxDelay: 1200 },
      interruption: { mode: "adaptive", minDuration: 700, falseInterruptionTimeout: 1200, resumeFalseInterruption: true, backchannelBoundary: [1500, 1500] },
      preemptiveGeneration: { enabled: false },
    },
  });
  return { session, turnLlm, useLive };
}

export default defineAgent({
  entry: async (ctx: JobContext) => {
    const meta = parseDispatchMetadata(ctx.job.metadata);
    // Typed commands ({type:"user_text"} on the phone_control topic)
    // become agent turns. Queue until the session has started; the
    // silent-execute instructions still govern the turn (execute with
    // phone_control, never speak a confirmation).
    let typedSession: { generateReply: (o: { userInput: string }) => unknown } | null = null;
    const typedQueue: string[] = [];
    const runTyped = (text: string) => {
      if (!typedSession) { typedQueue.push(text); return; }
      try { typedSession.generateReply({ userInput: text }); }
      catch (error) { console.error("[ceyo-voice-agent] typed command failed", error); }
    };
    // Null on ordinary calls: no tool, no data listener, no change.
    const phone = attachPhoneControl(ctx.room as never, meta, { onUserText: runTyped });
    const stats: CallStats = { turns: 0, ttsChars: 0, startedAt: Date.now() };
    const { session, turnLlm, useLive } = buildSession(meta, stats);
    // Live small talk answered directly by GPT-Live (not delegated) still
    // lands in the same chat: pair user->assistant items and store them,
    // skipping exchanges the delegation already stored server-side.
    const delegatedTexts = new Map<string, number>();
    const watchdogHandled = new Map<string, number>();
    let liveRef: any = null;
    let phoneWatchdog: ReturnType<typeof setTimeout> | null = null;
    let pendingDirectUser = "";
    const clearPhoneWatchdog = () => { if (phoneWatchdog) { clearTimeout(phoneWatchdog); phoneWatchdog = null; } };
    const speakLiveLine = (line: string, delegationId?: string) => {
      try { liveRef?.appendCommentary?.(line, delegationId ? { delegationId } : undefined); } catch { /* call closing */ }
    };
    session.on(voice.AgentSessionEventTypes.ConversationItemAdded, (ev) => {
      const item = ev.item;
      if (!item || typeof item !== "object" || !("role" in item)) return;
      const role = (item as { role?: string }).role;
      if (role !== "user" && role !== "assistant") return;
      const text = chatMessageText(item as { content?: unknown });
      if (!text) return;
      if (role === "assistant" && stats.pendingFallback) {
        const pending = stats.pendingFallback;
        stats.pendingFallback = null;
        void postVoiceControl(meta, { kind: "store-turn", turnId: pending.turnId, transcript: pending.transcript, reply: text.slice(0, 4000), execute: true });
      }
      if (useLive) {
        if (role === "user" && isPhoneWatchdogCommand(text) && !isRecentDuplicate(delegatedTexts, text) && !isRecentDuplicate(watchdogHandled, text)) {
          // Execute NOW, in this same moment — no watchdog wait and no
          // waiting for the duplex model to delegate. (Bug: the model
          // said a filler word, that assistant item cancelled the old
          // 2.5s watchdog, and nothing ever executed.)
          const cmdText = text.trim();
          watchdogHandled.set(cmdText, Date.now());
          delegatedTexts.set(cmdText, Date.now());
          stats.turns++;
          let sentences = 0;
          void postVoiceTurn({
            meta, turnId: crypto.randomUUID(), transcript: cmdText,
            signal: new AbortController().signal,
            onSentence: (sentence) => {
              const clean = cleanForSpeech(sentence);
              if (!clean) return;
              sentences++;
              stats.ttsChars += clean.length;
              speakLiveLine(clean.slice(0, 1200));
            },
          }).then(() => {
            if (!sentences) speakLiveLine(meta.language.startsWith("ar") ? "ما قدرتش أنفذها. جرّب تاني." : "Couldn't do that. Try again.");
          }).catch((error) => {
            console.error("[ceyo-voice-agent] instant phone turn failed", error);
            if (!sentences) speakLiveLine(meta.language.startsWith("ar") ? "ما قدرتش أنفذها. جرّب تاني." : "Couldn't do that. Try again.");
          });
        }
        if (role === "user") pendingDirectUser = text;
        else if (pendingDirectUser && !isRecentDuplicate(delegatedTexts, pendingDirectUser)) {
          const transcript = pendingDirectUser;
          pendingDirectUser = "";
          // Direct small talk: store for memory only, NEVER execute as a
          // background job (a greeting job replied in Spanish/English).
          void postVoiceControl(meta, { kind: "store-turn", turnId: crypto.randomUUID(), transcript, reply: text.slice(0, 4000), execute: false });
        } else pendingDirectUser = "";
      }
      if (role === "user" && wantsHangup(text)) {
        // Owner order: close only when the user asks. Give the goodbye
        // a few seconds to play, then hang up by ourselves.
        setTimeout(() => { void session.close().catch(() => {}); }, 4500);
      }
      const payload = new TextEncoder().encode(JSON.stringify({ role, text }));
      void ctx.room.localParticipant
        .publishData(payload, { reliable: true, topic: TURN_TOPIC })
        .catch(() => {});
    });

    // Important bot task updates during the call: packet to the client
    // (shows in chat) + a short spoken line. Same text is already in chat.
    const speakLine = (line: string) => {
      try {
        if (useLive) (agent.duplexSession as any)?.appendCommentary?.(line);
        else session.say(line, { addToChatCtx: false });
      } catch { /* closing anyway */ }
    };
    let lastTaskPoll = new Date().toISOString();
    const seenTaskUpdates = new Set<string>();
    const taskTimer = setInterval(() => {
      void (async () => {
        const result = await postVoiceControl(meta, { kind: "task-poll", since: lastTaskPoll });
        if (typeof result?.cursor === "string" && result.cursor) lastTaskPoll = result.cursor;
        const updates = Array.isArray(result?.updates) ? result.updates : [];
        for (const update of updates) {
          if (update.at) lastTaskPoll = update.at;
          const key = `${update.taskId}:${update.kind}:${update.at}`;
          if (seenTaskUpdates.has(key)) continue;
          seenTaskUpdates.add(key);
          if (ctx.room.localParticipant) await publishTaskUpdate(ctx.room as never, update);
          if (update.speak) {
            const line = cleanForSpeech(update.text).slice(0, 300);
            if (line) { stats.ttsChars += line.length; speakLine(line); }
          }
        }
      })().catch(() => {});
    }, 15_000);

    // Max call length: say goodbye in the call language, then hang up.
    const maxTimer = setTimeout(() => {
      const line = meta.language.startsWith("ar")
        ? "المكالمة وصلت لآخرها، نكمل في الشات على طول."
        : "We've reached the call limit — let's continue in the chat.";
      speakLine(line);
      setTimeout(() => { void session.close().catch(() => {}); }, 4000);
    }, meta.maxSeconds * 1000);

    const agent = new CleanSpeechAgent({
      instructions: (useLive ? buildLiveInstructions(meta) : buildCallInstructions(meta))
        + (phone ? `\n${PHONE_CONTROL_INSTRUCTIONS}` : ""),
      ...(phone ? { tools: { phone_control: phone.tool } } : {}),
    });
    // Group call voices: switch the agent TTS to the speaking member, say
    // the sentence, wait for playout — members never talk over each other.
    if (meta.groupId && meta.members.length) {
      const ttsByVoice = new Map<string, ReturnType<typeof memberTts>>();
      let currentVoice = meta.voiceId;
      let currentHandle: { interrupt: (force?: boolean) => unknown } | null = null;
      turnLlm.speakerVoice.speak = async (text, speaker) => {
        const member = meta.members.find((m) => m.name === speaker) || meta.members[0];
        if (member.voiceId !== currentVoice) {
          let memberAdapter = ttsByVoice.get(member.voiceId);
          if (!memberAdapter) { memberAdapter = memberTts(meta, member.voiceId, member.ttsModel); ttsByVoice.set(member.voiceId, memberAdapter); }
          await agent.updateOptions({ tts: memberAdapter });
          currentVoice = member.voiceId;
        }
        const handle = session.say(text, { allowInterruptions: true, addToChatCtx: false });
        currentHandle = handle as never;
        await handle.waitForPlayout().catch(() => undefined);
        if (currentHandle === (handle as never)) currentHandle = null;
      };
      turnLlm.speakerVoice.interrupt = () => { try { currentHandle?.interrupt(true); } catch { /* stopped */ } };
    }
    // Proof in deploy logs of which language this call actually listens in.
    console.log(`[ceyo-voice-agent] call language=${meta.language} live=${useLive} model=${useLive ? duplexModelForEnv(process.env) : LIVEKIT_STT_MODEL} reason=${realCallReason(meta.reason)}`);
    try {
      await session.start({ agent, room: ctx.room, outputOptions: { queueSizeMs: 1000 } });
      typedSession = session as never;
      for (const queued of typedQueue.splice(0)) runTyped(queued);
      if (useLive) {
        // Client delegation: GPT-Live hands substantive work here; we run
        // the main bot through the signed endpoint and feed sentences back
        // as commentary for the model to say in its own words.
        const live = agent.duplexSession as any;
        liveRef = live;
        live?.on?.("delegation_created", (delegation: any) => {
          const transcript = String(delegation?.pendingTranscript || "").trim();
          if (!transcript) return;
          // Watchdog already executed this exact command: never twice.
          if (isRecentDuplicate(watchdogHandled, transcript)) return;
          clearPhoneWatchdog();
          delegatedTexts.set(transcript, Date.now());
          stats.turns++;
          const turnId = crypto.randomUUID();
          let sentences = 0;
          // Reply always: if the server turn hangs, say so instead of
          // leaving the user in silence (phone turns cap at ~15s server-side).
          const deadline = setTimeout(() => {
            if (!sentences) speakLiveLine(
              meta.language.startsWith("ar") ? "ما قدرتش أنفذها. جرّب تاني." : "Couldn't do that. Try again.",
              delegation.id,
            );
          }, isPhoneWatchdogCommand(transcript) ? 13_000 : 45_000);
          void postVoiceTurn({
            meta, turnId, transcript,
            signal: new AbortController().signal,
            onSentence: (sentence) => {
              const clean = cleanForSpeech(sentence);
              if (!clean) return;
              sentences++;
              clearTimeout(deadline);
              stats.ttsChars += clean.length;
              try { live.appendCommentary(clean.slice(0, 1200), { delegationId: delegation.id }); } catch { /* call closing */ }
            },
          }).then(() => {
            clearTimeout(deadline);
            if (!sentences) speakLiveLine(
              meta.language.startsWith("ar") ? "ما قدرتش أنفذها. جرّب تاني." : "Couldn't do that. Try again.",
              delegation.id,
            );
          }).catch((error) => {
            clearTimeout(deadline);
            console.error("[ceyo-voice-agent] delegation turn failed", error);
            try {
              live.appendCommentary(
                meta.language.startsWith("ar")
                  ? "قول للمستخدم بطبيعية إنك مقدرتش تنفذ دي دلوقتي وكلامه اتسجل في الشات."
                  : "Tell the user naturally you could not do that right now and their words are saved with you.",
                { delegationId: delegation.id },
              );
            } catch { /* call closing */ }
          });
        });
        // No fixed greeting sentence (owner order): the model opens
        // naturally and varies it, or listens if he speaks first.
        try {
          session.generateReply({
            instructions: realCallReason(meta.reason)
              ? "Open the call now: say naturally, in your own varied words, why you called. A few words only."
              : "Open the call now like a friend picking up: a few natural words, different every time, never a fixed greeting formula. Then listen.",
          });
        } catch { /* model may already be speaking */ }
      } else if (realCallReason(meta.reason)) {
        // Bot-placed pipeline call: say the real reason, nothing canned.
        const line = cleanForSpeech(realCallReason(meta.reason));
        stats.ttsChars += line.length;
        session.say(line, { allowInterruptions: true, addToChatCtx: false });
      }
      // User-started pipeline call: no greeting at all — listen first.
      await new Promise<void>((resolve) => {
        session.once(voice.AgentSessionEventTypes.Close, () => resolve());
      });
    } catch (error) {
      console.error("[ceyo-voice-agent] session failed", error);
      throw error;
    } finally {
      phone?.dispose();
      clearPhoneWatchdog();
      clearInterval(taskTimer);
      clearTimeout(maxTimer);
      // The room always closes, whatever path got us here.
      await session.close().catch(() => undefined);
      // Metering: exact duration/turns/chars + provider usage summaries.
      const durationSeconds = Math.max(0, Math.round((Date.now() - stats.startedAt) / 1000));
      let usage: unknown = null;
      try { usage = session.usage?.modelUsage ?? null; } catch { /* summaries optional */ }
      await postVoiceControl(meta, {
        kind: "end",
        startedAt: new Date(stats.startedAt).toISOString(),
        durationSeconds,
        turns: stats.turns,
        ttsChars: stats.ttsChars,
        sttSeconds: durationSeconds,
        model: stats.voiceModel,
        usage,
      }).catch(() => null);
    }
  },
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  cli.runApp(new ServerOptions({
    agent: import.meta.filename,
    agentName: LIVEKIT_AGENT_NAME,
    // Warm pool: idle processes keep imports/model clients hot so a call
    // tap does not pay cold-start. sessionEndTimeout defaults to FIVE
    // MINUTES in the SDK — a finished call held its process that long and
    // the next dispatch queued behind it ("call takes >5 minutes to
    // open"). Cap teardown at seconds; metering already runs in finally.
    numIdleProcesses: 2,
    sessionEndTimeout: 10_000,
    shutdownProcessTimeout: 10_000,
    drainTimeout: 30_000,
    initializeProcessTimeout: 30_000,
  }));
}
