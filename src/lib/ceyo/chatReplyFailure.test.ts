import { describe, expect, it } from "vitest";
import { chatReplyFailureNote, classifyChatReplyFailure, shouldAutoRetryChatReply } from "./chatReplyFailure";
import { DAILY_LIMIT_MESSAGE } from "./usage";

describe("classifyChatReplyFailure", () => {
  it("names the user's daily limit instead of a generic problem", () => {
    expect(classifyChatReplyFailure(DAILY_LIMIT_MESSAGE)).toBe("daily_limit");
  });
  it("separates provider quota, overload, connection and context failures", () => {
    expect(classifyChatReplyFailure("Something went wrong [provider 402: no credit]")).toBe("provider_quota");
    expect(classifyChatReplyFailure("provider 503: upstream")).toBe("overloaded");
    expect(classifyChatReplyFailure("fetch failed")).toBe("connection");
    expect(classifyChatReplyFailure("provider 413: payload too large")).toBe("context_too_long");
    expect(classifyChatReplyFailure("No answer was completed. Please try again.")).toBe("empty_answer");
    expect(classifyChatReplyFailure("This task is bigger than one reply and I could not finish it this time.")).toBe("task_too_big");
    expect(classifyChatReplyFailure("Could not check usage. Please try again later.")).toBe("usage_check");
    expect(classifyChatReplyFailure("boom")).toBe("unknown");
  });
});

describe("chatReplyFailureNote", () => {
  it("never shows the old generic Arabic message", () => {
    for (const detail of [DAILY_LIMIT_MESSAGE, "fetch failed", "provider 402", "boom", "No answer was completed"]) {
      expect(chatReplyFailureNote(detail, { arabic: true }).note).not.toContain("حصلت مشكلة عندي ومقدرتش أكمل الرد ده");
    }
  });
  it("does not promise continue when continuing cannot help", () => {
    expect(chatReplyFailureNote(DAILY_LIMIT_MESSAGE, { arabic: true }).note).not.toContain("قول «كمل»");
    expect(chatReplyFailureNote("provider 402: no credit", { arabic: true }).note).not.toContain("قول «كمل»");
    expect(chatReplyFailureNote("fetch failed", { arabic: true }).note).toContain("قول «كمل»");
  });
});

describe("shouldAutoRetryChatReply", () => {
  it("retries transient failures only before anything visible or effectful", () => {
    expect(shouldAutoRetryChatReply("fetch failed", [], false)).toBe(true);
    expect(shouldAutoRetryChatReply("No answer was completed", [{ type: "agent.progress" }], false)).toBe(true);
    expect(shouldAutoRetryChatReply("fetch failed", [{ type: "agent.tool_use" }], false)).toBe(false);
    expect(shouldAutoRetryChatReply("fetch failed", [{ type: "agent.message", parts: [{ type: "text", text: "hi" }] }], false)).toBe(false);
    expect(shouldAutoRetryChatReply("No answer was completed", [{ type: "agent.message", parts: [{ type: "text", text: "" }] }], false)).toBe(true);
    expect(shouldAutoRetryChatReply("fetch failed", [], true)).toBe(false);
    expect(shouldAutoRetryChatReply(DAILY_LIMIT_MESSAGE, [], false)).toBe(false);
    expect(shouldAutoRetryChatReply("boom", [], false)).toBe(false);
  });
});
