import { describe, expect, it } from "vitest";
import { isStaleChatReply, staleChatGoal, STALE_CHAT_REPLY_MS } from "./backgroundJobs.server";

describe("background chat recovery", () => {
  const now = Date.parse("2026-12-19T08:00:00Z");
  it("only stale in-progress replies resume", () => {
    expect(isStaleChatReply({ in_progress: true, heartbeat: new Date(now - STALE_CHAT_REPLY_MS - 1).toISOString() }, now)).toBe(true);
    expect(isStaleChatReply({ in_progress: true, heartbeat: new Date(now - 1000).toISOString() }, now)).toBe(false);
    expect(isStaleChatReply({ in_progress: false, heartbeat: new Date(now - 999999).toISOString() }, now)).toBe(false);
    expect(isStaleChatReply(null, now)).toBe(false);
  });
  it("goal carries request + progress and forbids repeats", () => {
    const goal = staleChatGoal("ابني موقع", [{ type: "agent.tool_result", part: { result: "created repo" } }]);
    expect(goal).toContain("ابني موقع");
    expect(goal).toContain("created repo");
    expect(goal).toContain("do not repeat completed actions");
  });
});
