/**
 * Server-only file speech through LiveKit Inference (no Deepgram/Cartesia calls).
 *
 * - One-shot TTS: Inference TTS `synthesize()` → WAV bytes.
 * - File STT: Inference STT `stream()` over 16 kHz mono PCM → text + word timings.
 *   The Inference STT has no batch `recognize()` (it throws), so one-shot audio
 *   goes through a stream: push the frame, flush to finalize, end input, read
 *   the transcript events until the stream closes.
 *
 * The Agents SDK is imported lazily inside each call so a missing/broken native
 * layer fails only the voice request (503), never app boot. The imports carry
 * `/* @vite-ignore *\/` so the bundler never tries to bundle the native
 * rtc-node `.node` binary into the serverless Nitro output — it stays a
 * runtime import, resolved from node_modules on Node hosts. Callers may inject
 * fake plugin factories (`deps`) in tests so the real SDK is never loaded there.
 */
import type { AudioFrame } from "@livekit/rtc-node";
import type { stt as livekitStt } from "@livekit/agents";
import type { LivekitCredentials } from "./credentials.server";
import { sttLanguageFor, LIVEKIT_STT_MODEL, LIVEKIT_TTS_FALLBACK_MODEL, LIVEKIT_TTS_MODEL, cleanForSpeech } from "./session";

export const LIVEKIT_TTS_UNAVAILABLE = "Voice service unavailable. Please try again.";
export const LIVEKIT_STT_UNAVAILABLE = "Could not transcribe the recording.";
export const LIVEKIT_QUOTA_MESSAGE = "Voice credit or request limit reached. Check the LiveKit project.";

export type WordTiming = { text: string; start: number; end: number };

export type TimedTranscript = { text: string; startTime?: number; endTime?: number };

type SynthFrame = {
  frame: { data: Int16Array; sampleRate: number };
  timedTranscripts?: TimedTranscript[];
};

type SynthStream = AsyncIterable<SynthFrame> & { collect?: () => Promise<{ data: Int16Array; sampleRate: number }> };

export type TtsPlugin = {
  synthesize: (text: string) => SynthStream;
  close?: () => Promise<void> | void;
};

/**
 * One-shot transcription stream: the real SDK `SpeechStream`, or a test fake
 * with the same shape. Typed from the installed `@livekit/agents` STT types so
 * a real Inference STT is assignable without a cast.
 */
export type SttStream = AsyncIterableIterator<livekitStt.SpeechEvent> & {
  pushFrame: (frame: AudioFrame) => void;
  flush: () => void;
  endInput: () => void;
  close: () => Promise<void> | void;
};

export type SttPlugin = {
  stream: (opts?: { language?: string }) => SttStream;
  close?: () => Promise<void> | void;
};

export type SpeechDeps = {
  createTts?: (opts: { model: string; voice: string; language: string; modelOptions?: Record<string, unknown> }) => TtsPlugin;
  createStt?: (opts: { model: string; language: string }) => SttPlugin;
};

/** 16-bit mono PCM WAV. Same container the old Cartesia path returned. */
export function encodeWav(pcm: Int16Array, sampleRate: number): Uint8Array {
  const out = new Uint8Array(44 + pcm.byteLength);
  const v = new DataView(out.buffer);
  const str = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  str(0, "RIFF"); v.setUint32(4, 36 + pcm.byteLength, true); str(8, "WAVE"); str(12, "fmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, "data"); v.setUint32(40, pcm.byteLength, true);
  out.set(new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength), 44);
  return out;
}

/** Parse a 16-bit PCM WAV (mono or stereo → mono mix). Throws on anything else. */
export function decodeWav(bytes: Uint8Array): { pcm: Int16Array; sampleRate: number } {
  if (bytes.length < 44) throw new Error("Upload a WAV recording.");
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const str = (at: number, n: number) => String.fromCharCode(...bytes.subarray(at, at + n));
  if (str(0, 4) !== "RIFF" || str(8, 4) !== "WAVE") throw new Error("Upload a WAV recording.");
  // Walk the RIFF chunks: fmt is not guaranteed to be first (LIST/JUNK/fact
  // chunks may precede it) and odd-sized chunks carry one pad byte, which
  // must be skipped or the data chunk is never found.
  let fmtAt = -1;
  let dataAt = -1;
  let dataLen = 0;
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const id = str(offset, 4);
    const size = v.getUint32(offset + 4, true);
    if (id === "fmt " && size >= 16 && offset + 8 + 16 <= bytes.length) fmtAt = offset + 8;
    if (id === "data") { dataAt = offset + 8; dataLen = size; if (fmtAt >= 0) break; }
    offset += 8 + size + (size % 2);
  }
  if (fmtAt < 0 || dataAt < 0) throw new Error("Upload a WAV recording.");
  const audioFormat = v.getUint16(fmtAt, true);
  const channels = v.getUint16(fmtAt + 2, true);
  const sampleRate = v.getUint32(fmtAt + 4, true);
  const bitsPerSample = v.getUint16(fmtAt + 14, true);
  if (audioFormat !== 1 || bitsPerSample !== 16 || channels < 1 || channels > 2 || !sampleRate) {
    throw new Error("Upload a 16-bit PCM WAV recording.");
  }
  const total = Math.min(dataLen, bytes.length - dataAt);
  const frames = Math.floor(total / 2 / channels);
  const pcm = new Int16Array(frames);
  for (let i = 0; i < frames; i++) {
    if (channels === 1) pcm[i] = v.getInt16(dataAt + i * 2, true);
    else pcm[i] = Math.round((v.getInt16(dataAt + i * 4, true) + v.getInt16(dataAt + i * 4 + 2, true)) / 2);
  }
  return { pcm, sampleRate };
}

async function loadInference(): Promise<typeof import("@livekit/agents")> {
  try {
    // @vite-ignore: @livekit/agents pulls the native rtc-node binding, which
    // cannot be bundled into the serverless Nitro output — keep it a runtime
    // import (see makeAudioFrame).
    return await import(/* @vite-ignore */ "@livekit/agents");
  } catch {
    throw new Error("LiveKit voice engine is unavailable in this environment.");
  }
}

/** Real rtc-node AudioFrame for the STT stream (pure-JS constructor, native binding loaded on import). */
async function makeAudioFrame(input: { pcm: Int16Array; sampleRate: number }): Promise<AudioFrame> {
  // @vite-ignore: the native rtc-node binding ships a `.node` binary that
  // rolldown cannot load — never let the bundler trace this import.
  const { AudioFrame } = await import(/* @vite-ignore */ "@livekit/rtc-node").catch(() => {
    throw new Error("LiveKit voice engine is unavailable in this environment.");
  });
  return new AudioFrame(input.pcm, input.sampleRate, 1, input.pcm.length);
}

export async function synthesizeSpeech(
  creds: LivekitCredentials,
  input: { text: string; voiceId: string; language: string; speed?: number; emotion?: string; timestamps?: boolean },
  deps: SpeechDeps = {},
): Promise<{ wav: Uint8Array; sampleRate: number; durationSeconds: number; words: WordTiming[] }> {
  const modelOptions: Record<string, unknown> = {};
  if (input.timestamps) modelOptions.add_timestamps = true;
  if (input.speed !== undefined) modelOptions.speed = input.speed;
  if (input.emotion) modelOptions.emotion = input.emotion;
  // fa/sw sentinel voices speak through Inworld tts-2 (no native Cartesia
  // voice exists); everything else is Cartesia sonic-3.6 with the stored id.
  const inworld = input.voiceId.startsWith("inworld:");
  const model = inworld ? LIVEKIT_TTS_FALLBACK_MODEL : LIVEKIT_TTS_MODEL;
  const voice = inworld ? "" : input.voiceId;
  const spokenText = cleanForSpeech(input.text) || input.text;

  let tts: TtsPlugin;
  if (deps.createTts) {
    tts = deps.createTts({ model, voice, language: input.language, modelOptions });
  } else {
    const { inference } = await loadInference();
    tts = new inference.TTS({
      model,
      voice: voice || undefined,
      language: input.language,
      apiKey: creds.apiKey,
      apiSecret: creds.apiSecret,
      modelOptions: modelOptions as never,
    });
  }
  try {
    const stream = tts.synthesize(spokenText);
    const chunks: Int16Array[] = [];
    let sampleRate = 24000;
    const words: WordTiming[] = [];
    const seenWords = new Set<string>();
    for await (const item of stream) {
      sampleRate = item.frame.sampleRate || sampleRate;
      if (item.frame.data.length) chunks.push(item.frame.data);
      for (const w of item.timedTranscripts || []) {
        const key = `${w.text}|${w.startTime ?? -1}|${w.endTime ?? -1}`;
        if (seenWords.has(key)) continue;
        seenWords.add(key);
        words.push({ text: w.text, start: w.startTime ?? 0, end: w.endTime ?? w.startTime ?? 0 });
      }
    }
    const total = chunks.reduce((n, c) => n + c.length, 0);
    const pcm = new Int16Array(total);
    let offset = 0;
    for (const c of chunks) { pcm.set(c, offset); offset += c.length; }
    if (!total) throw new Error(LIVEKIT_TTS_UNAVAILABLE);
    words.sort((a, b) => a.start - b.start);
    return { wav: encodeWav(pcm, sampleRate), sampleRate, durationSeconds: total / sampleRate, words };
  } finally {
    try { await tts.close?.(); } catch { /* already closed */ }
  }
}

export async function transcribePcm(
  creds: LivekitCredentials,
  input: { pcm: Int16Array; sampleRate: number },
  deps: SpeechDeps = {},
  language = "ar",
): Promise<{ text: string; words: WordTiming[]; language?: string }> {
  // User's language monolingual (ar-EG for Arabic); "multi" excludes Arabic.
  const sttLanguage = sttLanguageFor(language);
  let stt: SttPlugin;
  if (deps.createStt) {
    stt = deps.createStt({ model: LIVEKIT_STT_MODEL, language: sttLanguage });
  } else {
    const { inference } = await loadInference();
    stt = new inference.STT({
      model: LIVEKIT_STT_MODEL,
      language: sttLanguage,
      apiKey: creds.apiKey,
      apiSecret: creds.apiSecret,
    });
  }
  // Inference STT has no batch recognize() — one-shot audio goes through a
  // stream: push the frame, flush to finalize, end input, read the transcript
  // events until the stream closes.
  const stream = stt.stream({ language: sttLanguage });
  try {
    stream.pushFrame(await makeAudioFrame(input));
    stream.flush();
    stream.endInput();
    // SpeechEventType.FINAL_TRANSCRIPT = 2: each final event is one finished
    // segment, and the complete transcript is the finals joined (SDK docs).
    // Keeping only the last event dropped every earlier segment of a longer
    // recording. Interim events are partial prefixes of the NEXT segment, so
    // they are only a fallback when no final ever arrives.
    const FINAL_TRANSCRIPT = 2;
    const finals: string[] = [];
    let words: WordTiming[] = [];
    let interimText = "";
    let interimWords: WordTiming[] = [];
    for await (const event of stream) {
      const alt = event.alternatives?.[0];
      if (!alt?.text?.trim()) continue;
      const timed = (alt.words || []).map((w) => ({
        text: w.text,
        start: w.startTime ?? 0,
        end: w.endTime ?? w.startTime ?? 0,
      }));
      if ((event as { type?: number }).type === FINAL_TRANSCRIPT) {
        finals.push(alt.text.trim());
        words = [...words, ...timed];
      } else {
        interimText = alt.text.trim();
        interimWords = timed;
      }
    }
    return finals.length
      ? { text: finals.join(" "), words }
      : { text: interimText, words: interimWords };
  } finally {
    try { await stream.close(); } catch { /* already closed */ }
    try { await stt.close?.(); } catch { /* already closed */ }
  }
}
