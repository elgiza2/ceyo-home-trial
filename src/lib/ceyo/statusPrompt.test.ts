import { describe, expect, it } from "vitest";
import { STATUS_SYSTEM_PROMPT, PRE_REPLY_SYSTEM_PROMPT, preReplyText, clampStatusWords } from "./statusPrompt";

describe("statusPrompt", () => {
  it("status prompt is dedicated and caps at 3 words", () => {
    expect(STATUS_SYSTEM_PROMPT).toContain("DEDICATED SYSTEM PROMPT");
    expect(STATUS_SYSTEM_PROMPT).toContain("MAXIMUM 3 WORDS");
    expect(STATUS_SYSTEM_PROMPT).toContain("right now");
  });
  it("pre-reply prompt is separate and forbids repeating it", () => {
    expect(PRE_REPLY_SYSTEM_PROMPT).toContain("BEFORE EXECUTION");
    expect(PRE_REPLY_SYSTEM_PROMPT).toContain("Do NOT repeat");
  });
  it("pre-reply answers in the user's language before work", () => {
    expect(preReplyText("ابحث عن أخبار اليوم")).toContain("هدوّر");
    expect(preReplyText("search for news")).toContain("searching");
    expect(preReplyText("صلح التطبيق")).toContain("هبدأ");
  });
  it("clamps any status to 3 words, no ellipsis", () => {
    expect(clampStatusWords("Opening the website now please…")).toBe("Opening the website");
    expect(clampStatusWords("بدوّر على النت دلوقتي")).toBe("بدوّر على النت");
  });
});
