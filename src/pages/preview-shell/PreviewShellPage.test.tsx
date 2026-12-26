import { describe, expect, it } from "vitest";
import { isAllowedRealPath, isValidBotName, displayBotName, shellMessagesFromEvents, routineSchedule } from "./PreviewShellPage";
describe("clean real app", () => {
  it("bot names max 3 words", () => {
    expect(isValidBotName("My Friend")).toBe(true);
    expect(isValidBotName("one two three four")).toBe(false);
    expect(displayBotName("one two three four")).toBe("one two three…");
  });
  it("only real payment/auth paths allowed", () => {
    expect(isAllowedRealPath("/settings/plans")).toBe(true);
    expect(isAllowedRealPath("https://evil.example")).toBe(false);
    expect(isAllowedRealPath("//evil.example")).toBe(false);
  });
  it("messages keep real timestamps, no invented dates", () => {
    const out = shellMessagesFromEvents([
      { id: "1", type: "user.message", at: "2026-12-26T10:00:00Z", content: [{ text: "hi" }] },
      { id: "2", type: "agent.message", text: "hello" },
      { id: "3", type: "session.status_idle" },
    ]);
    expect(out).toHaveLength(2);
    expect(out[0].ts).toBe(Date.parse("2026-12-26T10:00:00Z"));
    expect(out[1].ts).toBeUndefined();
  });
  it("routine schedule", () => {
    expect(routineSchedule("Every hour").intervalHours).toBe(1);
    expect(routineSchedule("Every day").intervalHours).toBe(24);
  });
});
