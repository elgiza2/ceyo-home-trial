import type { Computer } from "./e2b.server";
import { montageInput, montageScript } from "./montage";
import { motionInput, motionScript } from "./motion";
import { synthesizeVoiceover } from "@/lib/audio/voiceover.server";
import { groupWords } from "./wordTiming";

type Save = (input: { path: string; name: string; mime: string }) => Promise<string>;

/** Spoken-copy options every video tool accepts alongside its render input. */
export type VoiceoverOptions = {
  script?: string;
  voiceover_text?: string;
  language?: string;
  gender?: string;
  accent?: string;
  speed?: number;
  emotion?: string;
  /** Set false only when the user explicitly wants a silent/music-only video. */
  voiceover?: boolean;
};

const cleanText = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "");
export const detectSpeechLanguage = (text: string, given?: unknown) =>
  typeof given === "string" && /^[a-z]{2}$/.test(given) ? given : /[\u0600-\u06FF]/.test(text) ? "ar" : "en";

/** Narration copy derived from what is already on screen, when no script was given. */
export function narrationTextFromScenes(scenes: unknown): string {
  if (!Array.isArray(scenes)) return "";
  const parts: string[] = [];
  for (const s of scenes as any[]) {
    if (!s || typeof s !== "object") continue;
    for (const v of [s.title, s.subtitle, s.reply, s.button]) if (cleanText(v)) parts.push(cleanText(v));
    if (Array.isArray(s.cards)) for (const c of s.cards) { if (cleanText(c?.title)) parts.push(cleanText(c.title)); if (cleanText(c?.body)) parts.push(cleanText(c.body)); }
  }
  return [...new Set(parts)].join(". ").slice(0, 3000);
}
export const narrationTextFromCaptions = (captions: unknown): string =>
  Array.isArray(captions) ? captions.map((c: any) => cleanText(typeof c === "string" ? c : c?.text)).filter(Boolean).join(". ").slice(0, 3000) : "";

type NarrationResult =
  | { path: string; duration: number; captions: { text: string; start: number; end: number }[]; error?: undefined }
  | { path?: undefined; duration?: undefined; captions?: undefined; error: string };

/**
 * A rendered video must not come back silent just because the model forgot
 * create_voiceover: synthesize narration (LiveKit Inference TTS, already the
 * app's voice provider) from the script/captions/scene text and hand the
 * renderer a WAV path. TTS failure never kills the render — the video is
 * delivered with an honest silent note naming the reason (e.g. no LiveKit key).
 */
export async function ensureNarration(computer: Computer, opts: VoiceoverOptions, fallbackText: string, name = "auto_voice.wav"): Promise<NarrationResult> {
  const text = cleanText(opts.script) || cleanText(opts.voiceover_text) || cleanText(fallbackText);
  if (!text) return { error: "no spoken script, captions or scene text to narrate" };
  try {
    const voice = JSON.parse(await createVoiceover(computer, {
      text, language: detectSpeechLanguage(text, opts.language),
      gender: opts.gender, accent: opts.accent, speed: opts.speed, emotion: opts.emotion, name,
    }));
    const captions = (voice.captions as { text: string; start: number; end: number }[]).map((c) => ({ text: c.text, start: c.start, end: c.end }));
    return { path: voice.path, duration: voice.duration, captions };
  } catch (e) {
    return { error: String((e as Error)?.message || e).slice(0, 300) };
  }
}

const splitVoiceover = (raw: any): { rest: any; voice: VoiceoverOptions } => {
  const { script, voiceover_text, language, gender, accent, speed, emotion, voiceover, ...rest } = raw ?? {};
  return { rest, voice: { script, voiceover_text, language, gender, accent, speed, emotion, voiceover } };
};

/** Stretch scenes (within their per-scene cap) so narration is not trimmed mid-sentence. */
export function scaleScenesToVoice<T extends { duration?: number }>(scenes: T[], voiceSeconds: number, offset: number, maxPerScene: number, maxTotal = Infinity): T[] {
  const total = scenes.reduce((t, s) => t + (s.duration || 0), 0);
  const need = Math.min(voiceSeconds + offset + 0.8, maxTotal);
  if (!total || total >= need) return scenes;
  const scale = need / total;
  return scenes.map((s) => ({ ...s, duration: Math.min(maxPerScene, Math.round((s.duration || 3) * scale * 10) / 10) }));
}

const silentNote = (error?: string) =>
  error ? `This video is SILENT — voiceover could not be added (${error}). Tell the user plainly; do not claim it has narration.` : "This video is silent (no voiceover requested).";

/** Render and export in one tool so the task cannot close before delivery. */
export async function createVideoMontage(computer: Computer, raw: unknown, save: Save) {
  const { rest, voice } = splitVoiceover(raw);
  let input = montageInput.parse(rest);
  let voiceError: string | undefined;
  let narrated = Boolean(input.narration);
  if (!input.narration && voice.voiceover !== false) {
    const n = await ensureNarration(computer, voice, narrationTextFromCaptions(input.captions), "montage_voice.wav");
    if (n.path) {
      narrated = true;
      input = montageInput.parse({ ...input, narration: n.path, scenes: scaleScenesToVoice(input.scenes, n.duration, 0, 30, 119) });
    } else voiceError = n.error;
  }
  const ready = await computer.prepareMedia();
  if (!ready.ok) throw new Error(ready.output);
  const result = await computer.run(montageScript(input), "python", 300000);
  if (!result.ok) throw new Error(result.output.slice(-1800));
  const lines = result.output.trim().split("\n");
  let metadata: { path: string; name: string; mime: string; duration: number; width: number; height: number; has_audio: boolean } | undefined;
  for (const line of lines) {
    try { const value = JSON.parse(line); if (value.path === `/home/user/${input.name}` && value.mime === "video/mp4") metadata = value; } catch { /* other execution output */ }
  }
  if (!metadata) throw new Error("Renderer did not confirm a video file; nothing was exported.");
  const artifact = JSON.parse(await save({ path: metadata.path, name: input.name, mime: "video/mp4" }));
  return JSON.stringify({ ...artifact, duration: metadata.duration, width: metadata.width, height: metadata.height, has_audio: metadata.has_audio, narration: narrated && metadata.has_audio, voiceover_error: voiceError, instruction: `Video saved privately; the chat displays its file card. ${narrated && metadata.has_audio ? "Voiceover narration mixed (music ducked under it)." : metadata.has_audio ? "Music only, no voiceover." : silentNote(voice.voiceover === false ? undefined : voiceError)} Source-clip audio is removed. No image/video generation model used.` });
}

/** Professional narration: generated with LiveKit Inference TTS, placed on the task computer for the renderers. */
export async function createVoiceover(computer: Computer, raw: unknown) {
  const v = await synthesizeVoiceover(raw);
  const path = `/home/user/${v.input.name}`;
  await computer.writeFile(path, v.wav, "audio/wav");
  const captions = groupWords(v.words.map((w) => ({ word: w.text, start: w.start, end: w.end })), 5);
  return JSON.stringify({ path, duration: v.duration, language: v.input.language, voice: v.voice.name, voice_id: v.voice.id, words: v.words.length, captions, instruction: `Narration saved at ${path}. Use it as narration in create_motion_video or create_video_montage; make scene durations add up to at least duration + narration_offset + 1 s. Captions are relative to the voice start: add narration_offset (motion) or the scene start (montage). Reuse voice_id for every line of the same video. To deliver the audio alone, export_file it.` });
}

/** Glass motion-graphics render and export in one tool so delivery cannot be skipped. */
export async function createMotionVideo(computer: Computer, raw: unknown, save: Save) {
  const { rest, voice } = splitVoiceover(raw);
  let input = motionInput.parse(rest);
  let voiceError: string | undefined;
  let narrated = Boolean(input.narration);
  if (!input.narration && voice.voiceover !== false) {
    const fallback = narrationTextFromCaptions(input.captions) || narrationTextFromScenes(input.scenes);
    const n = await ensureNarration(computer, voice, fallback, "motion_voice.wav");
    if (n.path) {
      narrated = true;
      const offset = input.narration_offset;
      const scenes = scaleScenesToVoice(input.scenes, n.duration, offset, 20, 59);
      const total = scenes.reduce((t, s) => t + (s.duration || 0), 0);
      input = motionInput.parse({
        ...input, narration: n.path, scenes,
        // Captions past the (capped) video length would fail validation and
        // kill the render; drop only those instead.
        captions: input.captions.length ? input.captions.filter((c) => c.end <= total) : n.captions.map((c) => ({ ...c, start: c.start + offset, end: c.end + offset })).filter((c) => c.end <= total),
      });
    } else voiceError = n.error;
  }
  const ready = await computer.prepareMedia();
  if (!ready.ok) throw new Error(ready.output);
  const result = await computer.run(motionScript(input), "python", 300000);
  if (!result.ok) throw new Error(result.output.slice(-1800));
  let metadata: { path: string; duration: number; width: number; height: number; has_audio: boolean; narration: boolean; music: string } | undefined;
  for (const line of result.output.trim().split("\n")) {
    try { const value = JSON.parse(line); if (value.path === `/home/user/${input.name}` && value.mime === "video/mp4") metadata = value; } catch { /* other output */ }
  }
  if (!metadata) throw new Error("Renderer did not confirm a video file; nothing was exported.");
  const artifact = JSON.parse(await save({ path: metadata.path, name: input.name, mime: "video/mp4" }));
  const hasVoice = Boolean(metadata.narration);
  return JSON.stringify({ ...artifact, duration: metadata.duration, width: metadata.width, height: metadata.height, narration: hasVoice, music: metadata.music, voiceover_error: voiceError, instruction: `Video saved privately; the chat displays its file card. ${hasVoice ? "Voiceover mixed with ducked music." : silentNote(voice.voiceover === false ? undefined : voiceError || "renderer reported no narration track")}` });
}

/** Promo slides: narration from the captions/script is mixed over ducked music. */
export async function createPromoVideo(computer: Computer, raw: unknown) {
  const { promoInput, promoVideoScript } = await import("./promoVideo");
  const { rest, voice } = splitVoiceover(raw);
  const input = promoInput.parse(rest);
  let narration: string | undefined;
  let voiceError: string | undefined;
  if (voice.voiceover !== false) {
    const n = await ensureNarration(computer, voice, narrationTextFromCaptions(input.captions), "promo_voice.wav");
    if (n.path) narration = n.path; else voiceError = n.error;
  }
  const ready = await computer.prepareMedia();
  if (!ready.ok) throw new Error(ready.output);
  const out = await computer.run(promoVideoScript({ ...input, narration }), "python", 300000);
  if (!out.ok) throw new Error(out.output.slice(0, 1500));
  let meta: Record<string, unknown> = {};
  for (const line of out.output.trim().split("\n")) { try { const v = JSON.parse(line); if (v.path === "/home/user/promo.mp4") meta = v; } catch { /* log line */ } }
  return JSON.stringify({ ...meta, path: "/home/user/promo.mp4", narration: Boolean(narration), voiceover_error: voiceError, instruction: `Promo video rendered at /home/user/promo.mp4 — export_file it now. ${narration ? "Voiceover narration mixed over the music." : silentNote(voice.voiceover === false ? undefined : voiceError)}` });
}

/** HTML→MP4 with the same auto-voiceover: script/captions become the audio track. */
export async function createHtmlVideo(computer: Computer, raw: unknown, save: Save) {
  const { htmlVideoJob } = await import("./htmlVideo");
  const { rest, voice } = splitVoiceover(raw);
  let jobInput = { ...(rest as any) };
  let voiceError: string | undefined;
  let narrated = false;
  if (!jobInput.audio_url && !jobInput.narration && voice.voiceover !== false) {
    const n = await ensureNarration(computer, voice, narrationTextFromCaptions(jobInput.captions), "html_voice.wav");
    if (n.path) { narrated = true; jobInput = { ...jobInput, narration: n.path, duration: Math.max(Number(jobInput.duration) || 8, Math.min(90, Math.ceil(n.duration + 1))) }; }
    else voiceError = n.error;
  }
  const ready = await computer.prepareVideoStack();
  if (!ready.ok) throw new Error(ready.output.slice(-1500));
  const job = htmlVideoJob(jobInput);
  const out = await computer.run(job.script, "bash", 300000);
  if (!out.ok) throw new Error(out.output.slice(-2000));
  const artifact = JSON.parse(await save({ path: job.out, name: job.name, mime: "video/mp4" }));
  return JSON.stringify({ ...artifact, narration: narrated, voiceover_error: voiceError, instruction: `Video saved privately; the chat displays its file card. ${narrated ? "Voiceover narration is the audio track." : jobInput.audio_url ? "Supplied audio track mixed; no voiceover." : silentNote(voice.voiceover === false ? undefined : voiceError)}` });
}

/** One-call promo: narration first, then motion scenes timed to it, rendered and delivered together. */
export async function createFullVideo(computer: Computer, raw: any, save: Save) {
  const { script, language, gender, accent, speed, emotion, scenes, name, ...rest } = raw ?? {};
  if (!script || !Array.isArray(scenes) || !scenes.length) throw new Error("Write the spoken script and the scenes, then call again.");
  const voice = JSON.parse(await createVoiceover(computer, { text: script, language: detectSpeechLanguage(String(script), language), gender, accent, speed, emotion, name: "full_voice.wav" }));
  const offset = 0.3;
  const need = Math.min(voice.duration + offset + 1, 59);
  const total = scenes.reduce((t: number, s: any) => t + (Number(s.duration) || 3), 0);
  const scale = total < need ? need / total : 1;
  const timed = scenes.map((s: any) => ({ ...s, duration: Math.min(20, Math.round((Number(s.duration) || 3) * scale * 10) / 10) }));
  // Voiceover captions carry a `words` array (karaoke timings) that the
  // strict motion caption schema rejects — strip it, keep text/start/end.
  const totalTimed = timed.reduce((t: number, s: any) => t + s.duration, 0);
  const captions = (voice.captions as { text: string; start: number; end: number }[]).map((c) => ({ text: c.text, start: c.start + offset, end: c.end + offset })).filter((c) => c.end <= totalTimed);
  return createMotionVideo(computer, { ...rest, scenes: timed, captions, narration: voice.path, narration_offset: offset, name: name || "video.mp4" }, save);
}
