import { describe, expect, it } from "vitest";
import { normalizeChatHistory } from "./chatHistory";
import { otherActiveReply, replyClaimDecision } from "./chatTurnClaim";
import { orderHistoryEvents } from "@/lib/agentsky/orderEvents";
import { clampWindowStart, createFrameCoalescer } from "@/lib/chat/chatStability";

const row = (id: string, role: string, content: string, at: string, metadata?: unknown) =>
  ({ id, role, content, created_at: at, metadata });

describe("normalizeChatHistory freshness (Shodi lane rules)", () => {
  it("sorts shuffled rows chronologically and dedupes by id", () => {
    const out = normalizeChatHistory([
      row("u2", "user", "second", "2026-12-21T10:02:00Z"),
      row("u1", "user", "first", "2026-12-21T10:00:00Z"),
      row("u1", "user", "first", "2026-12-21T10:00:00Z"),
      row("a1", "assistant", "reply", "2026-12-21T10:01:00Z"),
    ]);
    expect(out.map((r) => r.content)).toEqual(["first", "reply", "second"]);
  });

  it("older queued messages stay out of this turn; the newest trigger stays", () => {
    const out = normalizeChatHistory([
      row("u3", "user", "newest ask", "2026-12-21T10:03:00Z", { queued: true }),
      row("u2", "user", "queued old task", "2026-12-21T10:02:00Z", { queued: true }),
      row("a1", "assistant", "done", "2026-12-21T10:01:00Z"),
      row("u1", "user", "first", "2026-12-21T10:00:00Z"),
    ]);
    expect(out.map((r) => r.content)).toEqual(["first", "done", "newest ask"]);
  });

  it("a still-writing reply never re-enters context as a finished answer", () => {
    const out = normalizeChatHistory([
      row("a2", "assistant", "partial old text", "2026-12-21T10:02:00Z", { in_progress: true }),
      row("u1", "user", "ask", "2026-12-21T10:00:00Z"),
    ]);
    expect(out.map((r) => r.content)).toEqual(["ask"]);
  });
});

describe("orderHistoryEvents with a lost idle", () => {
  it("a newer user message breaks out of an unclosed run; continuation stays after it", () => {
    const out = orderHistoryEvents([
      { id: "u1", type: "user.message", at: "2026-12-21T10:00:00Z" },
      { id: "r1", type: "session.status_running", at: "2026-12-21T10:00:05Z" },
      { id: "a1", type: "agent.message", at: "2026-12-21T10:00:06Z" },
      // idle lost (stream cut); steering/new message stamped after run start
      { id: "u2", type: "user.message", at: "2026-12-21T10:01:00Z" },
      { id: "a2", type: "agent.message" }, // unstamped live continuation
      { id: "u3", type: "user.message", at: "2026-12-21T10:02:00Z" },
      { id: "r3", type: "session.status_running", at: "2026-12-21T10:02:05Z" },
      { id: "a3", type: "agent.message", at: "2026-12-21T10:02:06Z" },
      { id: "i3", type: "session.status_idle", at: "2026-12-21T10:02:07Z" },
    ]);
    expect(out.map((e) => e.id)).toEqual(["u1", "r1", "a1", "u2", "a2", "u3", "r3", "a3", "i3"]);
  });
});

describe("claim freshness", () => {
  it("a heartbeat stamped far in the future does not block a turn forever", () => {
    const now = Date.parse("2026-12-21T10:00:00Z");
    const future = new Date(now + 3_600_000).toISOString();
    expect(replyClaimDecision({ content: "", metadata: { in_progress: true, heartbeat: future } }, { now })).toBe("interrupted");
    const rows = [{ id: "a1", role: "assistant", content: "", created_at: "2026-12-21T09:00:00Z", metadata: { in_progress: true, heartbeat: future, reply_to: "other" } }];
    expect(otherActiveReply(rows, "mine", now)).toBeUndefined();
  });
});

describe("chatStability guards", () => {
  it("a disposed coalescer never flushes into the next chat", () => {
    const flushes: number[][] = [];
    const c = createFrameCoalescer<number>((items) => flushes.push(items));
    c.push(1);
    c.dispose();
    c.push(2);
    c.flushNow();
    expect(flushes).toEqual([]);
  });
  it("clamp keeps a full window after the list shrinks", () => {
    expect(clampWindowStart(140, 100, 60)).toBe(40);
    expect(clampWindowStart(10, 100, 60)).toBe(10);
  });
});
