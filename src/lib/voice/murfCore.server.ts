// Murf AI text-to-speech (server only). Key pool: provider "murf" in
// provider_api_keys, else MURF_API_KEY env. Fail-soft: returns null when
// no key is configured or Murf errors, so callers can fall back to
// ElevenLabs / browser speech. Docs: https://murf.ai/api/docs
import { providerKey } from "@/lib/keys/providerKey.server";

export interface MurfSpeechResult {
  audioUrl: string;
  audioLengthInSeconds: number | null;
  consumedCharacterCount: number | null;
  remainingCharacterCount: number | null;
  voiceId: string;
}

const DEFAULT_VOICE_ID = "en-US-terrell";
const MURF_GENERATE_URL = "https://api.murf.ai/v1/speech/generate";

export async function murfGenerateSpeech(input: {
  text: string;
  voiceId?: string;
  style?: string;
  rate?: number;
  pitch?: number;
  format?: "MP3" | "WAV" | "FLAC" | "ALAW" | "ULAW";
  sampleRate?: number;
}): Promise<MurfSpeechResult | null> {
  const text = (input.text || "").trim();
  if (!text) return null;
  const key = await providerKey("murf");
  if (!key) return null;
  const voiceId = input.voiceId || process.env.MURF_VOICE_ID || DEFAULT_VOICE_ID;
  try {
    const res = await fetch(MURF_GENERATE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", "api-key": key },
      body: JSON.stringify({
        text: text.slice(0, 3000),
        voiceId,
        style: input.style || "Conversational",
        rate: input.rate ?? 0,
        pitch: input.pitch ?? 0,
        format: input.format || "MP3",
        sampleRate: input.sampleRate || 24000,
        channelType: "MONO",
      }),
      signal: AbortSignal.timeout(30000),
    });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    const audioUrl = typeof data?.audioFile === "string" ? data.audioFile : "";
    if (!audioUrl) return null;
    const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
    return {
      audioUrl,
      audioLengthInSeconds: num(data?.audioLengthInSeconds),
      consumedCharacterCount: num(data?.consumedCharacterCount),
      remainingCharacterCount: num(data?.remainingCharacterCount),
      voiceId,
    };
  } catch {
    return null;
  }
}

export async function murfConfigured(): Promise<boolean> {
  return Boolean(await providerKey("murf"));
}
