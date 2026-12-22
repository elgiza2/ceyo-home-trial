import { describe, expect, it } from "vitest";
import { buildCallInstructions, chatMessageText, duplexModelForEnv, parseDispatchMetadata, ttsModelForVoice, LIVEKIT_DEFAULT_VOICE_ID, wantsHangup, isRecentDuplicate, COMMAND_DEDUPE_WINDOW_MS,
} from "./session";

describe("dispatch metadata", () => {
  it("parses the worker metadata and fills defaults", () => {
    expect(parseDispatchMetadata(JSON.stringify({ agentName: "Layla", language: "ar" }))).toMatchObject({
      agentName: "Layla", agentPrompt: "", reason: "", language: "ar", ttsModel: "cartesia/sonic-3.6",
    });
  });
  it("falls back to defaults on invalid JSON", () => {
    expect(parseDispatchMetadata("not json").userId).toBe("");
    expect(parseDispatchMetadata("").language).toBe("en");
  });
  it("maps a stored Cartesia voice id to the Inference TTS model string", () => {
    expect(ttsModelForVoice("9626c31c-bec5-4cca-baa8-f8ba9e84c8bc")).toBe("cartesia/sonic-3.6:9626c31c-bec5-4cca-baa8-f8ba9e84c8bc");
    expect(ttsModelForVoice("")).toBe(`cartesia/sonic-3.6:${LIVEKIT_DEFAULT_VOICE_ID}`);
  });
});

describe("call instructions", () => {
  it("greets first and uses Egyptian Arabic for ar", () => {
    const text = buildCallInstructions({ agentName: "Layla", agentPrompt: "Be kind.", reason: "", language: "ar" });
    expect(text).toContain("Layla");
    expect(text).toContain("Be kind.");
    expect(text).toContain("Egyptian Arabic");
    expect(text).toContain("No fixed greeting was spoken");
  });
  it("opens with the reason on a bot-initiated call", () => {
    const text = buildCallInstructions({ agentName: "Layla", agentPrompt: "", reason: "Your order shipped.", language: "en" });
    expect(text).toContain("Your order shipped.");
    expect(text).toContain("Reason for calling");
  });
});

describe("chatMessageText", () => {
  it("extracts plain text from string and array content", () => {
    expect(chatMessageText({ content: " hello " })).toBe("hello");
    expect(chatMessageText({ content: ["a", "b"] })).toBe("a b");
    expect(chatMessageText({ content: [{ type: "text", text: "x" }] })).toBe("x");
    expect(chatMessageText({ content: [{ transcript: "spoken" }] })).toBe("spoken");
    expect(chatMessageText({})).toBe("");
  });
});

describe("wantsHangup (close only when the user asks)", () => {
  it("detects explicit requests", () => {
    for (const t of ["اقفل المكالمة", "خلاص اقفل", "يلا نقفل", "مع السلامة", "باي", "hang up", "end the call please", "goodbye"])
      expect(wantsHangup(t), t).toBe(true);
  });
  it("never closes on greetings, silence talk, or other topics", () => {
    for (const t of ["سلام عليكم", "ازيك عامل ايه", "اقفل الباب", "ازاي اقفل الحساب", "don't hang up", "", "كمل كلامك", "مش عايز نقفل", "لا ما تقفلش المكالمة", "say bye to Ahmed", "tell her goodbye from me"])
      expect(wantsHangup(t), t).toBe(false);
  });
});

describe("duplexModelForEnv (GPT-Live 1.2 readiness)", () => {
  it("defaults to gpt-live-1.1, the newest LiveKit Inference lists", () => {
    expect(duplexModelForEnv({})).toBe("openai/gpt-live-1.1");
  });
  it("switches to gpt-live-1.2 only when explicitly enabled", () => {
    expect(duplexModelForEnv({ CEYO_GPT_LIVE_MODEL: "openai/gpt-live-1.2" })).toBe("openai/gpt-live-1.2");
  });
  it("ignores unknown slugs", () => {
    expect(duplexModelForEnv({ CEYO_GPT_LIVE_MODEL: "openai/gpt-live-9" })).toBe("openai/gpt-live-1.1");
  });
});

describe("isRecentDuplicate (same command later in a call executes again)", () => {
  it("dedupes only inside the window", () => {
    const seen = new Map([["افتح واتساب", 1_000]]);
    expect(isRecentDuplicate(seen, "افتح واتساب", 1_000 + COMMAND_DEDUPE_WINDOW_MS - 1)).toBe(true);
    expect(isRecentDuplicate(seen, "افتح واتساب", 1_000 + COMMAND_DEDUPE_WINDOW_MS + 1)).toBe(false);
    expect(isRecentDuplicate(seen, "افتح تيليجرام", 1_000)).toBe(false);
  });
});
