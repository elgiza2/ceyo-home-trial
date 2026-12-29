import { describe, expect, it } from "vitest";
import {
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

  it("leads with sarvam-105b for Arabic and every text role", () => {
    for (const role of ["fast", "web", "coding", "orchestrator"] as const) {
      expect(sarvamModelsFor({ role, hasImages: false, arabic: true })).toEqual([
        SARVAM_MODELS.flagship,
        SARVAM_MODELS.flash,
        SARVAM_MODELS.deepseek,
      ]);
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
    expect(sarvamModelsFor({ role: "vision", hasImages: false, arabic: true })).toEqual([
      SARVAM_MODELS.flash,
      SARVAM_MODELS.deepseek,
    ]);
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
