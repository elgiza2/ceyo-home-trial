import { describe, expect, it } from "vitest";
import {
  arabicProviderRank,
  arabicSafeModels,
  imagesAreInlineData,
  messagesHaveImages,
  messagesLookArabic,
  sarvamModelsFor,
  sarvamReasoningEffort,
  SARVAM_MODELS,
} from "./sarvamRouter";

describe("sarvam model picks", () => {
  it("uses the cheapest flagship for English agent text", () => {
    expect(sarvamModelsFor({ role: "fast", hasImages: false, arabic: false })[0]).toBe(SARVAM_MODELS.flagship);
  });

  it("skips Sarvam entirely for Arabic (weak Arabic, Chinese-leaking fallbacks)", () => {
    for (const role of ["fast", "web", "coding", "orchestrator", "vision"] as const) {
      expect(sarvamModelsFor({ role, hasImages: false, arabic: true })).toEqual([]);
      expect(sarvamModelsFor({ role, hasImages: true, arabic: true })).toEqual([]);
    }
    for (const role of ["fast", "web", "coding", "orchestrator"] as const) {
      expect(sarvamModelsFor({ role, hasImages: false, arabic: false })).toEqual([
        SARVAM_MODELS.flagship,
        SARVAM_MODELS.flash,
        SARVAM_MODELS.deepseek,
      ]);
    }
  });

  it("uses a vision model when the turn has photos or the vision role", () => {
    expect(sarvamModelsFor({ role: "vision", hasImages: true, arabic: false })).toEqual([
      SARVAM_MODELS.flash,
      SARVAM_MODELS.deepseek,
    ]);
  });

  it("removes Chinese-leaking models from Arabic and ranks Gemini first", () => {
    expect(arabicSafeModels(["gpt-6-luna", "gemini-3-8-flash", "deepseek-v4-1-flash-1017"])).toEqual(["gpt-6-luna", "gemini-3-8-flash"]);
    expect(arabicSafeModels(["databricks-qwen3-next-80b-a3b-instruct", "glm5.3-flash", "qwen-3.8-27b", "minimax-m2.7"])).toEqual([]);
    expect(arabicProviderRank("gemini")).toBe(0);
    expect(arabicProviderRank("meta")).toBeGreaterThan(arabicProviderRank("gemini"));
    for (const banned of ["sarvam", "databricks", "cerebras", "zai", "deepseek", "openrouter"]) {
      expect(arabicProviderRank(banned)).toBe(-1);
    }
  });

  it("defaults reasoning down even when callers pass medium or low", () => {
    expect(sarvamReasoningEffort(SARVAM_MODELS.flagship, "medium")).toBe("none");
    expect(sarvamReasoningEffort(SARVAM_MODELS.flagship, "low", "fast")).toBe("none");
    expect(sarvamReasoningEffort(SARVAM_MODELS.flash, "medium")).toBe("low");
    expect(sarvamReasoningEffort(SARVAM_MODELS.deepseek, "medium")).toBe("none");
    expect(sarvamReasoningEffort(SARVAM_MODELS.deepseek)).toBe("none");
  });

  it("raises effort only for an explicit high ask on coding or orchestrator work", () => {
    expect(sarvamReasoningEffort(SARVAM_MODELS.flagship, "high", "coding")).toBe("medium");
    expect(sarvamReasoningEffort(SARVAM_MODELS.flagship, "high", "orchestrator")).toBe("medium");
    expect(sarvamReasoningEffort(SARVAM_MODELS.flash, "high", "coding")).toBe("low");
    expect(sarvamReasoningEffort(SARVAM_MODELS.deepseek, "high", "orchestrator")).toBe("low");
    expect(sarvamReasoningEffort(SARVAM_MODELS.flagship, "high", "fast")).toBe("none");
    expect(sarvamReasoningEffort(SARVAM_MODELS.flash, "high", "web")).toBe("low");
  });

  it("detects Arabic user text and inline images", () => {
    expect(messagesLookArabic([{ role: "user", content: "ازيك يا بوت" }])).toBe(true);
    expect(messagesLookArabic([{ role: "user", content: "hello" }])).toBe(false);
    expect(messagesHaveImages([{ role: "user", content: [{ type: "image_url", image_url: { url: "data:image/png;base64,xx" } }] }])).toBe(true);
    expect(imagesAreInlineData([{ role: "user", content: [{ type: "image_url", image_url: { url: "https://x/y.png" } }] }])).toBe(false);
  });
});
