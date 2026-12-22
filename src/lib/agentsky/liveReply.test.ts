import { describe, expect, it, vi } from "vitest";
import { expectedSavedReplyIds, headerTimeoutSignal, isSavedReplyRow, nextWatchFailure, replyStartDecision, WATCH_REPLY_MAX_FAILURES } from "./liveReply";
import { chatReplyMessageId, subscribeGateMessageId } from "@/lib/ceyo/chatTurnClaim";

const SESSION = "11111111-1111-4111-8111-111111111111";
const TRIGGER = "22222222-2222-4222-8222-222222222222";

describe("saved reply binding", () => {
  it("expects the deterministic reply and subscribe-gate row ids for a trigger", () => {
    expect(expectedSavedReplyIds(SESSION, TRIGGER)).toEqual([
      chatReplyMessageId(SESSION, TRIGGER),
      subscribeGateMessageId(SESSION, TRIGGER),
    ]);
  });

  it("accepts only the trigger's own saved reply", () => {
    expect(isSavedReplyRow({ id: chatReplyMessageId(SESSION, TRIGGER), content: "done", metadata: { reply_to: TRIGGER } }, SESSION, TRIGGER)).toBe(true);
    expect(isSavedReplyRow({ id: subscribeGateMessageId(SESSION, TRIGGER), content: "limit", metadata: { subscribeGate: true, reply_to: TRIGGER } }, SESSION, TRIGGER)).toBe(true);
    // Error note saved on the same deterministic row without reply_to.
    expect(isSavedReplyRow({ id: chatReplyMessageId(SESSION, TRIGGER), content: "Something went wrong", metadata: { incomplete: true } }, SESSION, TRIGGER)).toBe(true);
  });

  it("does not let a background result or another turn's reply end the wait", () => {
    expect(isSavedReplyRow({ id: "job-1", content: "background done", metadata: { fromJob: "job-1" } }, SESSION, TRIGGER)).toBe(false);
    expect(isSavedReplyRow({ id: chatReplyMessageId(SESSION, "other-trigger"), content: "other", metadata: { reply_to: "other-trigger" } }, SESSION, TRIGGER)).toBe(false);
    expect(isSavedReplyRow({ id: "team-1", content: "started", metadata: { taskUpdate: "started", fromJob: "t" } }, SESSION, TRIGGER)).toBe(false);
  });

  it("rejects empty and still-writing rows", () => {
    expect(isSavedReplyRow({ id: chatReplyMessageId(SESSION, TRIGGER), content: "", metadata: { in_progress: true } }, SESSION, TRIGGER)).toBe(false);
    expect(isSavedReplyRow({ id: chatReplyMessageId(SESSION, TRIGGER), content: "partial", metadata: { in_progress: true } }, SESSION, TRIGGER)).toBe(false);
  });

  it("without a trigger still excludes background/task/welcome rows", () => {
    expect(isSavedReplyRow({ id: "r1", content: "answer", metadata: {} }, SESSION)).toBe(true);
    expect(isSavedReplyRow({ id: "j1", content: "bg", metadata: { fromJob: "j1" } }, SESSION)).toBe(false);
    expect(isSavedReplyRow({ id: "w1", content: "hi", metadata: { welcome: true } }, SESSION)).toBe(false);
    expect(isSavedReplyRow({ id: "d1", content: "delegated", metadata: { delegated_from: "c" } }, SESSION)).toBe(false);
  });
});

describe("saved-reply watch failure cap", () => {
  it("tolerates transient failures and gives up at the cap", () => {
    let failures = 0;
    for (let i = 1; i < WATCH_REPLY_MAX_FAILURES; i++) {
      const next = nextWatchFailure(failures);
      failures = next.failures;
      expect(next.giveUp).toBe(false);
    }
    expect(nextWatchFailure(failures).giveUp).toBe(true);
  });
});

describe("reply start decision", () => {
  it("never replaces a reply that is still writing", () => {
    expect(replyStartDecision({ aborted: false }, false)).toBe("join");
  });
  it("starts on an empty slot, its own claim, or after an explicit stop", () => {
    expect(replyStartDecision(null, false)).toBe("start");
    expect(replyStartDecision({ aborted: false }, true)).toBe("start");
    expect(replyStartDecision({ aborted: true }, false)).toBe("start");
  });
});

describe("headerTimeoutSignal", () => {
  it("times out the fetch without aborting the live run signal", async () => {
    vi.useFakeTimers();
    try {
      const live = new AbortController();
      const header = headerTimeoutSignal(live.signal, 30_000);
      await vi.advanceTimersByTimeAsync(30_001);
      expect(header.timedOut()).toBe(true);
      expect(header.signal.aborted).toBe(true);
      // The saved-reply wait / queued drain key off the live signal.
      expect(live.signal.aborted).toBe(false);
      header.dispose();
    } finally {
      vi.useRealTimers();
    }
  });

  it("user stop still aborts the fetch, before and after headers", () => {
    const live = new AbortController();
    const header = headerTimeoutSignal(live.signal, 30_000);
    header.done(); // headers arrived: timeout off, stop link stays
    live.abort();
    expect(header.signal.aborted).toBe(true);
    expect(header.timedOut()).toBe(false);
    header.dispose();
  });
});
