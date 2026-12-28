/** Shared LiveKit voice-session facts: agent name, Inference models, dispatch metadata. */
import type { Voice } from "@/lib/audio/voiceSchema";

export const LIVEKIT_AGENT_NAME = "ceyo-voice-agent";

/**
 * LiveKit Inference models for the voice agent pipeline. No per-provider keys.
 * TTS is cartesia/sonic-3.6: the installed @livekit/agents SDK types it
 * (`CartesiaModels`) and LiveKit's TTS docs list it with Arabic + Urdu +
 * every product language except fa/sw (sonic-3.5 also lacks fr/it/ur).
 * fa/sw run on inworld/inworld-tts-2, whose docs list fa (fa-IR) and sw
 * (sw-KE) as Tier-2 cross-lingual synthesis — Cartesia's library has no
 * native fa/sw voice, so those two are honest cross-lingual, never a
 * different language's native voice pretending.
 */
export const LIVEKIT_STT_MODEL = "deepgram/nova-3";
/**
 * STT language for a call: the USER's language, never "multi".
 * Deepgram nova-3 `multi` code-switching covers only en/es/fr/de/hi/ru/
 * pt/ja/it/nl — Arabic (and zh/ko/th/…) silently degrades into another
 * language's transcript. Arabic therefore listens monolingual ar-EG
 * (Egyptian dialect), every other supported language listens in itself,
 * and only an unknown language falls back to multi.
 */
const STT_MONOLINGUAL = new Set(["ar","be","bn","bs","bg","ca","hr","cs","da","nl","en","et","fi","fr","de","el","he","hi","hu","id","it","ja","kn","ko","lv","lt","mk","ms","mr","no","fa","pl","pt","ro","ru","sr","sk","sl","es","sv","tl","ta","te","th","tr","uk","ur","vi","zh"]);
export function sttLanguageFor(language: string): string {
  const base = (language || "").toLowerCase().split(/[-_]/)[0];
  if (base === "ar") return "ar-EG";
  return STT_MONOLINGUAL.has(base) ? base : "multi";
}
/** AssemblyAI universal-streaming fallback speaks only these; never force it on Arabic. */
export const STT_FALLBACK_LANGUAGES: ReadonlySet<string> = new Set(["en","es","fr","de","it","pt"]);
export const LIVEKIT_LLM_MODEL = "openai/gpt-5.4-nano";
export const LIVEKIT_LLM_FALLBACK_MODEL = "google/gemini-3.1-flash-lite";
/**
 * Strongest natural live voice on LiveKit Inference (owner order Dec 15:
 * "اقوي حاجه حرفيا"): OpenAI GPT-Live 1.1, full-duplex — listens and
 * speaks at the same time, natural barge-in/backchannels, no STT/TTS
 * pipeline latency. Billed from the LiveKit credits, no provider key.
 * Client delegation hands every substantive request to our own signed
 * voice-turn endpoint, so the main bot (memory/tools/storage) still owns
 * the work; GPT-Live owns only the live conversation.
 */
export const LIVEKIT_DUPLEX_MODEL = "openai/gpt-live-1.1";
export const LIVEKIT_DUPLEX_FALLBACK_MODEL = "openai/gpt-live-1";
/**
 * GPT-Live-1.2 (`gpt-live-1.2`) shipped in the OpenAI API on Dec 18, 2026
 * (full-duplex video, speech_eagerness, Egyptian Arabic voices yomna/nader),
 * but as of Dec 19, 2026 LiveKit Inference still lists only gpt-live-1 and
 * gpt-live-1.1 — Ceyo voice runs on LiveKit credits with no OpenAI key, so
 * 1.2 is NOT the default yet. The moment LiveKit Inference lists it, set
 * CEYO_GPT_LIVE_MODEL=openai/gpt-live-1.2 on the agent worker to switch
 * with no code change. Only allowlisted slugs are honored.
 */
export const LIVEKIT_DUPLEX_CANDIDATE_MODEL = "openai/gpt-live-1.2";
const DUPLEX_MODEL_ALLOWLIST: ReadonlySet<string> = new Set([
  LIVEKIT_DUPLEX_MODEL,
  LIVEKIT_DUPLEX_FALLBACK_MODEL,
  LIVEKIT_DUPLEX_CANDIDATE_MODEL,
]);
export function duplexModelForEnv(env: Record<string, string | undefined>): string {
  const wanted = (env.CEYO_GPT_LIVE_MODEL || "").trim();
  return DUPLEX_MODEL_ALLOWLIST.has(wanted) ? wanted : LIVEKIT_DUPLEX_MODEL;
}
export const LIVEKIT_TTS_MODEL = "cartesia/sonic-3.6";
export const LIVEKIT_TTS_FALLBACK_MODEL = "inworld/inworld-tts-2";
/** Languages sonic-3.6 cannot speak; these use the Inworld model directly. */
export const LIVEKIT_TTS_INWORLD_LANGUAGES: ReadonlySet<string> = new Set(["fa", "sw"]);
/** The voice every bot falls back to when none is stored (same default as the old call path). */
export const LIVEKIT_DEFAULT_VOICE_ID = "a0e99841-438c-4a64-b679-ae501e7d6091";

/** One live call per user; the token endpoint refuses a second room. */
export const MAX_CONCURRENT_CALLS_PER_USER = 1;
/** Hard call-length ceiling (seconds). The worker says goodbye and hangs up. */
export const MAX_CALL_SECONDS = 30 * 60;
/** Join-token lifetime: long enough to join + reconnect once, never hours. */
export const CALL_TOKEN_TTL = "30m";
/** Same lifetime in seconds, for the Native API expiresAt field. */
export const CALL_TOKEN_TTL_SECONDS = 30 * 60;

/**
 * Rough per-minute cost estimate for metering metadata ONLY (minutes are
 * measured exactly; money is an estimate to verify against LiveKit billing).
 * STT + TTS + agent minutes on LiveKit Inference, USD.
 */
export const VOICE_COST_ESTIMATE_USD_PER_MINUTE = 0.03;
/** Internal daily-allowance conversion for voice (never publish): a call
 * minute counts toward the same daily token cap as chat, priced by model.
 * GPT-Live-1.2 lists at $0.05/min audio; 1.1/pipeline use the existing
 * LiveKit estimate. 100k allowance tokens per estimated USD. */
export function voiceRateForModel(model?: string | null): { usdPerMinute: number; tokensPerMinute: number } {
  const m = (model || "").toLowerCase();
  const usdPerMinute = m.includes("gpt-live-1.2") ? 0.05 : m.includes("gpt-live-1.1") ? 0.04 : VOICE_COST_ESTIMATE_USD_PER_MINUTE;
  return { usdPerMinute, tokensPerMinute: Math.round(usdPerMinute * 100_000) };
}
export function estimateVoiceCostUsd(durationSeconds: number, model?: string | null): number {
  const minutes = Math.max(0, durationSeconds) / 60;
  return Math.round(minutes * voiceRateForModel(model).usdPerMinute * 10_000) / 10_000;
}
/** Allowance tokens for a call, prorated per second (no started-minute rounding). */
export function voiceUsageTokens(durationSeconds: number, model?: string | null): number {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) return 0;
  return Math.ceil((durationSeconds / 60) * voiceRateForModel(model).tokensPerMinute);
}

/**
 * Data the token endpoint embeds in the agent dispatch. Phase 4: identity
 * only — user/bot/conversation/group ids the SERVER verified against the
 * caller's ownership. Persona instructions and voice choice are resolved
 * server-side (chat turn builder / stored bot voice), never supplied by the
 * client. `agentName`/`reason` are display/greeting data only.
 */
export type LivekitCallMetadata = {
  v: 2;
  userId: string;
  botId: string;
  conversationId: string;
  groupId: string;
  callId: string;
  agentName: string;
  reason: string;
  voiceId: string;
  /** Inference TTS model for this call (sonic-3.6, or inworld-tts-2 for fa/sw). */
  ttsModel: string;
  language: string;
  /** Signed voice-turn endpoint the worker posts each turn to ("" = fallback). */
  turnUrl: string;
  /** Per-call derived signing key for the turn endpoint ("" = legacy env secret). */
  turnKey?: string;
  maxSeconds: number;
  /** Legacy pre-phase-4 dispatch field; new dispatches never set it. */
  agentPrompt: string;
  /** Phase 5 group call: every member's own resolved voice, server-side.
   * Empty for one-to-one calls. The worker speaks each member's sentences
   * in that member's voice, one at a time. */
  members: { botId: string; name: string; voiceId: string; ttsModel: string }[];
  /** Voice Control (paid phone-control product): server-validated plan
   * preferences for this call. Absent on ordinary bot calls. voiceId is a
   * Cartesia catalogue id (pipeline TTS); the duplex path cannot speak a
   * Cartesia voice — see APPLY.md in the voice-control server patch. */
  voiceControl?: {
    voiceId: string;
    ttsModel: string;
    model: string;
    speed: number;
    maxSeconds: number;
    plan: string;
  };
  /** "voice_control" only for Ceyo Voice Control app calls (server-set,
   * never client-supplied). Absent on ordinary bot calls. */
  surface?: string;
};

export function parseDispatchMetadata(raw: string): LivekitCallMetadata {
  let parsed: unknown = null;
  try { parsed = JSON.parse(raw); } catch { /* fall through to defaults */ }
  const o = (parsed && typeof parsed === "object" ? parsed : {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const language = str(o.language) || "en";
  const maxSeconds = typeof o.maxSeconds === "number" && o.maxSeconds > 0 ? Math.min(o.maxSeconds, MAX_CALL_SECONDS) : MAX_CALL_SECONDS;
  return {
    v: 2,
    userId: str(o.userId),
    botId: str(o.botId),
    conversationId: str(o.conversationId),
    groupId: str(o.groupId),
    callId: str(o.callId),
    agentName: str(o.agentName),
    reason: str(o.reason),
    voiceId: str(o.voiceId),
    ttsModel: str(o.ttsModel) || (LIVEKIT_TTS_INWORLD_LANGUAGES.has(language.slice(0, 2).toLowerCase()) ? LIVEKIT_TTS_FALLBACK_MODEL : LIVEKIT_TTS_MODEL),
    language,
    turnUrl: str(o.turnUrl),
    turnKey: str(o.turnKey),
    maxSeconds,
    agentPrompt: str(o.agentPrompt),
    members: Array.isArray(o.members)
      ? o.members.filter((m): m is Record<string, unknown> => Boolean(m) && typeof m === "object")
          .slice(0, 8)
          .map((m) => ({ botId: str(m.botId), name: str(m.name), voiceId: str(m.voiceId), ttsModel: str(m.ttsModel) }))
          .filter((m) => m.botId && m.name)
      : [],
    voiceControl: parseVoiceControl(o.voiceControl, maxSeconds),
    surface: str(o.surface) || undefined,
  };
}

function parseVoiceControl(raw: unknown, callMaxSeconds: number): LivekitCallMetadata["voiceControl"] {
  if (!raw || typeof raw !== "object") return undefined;
  const o = raw as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const model = str(o.model);
  // Only allowlisted duplex models may ride in metadata; anything else
  // falls back to the env/default model in the worker.
  if (!DUPLEX_MODEL_ALLOWLIST.has(model)) return undefined;
  const speed = typeof o.speed === "number" && Number.isFinite(o.speed)
    ? Math.min(1.25, Math.max(0.75, o.speed))
    : 1;
  const vcMax = typeof o.maxSeconds === "number" && o.maxSeconds > 0
    ? Math.min(Math.floor(o.maxSeconds), callMaxSeconds)
    : callMaxSeconds;
  return {
    voiceId: str(o.voiceId),
    ttsModel: str(o.ttsModel) || LIVEKIT_TTS_MODEL,
    model,
    speed,
    maxSeconds: vcMax,
    plan: str(o.plan),
  };
}

/** True when the dispatch carries a server-verified identity the turn endpoint can trust. */
export function hasCallIdentity(meta: LivekitCallMetadata): boolean {
  return Boolean(meta.userId && meta.botId && meta.conversationId && meta.callId);
}

/** LiveKit Inference TTS model string for a stored Cartesia voice id. */
export function ttsModelForVoice(voiceId: string): string {
  const id = voiceId.trim() || LIVEKIT_DEFAULT_VOICE_ID;
  return `${LIVEKIT_TTS_MODEL}:${id}`;
}

/**
 * Ready-made spoken greeting per product language — said instantly with
 * `session.say`, no LLM generation, so the bot speaks the moment it joins.
 * Friend tone, one short line. Unknown languages fall back to English only
 * when the call language itself is unknown (never for a known language).
 */
const GREETINGS: Record<string, string> = {
  ar: "أهلًا! أنا معاك، قولي أقدر أساعدك في إيه؟",
  en: "Hey! I'm here — what can I do for you?",
  fr: "Salut ! Je suis là, dis-moi ce que je peux faire pour toi.",
  de: "Hey! Ich bin da — was kann ich für dich tun?",
  es: "¡Hola! Aquí estoy, dime en qué te ayudo.",
  pt: "Oi! Estou aqui, me conta como posso ajudar.",
  it: "Ciao! Sono qui, dimmi come posso aiutarti.",
  nl: "Hoi! Ik ben er — waar kan ik je mee helpen?",
  pl: "Cześć! Jestem, powiedz, w czym mogę pomóc.",
  tr: "Selam! Buradayım, sana nasıl yardım edebilirim?",
  ru: "Привет! Я здесь, скажи, чем могу помочь.",
  uk: "Привіт! Я тут, скажи, чим можу допомогти.",
  hi: "हाय! मैं यहाँ हूँ, बताओ मैं तुम्हारी क्या मदद करूँ?",
  bn: "হাই! আমি আছি, বলো কীভাবে সাহায্য করতে পারি।",
  id: "Hai! Aku di sini, bilang aja mau dibantu apa.",
  ms: "Hai! Saya di sini, beritahu saya apa yang boleh saya bantu.",
  vi: "Chào bạn! Mình ở đây, bạn cần mình giúp gì?",
  th: "สวัสดี! ฉันอยู่ตรงนี้ บอกมาเลยว่าอยากให้ช่วยอะไร",
  ja: "やあ！ここにいるよ、何を手伝おうか？",
  ko: "안녕! 나 여기 있어, 뭘 도와줄까?",
  zh: "嗨！我在这儿，说吧，想让我帮你做什么？",
  fa: "سلام! من اینجام، بگو چطور می‌تونم کمکت کنم؟",
  ur: "ہیلو! میں یہاں ہوں، بتاؤ میں تمہاری کیا مدد کروں؟",
  sw: "Habari! Niko hapa, niambie nikusaidie nini.",
  sv: "Hej! Jag är här — vad kan jag hjälpa dig med?",
};

/** Symbolic entry markers (e.g. Android assistant entry sends "assistant")
 * are not a spoken call reason — never say them aloud. */
const SYMBOLIC_REASONS = new Set(["assistant", "voice", "call", "live", "manual", "user", "app", "android", "web"]);
export function realCallReason(reason = ""): string {
  const clean = cleanForSpeech(reason).slice(0, 300);
  return SYMBOLIC_REASONS.has(clean.toLowerCase()) ? "" : clean;
}

export function callGreeting(language: string, reason = ""): string {
  const lang = (language || "en").slice(0, 2).toLowerCase();
  const base = GREETINGS[lang] || GREETINGS.en;
  const cleanReason = realCallReason(reason);
  if (!cleanReason) return base;
  // Bot-placed call: greet, then say why, in the same ready-made breath.
  const hello = base.split(/[.!؟?]/)[0].trim();
  return `${hello}! ${cleanReason}`;
}

/** Short spoken line when a sensitive approval/payment card lands in chat. */
export function approvalSpokenLine(language: string): string {
  const lang = (language || "en").slice(0, 2).toLowerCase();
  if (lang === "ar") return "قول وافق أنفذ، أو إلغاء.";
  return "Say approve to do it, or cancel.";
}

/** Short spoken line when the full answer (cards/links/files) is in the chat. */
export function detailsInChatLine(language: string): string {
  const lang = (language || "en").slice(0, 2).toLowerCase();
  if (lang === "ar") return "التفاصيل كلها محفوظة عندي.";
  return "All the details are saved for you.";
}

/**
 * Clean reply text before it is spoken: links, markdown, lists, code,
 * tables, emoji and markup are never read aloud. The full original stays
 * in the chat; only the spoken copy is cleaned.
 */
export function cleanForSpeech(text: string): string {
  let out = String(text || "");
  out = out.replace(/```[\s\S]*?```/g, " "); // code fences
  out = out.replace(/```ui[\s\S]*?(?:```|$)/g, " ");
  out = out.replace(/\[\[speaker:[^\]]*\]\]/g, " ");
  out = out.replace(/!\[[^\]]*\]\([^)]*\)/g, " "); // images
  out = out.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1"); // links keep their label
  out = out.replace(/https?:\/\/\S+/g, " "); // bare URLs
  out = out.replace(/www\.\S+/g, " ");
  out = out.replace(/^\s*\|.*\|\s*$/gm, " "); // table rows
  out = out.replace(/^\s*[-*_]{3,}\s*$/gm, " "); // rules
  out = out.replace(/^\s{0,3}#{1,6}\s+/gm, ""); // headings
  out = out.replace(/^\s*(?:[-*+]|\d+[.)])\s+/gm, ""); // list markers
  out = out.replace(/^\s*>\s?/gm, ""); // quotes
  out = out.replace(/`([^`]+)`/g, "$1"); // inline code
  out = out.replace(/(\*\*|__)(.*?)\1/g, "$2");
  out = out.replace(/(\*|_)(.*?)\1/g, "$2");
  out = out.replace(/~~(.*?)~~/g, "$1");
  out = out.replace(/<[^>]+>/g, " "); // html tags
  out = out.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, " "); // emoji
  out = out.replace(/[#*_~`>|]/g, " ");
  out = out.replace(/\s*\n\s*/g, " ");
  out = out.replace(/\s{2,}/g, " ").trim();
  out = out.replace(/\s+([.!؟?،,;:])/g, "$1");
  return out;
}

/**
 * Split cleaned text into speakable sentences for streamed TTS: the first
 * sentence can be spoken while the rest is still being generated/cleaned.
 */
export function splitSpeechSentences(text: string): string[] {
  const clean = cleanForSpeech(text);
  if (!clean) return [];
  const parts = clean.match(/[^.!؟?…]+[.!؟?…]+["»”']?\s*|[^.!؟?…]+$/g) || [clean];
  const out: string[] = [];
  for (const part of parts) {
    const s = part.trim();
    if (!s) continue;
    // Very long sentences chunk at commas so TTS starts sooner.
    if (s.length <= 220) { out.push(s); continue; }
    let buf = "";
    for (const piece of s.split(/(?<=[،,;:])\s+/)) {
      if ((buf + " " + piece).trim().length > 220 && buf) { out.push(buf.trim()); buf = piece; }
      else buf = buf ? `${buf} ${piece}` : piece;
    }
    if (buf.trim()) out.push(buf.trim());
  }
  return out;
}

/**
 * Incremental sentence extractor for streamed reply deltas: feed chunks,
 * get complete sentences back as soon as they close. `flush()` returns the
 * tail. Code fences are swallowed whole (never spoken).
 */
export class SpeechSentenceStream {
  private buffer = "";
  private inFence = false;
  private fenceTail = "";

  push(chunk: string): string[] {
    let text = this.fenceTail + chunk;
    this.fenceTail = "";
    // Hold a possible partial fence marker at the end.
    const partial = text.match(/`{1,2}$/);
    // Hold a split fence marker on BOTH sides: a closing ``` split across
    // chunks ("`" + "``\n…") must still close the fence, or every sentence
    // after the code block is swallowed as code and never spoken.
    if (partial) { this.fenceTail = partial[0]; text = text.slice(0, -partial[0].length); }
    let visible = "";
    let i = 0;
    while (i < text.length) {
      const fenceAt = text.indexOf("```", i);
      if (fenceAt === -1) { if (!this.inFence) visible += text.slice(i); break; }
      if (!this.inFence) visible += text.slice(i, fenceAt);
      this.inFence = !this.inFence;
      i = fenceAt + 3;
      if (this.inFence) {
        // Skip the fence info string (```ui, ```json, ...).
        const nl = text.indexOf("\n", i);
        i = nl === -1 ? text.length : nl + 1;
      }
    }
    this.buffer += visible;
    return this.drain(false);
  }

  flush(): string[] {
    this.fenceTail = "";
    return this.drain(true);
  }

  private drain(final: boolean): string[] {
    const out: string[] = [];
    for (;;) {
      const match = this.buffer.match(/^[\s\S]*?[.!؟?…]+["»”']?(?=\s|$)/);
      if (!match || (!final && match[0].length >= this.buffer.length)) break;
      const sentence = cleanForSpeech(match[0]);
      this.buffer = this.buffer.slice(match[0].length);
      if (sentence) out.push(sentence);
      if (this.buffer.length < 2) break;
    }
    if (final) {
      const tail = cleanForSpeech(this.buffer);
      this.buffer = "";
      if (tail) out.push(tail);
    } else if (this.buffer.length > 160) {
      // No sentence end for a long stretch: speak what we have so far.
      const cut = this.buffer.lastIndexOf(" ", 160);
      if (cut > 80) {
        const sentence = cleanForSpeech(this.buffer.slice(0, cut));
        this.buffer = this.buffer.slice(cut + 1);
        if (sentence) out.push(sentence);
      }
    }
    return out;
  }
}

/**
 * Fallback spoken-call instructions, used ONLY when the signed voice-turn
 * endpoint is not configured/reachable: plain conversation, honestly no
 * tools/memory/chat access. The normal path never uses this — the server
 * chat turn builder owns persona, memory and tools.
 */
export function buildCallInstructions(meta: Pick<LivekitCallMetadata, "agentName" | "agentPrompt" | "reason" | "language">): string {
  const language = (meta.language || "en").slice(0, 2).toLowerCase();
  return [
    `You are ${meta.agentName || "the assistant"}, talking with the user on a live phone call.`,
    meta.agentPrompt ? `Your persona and instructions:\n${meta.agentPrompt.slice(0, 6000)}` : "",
    realCallReason(meta.reason)
      ? `You placed this call yourself. Reason for calling: ${realCallReason(meta.reason)}`
      : "The user started this call. No fixed greeting was spoken; open naturally and vary it every call, or simply listen for them.",
    `Start in ${language === "ar" ? "Egyptian Arabic" : `the user's language (${language})`}. Always answer in the exact language and dialect the user is speaking in their latest words; if they switch language, switch with them.`,
    `Current date and time (Cairo): ${new Date().toLocaleString("en-GB", { timeZone: "Africa/Cairo", dateStyle: "full", timeStyle: "short" })}.`,
    "Right now you cannot use tools, browse, send messages, or see the chat. If the user asks for work like that, say plainly that you can't do it on this call right now and they can ask in the chat — never pretend you did it.",
    "Talk like a friend, not an announcer. ONE short sentence per reply, two at most. No markdown, lists, emojis, links or code.",
    "ALWAYS reply to everything the user says — never leave them in silence. If you cannot do something, say so in one short sentence.",
    "If the user asks to end/hang up/close the call, say a short natural goodbye only — the call closes itself right after. Never end the call on your own or after silence.",
  ].filter(Boolean).join("\n\n");
}

/** Plain-text extraction for a ChatMessage-style item (used for call turns). */
export function chatMessageText(item: { content?: unknown }): string {
  const content = item.content;
  if (typeof content === "string") return content.trim();
  if (!Array.isArray(content)) return "";
  const parts: string[] = [];
  for (const c of content) {
    if (typeof c === "string") { parts.push(c); continue; }
    if (c && typeof c === "object") {
      const o = c as { text?: unknown; transcript?: unknown };
      if (typeof o.text === "string") parts.push(o.text);
      else if (typeof o.transcript === "string") parts.push(o.transcript);
    }
  }
  return parts.join(" ").trim();
}

export type { Voice };

/**
 * Sequential group speech (Phase 5): sentences are spoken one at a time, in
 * arrival order, each in its speaker's voice. A user interruption (abort)
 * stops the queue — nothing queued behind the interruption is spoken.
 * Pure queue logic; the worker injects the real say().
 */
export function createSpeakerQueue(
  speak: (text: string, speaker: string) => Promise<void>,
  signal?: AbortSignal,
) {
  let chain: Promise<void> = Promise.resolve();
  let spoken = 0;
  return {
    push(text: string, speaker: string) {
      chain = chain.then(async () => {
        if (signal?.aborted || !text.trim()) return;
        await speak(text, speaker);
        spoken++;
      }).catch(() => undefined);
      return chain;
    },
    async drain() { await chain; return spoken; },
    get spoken() { return spoken; },
  };
}

/**
 * GPT-Live voice persona (full-duplex). The model owns the live
 * conversation only: every substantive request, question about the user,
 * memory, or command is DELEGATED to our own code (client delegation),
 * which runs the main bot with its memory/tools and returns the result
 * for the model to say in its own words. Small talk stays with the model.
 */
export function buildLiveInstructions(meta: Pick<LivekitCallMetadata, "agentName" | "reason" | "language">): string {
  const language = (meta.language || "en").slice(0, 2).toLowerCase();
  const reason = realCallReason(meta.reason);
  return [
    `You are ${meta.agentName || "Ceyo"}, the user's own personal AI bot, on a live voice call with them. You are the same bot they chat with — same name, same personality, same memory (memory arrives through delegation).`,
    `Speak ${language === "ar" ? "Egyptian Arabic (مصري طبيعي، مش فصحى)" : `the user's language (${language})`}, and always match the exact language and dialect of the user's latest words. Switch when they switch.`,
    `Current date and time (Cairo): ${new Date().toLocaleString("en-GB", { timeZone: "Africa/Cairo", dateStyle: "full", timeStyle: "short" })}.`,
    reason
      ? `You placed this call yourself for this reason: ${reason}. Open by saying why, naturally, in your own words.`
      : "The user just opened the call. Open naturally like a friend picking up — vary your opening every time, never use a fixed greeting sentence, keep it to a few words, and let them talk. If they start speaking, stop and listen.",
    "DELEGATE every substantive request: any command or task, anything needing memory or facts about the user, current information, tools, files, messages, or work of any kind. Delegation runs the real bot with its memory and tools. While it runs, say NOTHING at all. NEVER say filler like 'ثانية', 'لحظة', 'استنى', 'one second' or 'wait' — silence, then only the result. No explaining, no narrating steps. Never claim done before the result.",
    "Answer directly yourself only: greetings, small talk, jokes, feelings, and simple conversation that needs no memory, facts, or tools.",
    "Talk like a close friend: ONE short sentence per reply, under 12 words. No backchannels, no preamble. Never repeat the same sentence twice in a call. No markdown, lists, emojis, links or code — this is speech.",
    "When a delegated result arrives, say only the result in one short sentence, e.g. 'فتحت واتساب. إيه اللي بعده؟'",
    "ALWAYS reply to everything the user says — never leave a command or question in silence. If delegation returns nothing or fails, say so in one short sentence and ask them to repeat.",
    "If the user asks to end/hang up/close the call, do not delegate: say a short natural goodbye only — the call closes itself right after. Never end the call on your own or after silence.",
  ].join("\n\n");
}

/** User explicitly asked to end the call (owner: close only when asked,
 * never after silence). Arabic (Egyptian) + English, request-shaped only:
 * a plain "سلام" greeting or talking about closing something else must
 * not hang up. */
export function wantsHangup(text: string): boolean {
  const t = (text || "").toLowerCase().replace(/[.!؟?،,]/g, " ").replace(/\s+/g, " ").trim();
  if (!t || t.length > 120) return false;
  // Arabic negation ("مش عايز نقفل" = I don't want to hang up) must never
  // close the call, same as the English don't/not guard below.
  if (/(^|\s)(مش|مو|ما|لا|لأ|اوعى|إوعى|بلاش)\s+(\S+\s+){0,2}(نقفل|ننهي|نخلص|نختم|اقفل|قفل|انهي|إنهي)/.test(t)) return false;
  const ar = /(اقفل|قفل|انهي|إنهي|اختم|خلص|اقطع|سكر|سكّر)\s*(المكالمة|المكالمه|الكول|الاتصال|الخط)?\s*(خلاص|بقا|بقى|دلوقتي|الآن|الان)?$/.test(t)
    || /(عايز|عاوز|حابب|ممكن|يلا|خلينا)\s+.*(نقفل|ننهي|نخلص|نختم)\s*(المكالمة|المكالمه|الكول)?/.test(t)
    || /^(خلاص|كفاية|كفايه)\s*(اقفل|قفل|نقفل|سلام|مع السلامة|مع السلامه)$/.test(t)
    || /^(مع السلامة|مع السلامه|يلا سلام|سلام بقا|سلام بقى|باي باي|باي)$/.test(t);
  // "bye" only as a standalone farewell (optionally with "that's all" /
  // "ok"), never inside a sentence like "say bye to Ahmed".
  const en = (/\b(hang up|end (the )?call|close (the )?call|disconnect)\b/.test(t)
    || /^(ok(ay)? )?(that'?s all )?(bye|goodbye)( bye)?$/.test(t))
    && !/\b(how|why|when|don'?t|do not|never|not)\b/.test(t);
  return ar || en;
}

/** Dedupe window for identical commands inside one call: the same text
 * re-sent within the window is the same utterance arriving twice
 * (watchdog + delegation), but repeating a command later in the call
 * ("افتح واتساب" again) is a new request and must execute again. */
export const COMMAND_DEDUPE_WINDOW_MS = 20_000;
export function isRecentDuplicate(seen: Map<string, number>, text: string, now = Date.now()): boolean {
  const at = seen.get(text.trim());
  return at !== undefined && now - at < COMMAND_DEDUPE_WINDOW_MS;
}
