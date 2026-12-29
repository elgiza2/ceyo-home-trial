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

  it("does not lead with sarvam-105b for Arabic", () => {
    const chain = sarvamModelsFor({ role: "fast", hasImages: false, arabic: true });
    expect(chain[0]).toBe(SARVAM_MODELS.flash);
    expect(chain).toContain(SARVAM_MODELS.deepseek);
  });

  it("uses a vision model when the turn has photos", () => {
    expect(sarvamModelsFor({ role: "vision", hasImages: true, arabic: false })).toEqual([
      SARVAM_MODELS.flash,
      SARVAM_MODELS.deepseek,
    ]);
  });

  it("maps reasoning_effort onto each model's allowed values", () => {
    expect(sarvamReasoningEffort(SARVAM_MODELS.flagship, "medium")).toBe("medium");
    expect(sarvamReasoningEffort(SARVAM_MODELS.flash, "medium")).toBe("high");
    expect(sarvamReasoningEffort(SARVAM_MODELS.deepseek, "medium")).toBe("high");
  });

  it("detects Arabic user text and inline images", () => {
    expect(messagesLookArabic([{ role: "user", content: "ازيك يا بوت" }])).toBe(true);
    expect(messagesLookArabic([{ role: "user", content: "hello" }])).toBe(false);
    expect(messagesHaveImages([{ role: "user", content: [{ type: "image_url", image_url: { url: "data:image/png;base64,xx" } }] }])).toBe(true);
    expect(imagesAreInlineData([{ role: "user", content: [{ type: "image_url", image_url: { url: "https://x/y.png" } }] }])).toBe(false);
  });
});
