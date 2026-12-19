import { describe, expect, it } from "vitest";
import {
  backgroundJobIdForKey,
  chatReplyMessageId,
  nextQueuedMessage,
  oldestQueuedMessage,
  replyClaimDecision,
  staleQueuedMessages,
  rowsForClaimedTurn,
  descendingRowsForClaimedTurn,
  isControlSteer,
  otherActiveReply,
  subscribeGateMessageId,
  trackedJobIdForMessage,
  type ClaimRow,
} from "./chatTurnClaim";

const row = (id: string, role: string, at: string, metadata: unknown = {}): ClaimRow =>
  ({ id, role, content: id, created_at: at, metadata });

describe("message-bound deterministic ids", () => {
  it("same trigger always maps to the same reply/gate/task row", () => {
    expect(chatReplyMessageId("conv-1", "msg-1")).toBe(chatReplyMessageId("conv-1", "msg-1"));
    expect(subscribeGateMessageId("conv-1", "msg-1")).toBe(subscribeGateMessageId("conv-1", "msg-1"));
    expect(trackedJobIdForMessage("conv-1", "msg-1")).toBe(trackedJobIdForMessage("conv-1", "msg-1"));
    expect(backgroundJobIdForKey("msg-1:goal")).toBe(backgroundJobIdForKey("msg-1:goal"));
  });
  it("different messages/conversations/kinds never collide", () => {
    const ids = new Set([
      chatReplyMessageId("conv-1", "msg-1"),
      chatReplyMessageId("conv-1", "msg-2"),
      chatReplyMessageId("conv-2", "msg-1"),
      subscribeGateMessageId("conv-1", "msg-1"),
      trackedJobIdForMessage("conv-1", "msg-1"),
    ]);
    expect(ids.size).toBe(5);
    for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});

describe("rowsForClaimedTurn", () => {
  const rows = [
    row("u1", "user", "2026-12-19T00:00:01Z"),
    row("a1", "assistant", "2026-12-19T00:00:02Z"),
    row("u2", "user", "2026-12-19T00:00:03Z", { queued: true }),
    row("u3", "user", "2026-12-19T00:00:04Z", { queued: true }),
  ];
  it("truncates at the claimed message so later asks are not re-answered in this turn", () => {
    expect(rowsForClaimedTurn(rows, "u2").map((r) => r.id)).toEqual(["u1", "a1", "u2"]);
  });
  it("unknown claim keeps rows unchanged", () => {
    expect(rowsForClaimedTurn(rows, "nope")).toEqual(rows);
  });
});

describe("nextQueuedMessage", () => {
  const rows = [
    row("u1", "user", "2026-12-19T00:00:01Z", { queued: true }),
    row("u2", "user", "2026-12-19T00:00:02Z", { queued: false, steered: true }),
    row("u3", "user", "2026-12-19T00:00:03Z", { queued: true }),
    row("u4", "user", "2026-12-19T00:00:04Z", { queued: true, deleted_at: "x" }),
  ];
  it("picks the oldest still-queued message after the cursor, one at a time", () => {
    expect(nextQueuedMessage(rows, "2026-12-19T00:00:00Z")?.id).toBe("u1");
    expect(nextQueuedMessage(rows, "2026-12-19T00:00:01Z")?.id).toBe("u3");
    expect(nextQueuedMessage(rows, "2026-12-19T00:00:03Z")).toBeUndefined();
  });
});

describe("replyClaimDecision", () => {
  const now = Date.parse("2026-12-19T01:00:00Z");
  it("no reply row yet -> this request runs the turn", () => {
    expect(replyClaimDecision(null, { now })).toBe("run");
  });
  it("fresh in-progress reply -> attach, never a second run", () => {
    const existing = { content: "", metadata: { in_progress: true, heartbeat: new Date(now - 5_000).toISOString() } };
    expect(replyClaimDecision(existing, { now })).toBe("attach");
    expect(replyClaimDecision(existing, { now, retry: true })).toBe("attach");
  });
  it("finished reply -> done, replay is refused", () => {
    expect(replyClaimDecision({ content: "answer", metadata: {} }, { now })).toBe("done");
    expect(replyClaimDecision({ content: "answer", metadata: {} }, { now, retry: true })).toBe("done");
  });
  it("cut-off reply reruns only on explicit retry", () => {
    const stale = { content: "", metadata: { in_progress: true, heartbeat: new Date(now - 120_000).toISOString() } };
    expect(replyClaimDecision(stale, { now })).toBe("interrupted");
    expect(replyClaimDecision(stale, { now, retry: true })).toBe("run");
    const incomplete = { content: "note", metadata: { incomplete: true } };
    expect(replyClaimDecision(incomplete, { now })).toBe("interrupted");
    expect(replyClaimDecision(incomplete, { now, retry: true })).toBe("run");
  });
});

describe("oldestQueuedMessage (multi-send stuck fix)", () => {
  const rows = [
    row("u1", "user", "2026-12-19T00:00:01Z", { queued: true }),
    row("a1", "assistant", "2026-12-19T00:00:02Z"),
    row("u2", "user", "2026-12-19T00:00:03Z", { queued: true }),
    row("u3", "user", "2026-12-19T00:00:04Z", { queued: true, deleted_at: "x" }),
  ];
  it("finds queued behind cursor/reply, oldest first, skipping processed", () => {
    expect(oldestQueuedMessage(rows)?.id).toBe("u1");
    expect(oldestQueuedMessage(rows, new Set(["u1"]))?.id).toBe("u2");
    expect(oldestQueuedMessage(rows, new Set(["u1", "u2"]))).toBeUndefined();
  });
});

describe("old finished request never re-runs", () => {
  const rows = [
    row("old", "user", "2026-12-19T00:00:01Z", { queued: true }),
    row("a-old", "assistant", "2026-12-19T00:00:02Z", { reply_to: "old" }),
    row("new", "user", "2026-12-19T00:00:03Z", { queued: true }),
  ];
  it("skips answered queued backlog, picks current", () => {
    expect(oldestQueuedMessage(rows, new Set(), { conversationId: "c1" })?.id).toBe("new");
    expect(staleQueuedMessages(rows, "c1").map((r) => r.id)).toEqual(["old"]);
  });
  it("after filter excludes backlog before current trigger", () => {
    expect(oldestQueuedMessage(rows, new Set(), { after: "2026-12-19T00:00:02Z" })?.id).toBe("new");
  });
});

describe("second task isolation / no replay-all", () => {
  const rows=[row("u1","user","2026-12-19T00:00:01Z"),row("a1","assistant","2026-12-19T00:00:02Z",{reply_to:"u1"}),row("u2","user","2026-12-19T00:00:03Z",{queued:true}),row("u3","user","2026-12-19T00:00:04Z",{queued:true})];
  it("descending claimed history ends (chronologically) at current, not oldest",()=>{
    const d=descendingRowsForClaimedTurn(rows,"u2");
    expect(d.map(r=>r.id)).toEqual(["u2","a1","u1"]);
    expect([...d].reverse().at(-1)?.id).toBe("u2");
  });
  it("only control words steer; second task stays queued",()=>{
    expect(isControlSteer("وقف")).toBe(true);
    expect(isControlSteer("stop please")).toBe(true);
    expect(isControlSteer("اعمل مهمة تانية")).toBe(false);
    expect(isControlSteer("build another app")).toBe(false);
  });
  it("detects other active reply for serialization",()=>{
    const now=Date.parse("2026-12-19T01:00:00Z");
    const active=[row("a9","assistant","2026-12-19T00:59:50Z",{in_progress:true,reply_to:"u1",heartbeat:new Date(now-1000).toISOString()})];
    expect(otherActiveReply(active,"u2",now)?.id).toBe("a9");
    expect(otherActiveReply(active,"u1",now)).toBeUndefined();
  });
});
