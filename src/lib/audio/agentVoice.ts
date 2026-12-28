import type { Voice } from "./voiceSchema";

export type AgentVoiceSettings = { voice: string; language: string; speed: number; autoVoiceId?: string; voiceName?: string };
export type RecordingOrigin = { voiceOrigin?: "recording"; recordingId?: string };

export function resolveLanguage(setting: string, userLanguage: string) {
  const aliases: Record<string, string> = { English: "en", "العربية": "ar", Español: "es", Français: "fr", Deutsch: "de" };
  const clean = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const s = clean(setting);
  // Stored settings arrive in any case ("auto", "AUTO", " system "): treating
  // only exact "Auto" as automatic resolved the language to "auto", which has
  // no native voice pool, so the bot went silent.
  const raw = !s || /^(auto|system|default)$/i.test(s) ? clean(userLanguage) : aliases[s] || s;
  const code = raw.toLowerCase().split(/[-_]/)[0];
  return /^[a-z]{2,3}$/.test(code) ? code : "en";
}

export function assignAgentVoices(voices: Voice[], agentIds: string[], existing: Record<string, string> = {}) {
  const sorted = [...voices].sort((a, b) => a.id.localeCompare(b.id));
  const ids = [...new Set(agentIds)].sort();
  const assigned: Record<string, string> = { ...existing };
  const used = new Set(Object.values(existing));
  for (const id of ids) {
    if (assigned[id]) continue;
    let hash = 0;
    for (const c of id) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
    if (!sorted.length) break;
    let index = hash % sorted.length;
    for (let n = 0; n < sorted.length && used.has(sorted[index].id); n++) index = (index + 1) % sorted.length;
    assigned[id] = sorted[index].id;
    used.add(sorted[index].id);
  }
  return assigned;
}

export function resolveVoice(voices: Voice[], agentId: string, agentIds: string[], settings: AgentVoiceSettings, userLanguage: string) {
  const language = resolveLanguage(settings.language, userLanguage);
  // Phase 4: catalogue voices are native speakers of their language. A
  // language NEVER falls back to another language's voice — no match means
  // no voice (honest empty), and a stored voice is honoured only when it
  // belongs to the resolved language.
  const pool = voicesForLanguage(voices, language);
  const explicit = pool.find((v) => v.id === settings.voice) || pool.find((v) => v.id === settings.autoVoiceId);
  const voiceId = explicit?.id || (pool.length ? assignAgentVoices(pool, [...agentIds, agentId])[agentId] : "") || "";
  return { language, voiceId };
}

export function voicesForLanguage(voices: Voice[], language: string) {
  return voices.filter(v => resolveLanguage(v.language, "en") === resolveLanguage(language, "en"));
}

export function prefersVoiceReply(origin?: string, text = "") {
  return origin === "recording" && Boolean(text.trim()) && !/```/.test(text) && text.length <= 5000;
}

/** Edit-bot voice choice: a displayed name resolves to the catalogue UUID
 *  plus the name to display; a name outside the catalogue never saves a
 *  fake voice (caller keeps the stored one). */
export function resolveVoiceChoice(choice: string, voices: Voice[]): { id: string; name: string } | null {
  const wanted = (choice || "").trim().toLowerCase();
  if (!wanted || wanted === "not set" || wanted === "auto" || wanted === "automatic") return null;
  const hit = voices.find((v) => v.id === choice.trim()) || voices.find((v) => v.name.trim().toLowerCase() === wanted);
  return hit ? { id: hit.id, name: hit.name } : null;
}

/** A raw catalogue UUID never displays as a voice name. */
export function displayVoiceName(settings: Pick<AgentVoiceSettings, "voice" | "voiceName">): string {
  if (settings.voiceName?.trim()) return settings.voiceName.trim();
  const voice = (settings.voice || "").trim();
  if (!voice || voice === "Not set") return "Default";
  return /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(voice) ? "Custom voice" : voice;
}

export function voiceLanguageCode(label: string): string {
  if (/^(auto|system|default|automatic)$/i.test((label || "").trim())) return "auto";
  return resolveLanguage(label, "en");
}

export function voiceLanguageLabel(code: string): string {
  const labels: Record<string, string> = { ar: "العربية", en: "English", fr: "Français", es: "Español", de: "Deutsch", auto: "Automatic" };
  return labels[voiceLanguageCode(code)] || code;
}
