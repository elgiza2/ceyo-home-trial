/**
 * Sarvam Token Factory model picks for Ceyo agents.
 * Prices and capabilities from GET https://api.sarvam.ai/v2/models and
 * https://docs.sarvam.ai/api/getting-started/pricing.md (Dec 2026).
 *
 * Official Sarvam chat models cover Indian languages + English, not Arabic.
 * Arabic and vision therefore use the cheapest open-weight Sarvam lane that
 * still supports tools (and images when needed).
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
  if (need.hasImages) return [SARVAM_MODELS.flash, SARVAM_MODELS.deepseek];
  if (need.arabic) return [SARVAM_MODELS.flash, SARVAM_MODELS.deepseek, SARVAM_MODELS.flagship];
  if (need.role === "vision") return [SARVAM_MODELS.flash, SARVAM_MODELS.deepseek];
  if (need.role === "coding" || need.role === "orchestrator") {
    return [SARVAM_MODELS.flagship, SARVAM_MODELS.flash, SARVAM_MODELS.deepseek];
  }
  return [SARVAM_MODELS.flagship, SARVAM_MODELS.flash];
}

/** Map Ceyo's reasoning_effort onto what the chosen Sarvam model accepts. */
export function sarvamReasoningEffort(model: string, requested?: string): string | undefined {
  if (model === SARVAM_MODELS.flagship) {
    if (requested === "none" || requested === "low" || requested === "medium" || requested === "high") return requested;
    return "medium";
  }
  if (model === SARVAM_MODELS.flash) {
    // GLM-5.3 Flash cannot turn reasoning off; medium is not a listed effort.
    if (requested === "low") return "low";
    return "high";
  }
  if (model === SARVAM_MODELS.deepseek) {
    if (requested === "none" || requested === "low" || requested === "high" || requested === "max") return requested;
    return "high";
  }
  return undefined;
}
