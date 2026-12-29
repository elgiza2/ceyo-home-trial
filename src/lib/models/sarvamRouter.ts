/**
 * Sarvam Token Factory model picks for Ceyo agents.
 * Prices and capabilities from GET https://api.sarvam.ai/v2/models and
 * https://docs.sarvam.ai/api/getting-started/pricing.md (Dec 2026).
 *
 * Text, including Arabic and every role, starts on sarvam-105b (₹10/₹25).
 * Images and the vision role cannot use 105b, so those turns start on
 * glm5.3-flash and fall back to deepseekv4.1-flash-1214.
 */
import type { ModelRole } from "./modelRouter";

export const SARVAM_CHAT_URL = "https://api.sarvam.ai/v2/chat/completions";
export const SARVAM_ENV = "SARVAM_API_KEY";

export const SARVAM_MODELS = {
  /** Cheapest flagship: tools, 128K, English + Indic. ₹10 / ₹25 per 1M. */
  flagship: "sarvam-105b",
  /** Cheapest vision+tools open-weight lane. ₹13.5 / ₹45 per 1M. */
  flash: "glm5.3-flash",
  /** Newer DeepSeek flash checkpoint, vision+tools. ₹14 / ₹55 per 1M. */
  deepseek: "deepseekv4.1-flash-1214",
} as const;

export type SarvamNeed = {
  role: ModelRole;
  hasImages: boolean;
  arabic: boolean;
};

const ARABIC = /[\u0600-\u06FF]/;

export function textLooksArabic(text: string): boolean {
  return ARABIC.test(text);
}

export function messagesLookArabic(messages: unknown): boolean {
  if (!Array.isArray(messages)) return false;
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i] as { role?: string; content?: unknown };
    if (m?.role !== "user") continue;
    if (typeof m.content === "string") return textLooksArabic(m.content);
    if (Array.isArray(m.content)) {
      return m.content.some((p) => typeof (p as { text?: string })?.text === "string" && textLooksArabic((p as { text: string }).text));
    }
  }
  return false;
}

export function messagesHaveImages(messages: unknown): boolean {
  if (!Array.isArray(messages)) return false;
  return messages.some((m) => {
    const content = (m as { content?: unknown })?.content;
    return Array.isArray(content) && content.some((p) => (p as { type?: string; image_url?: { url?: string } })?.type === "image_url" || typeof (p as { image_url?: { url?: string } })?.image_url?.url === "string");
  });
}

/** True when every image is a data URI. Sarvam vision rejects remote URLs. */
export function imagesAreInlineData(messages: unknown): boolean {
  if (!Array.isArray(messages)) return true;
  for (const m of messages) {
    const content = (m as { content?: unknown })?.content;
    if (!Array.isArray(content)) continue;
    for (const p of content) {
      const url = (p as { image_url?: { url?: string } })?.image_url?.url;
      if (typeof url === "string" && !url.startsWith("data:")) return false;
    }
  }
  return true;
}

/** Ordered Sarvam models for this step. Empty means skip Sarvam and use fallback providers. */
export function sarvamModelsFor(need: SarvamNeed): string[] {
  if (need.hasImages || need.role === "vision") return [SARVAM_MODELS.flash, SARVAM_MODELS.deepseek];
  return [SARVAM_MODELS.flagship, SARVAM_MODELS.flash, SARVAM_MODELS.deepseek];
}

/** Map Ceyo's reasoning_effort onto the cheap default for each Sarvam model.
 * Callers currently send "medium" or "low" on every turn, so those values
 * are treated as the generic default, not an explicit request for more
 * reasoning. Only an explicit "high" on coding/orchestrator work raises
 * effort, and even then it is capped. */
export function sarvamReasoningEffort(model: string, requested?: string, role?: ModelRole): string | undefined {
  const explicitHigh = requested === "high" && (role === "coding" || role === "orchestrator");
  if (model === SARVAM_MODELS.flagship) return explicitHigh ? "medium" : "none";
  if (model === SARVAM_MODELS.flash) return "low";
  if (model === SARVAM_MODELS.deepseek) return explicitHigh ? "low" : "none";
  return undefined;
}
