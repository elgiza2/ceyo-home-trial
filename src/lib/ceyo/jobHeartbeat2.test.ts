import { afterEach, describe, expect, it, vi } from "vitest";
import { startJobHeartbeat } from "./jobHeartbeat";

afterEach(() => {
  vi.useRealTimers();
});

describe("startJobHeartbeat", () => {
  it("calls update on each tick and stops after stop()", async () => {
    vi.useFakeTimers();
    const update = vi.fn().mockResolvedValue(undefined);
    const stop = startJobHeartbeat(update, () => {}, 100);
    await vi.advanceTimersByTimeAsync(350);
    expect(update).toHaveBeenCalledTimes(3);
    await stop();
    await vi.advanceTimersByTimeAsync(500);
    expect(update).toHaveBeenCalledTimes(3);
  });
  it("defaults to a 30-second interval", async () => {
    vi.useFakeTimers();
    const update = vi.fn().mockResolvedValue(undefined);
    const stop = startJobHeartbeat(update, () => {});
    await vi.advanceTimersByTimeAsync(29_999);
    expect(update).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(update).toHaveBeenCalledTimes(1);
    await stop();
  });
  it("skips a tick while the previous update is still running", async () => {
    vi.useFakeTimers();
    let resolveUpdate: (() => void) | null = null;
    const update = vi.fn(() => new Promise<void>((resolve) => { resolveUpdate = resolve; }));
    const stop = startJobHeartbeat(update, () => {}, 100);
    await vi.advanceTimersByTimeAsync(100);
    expect(update).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(200);
    expect(update).toHaveBeenCalledTimes(1);
    resolveUpdate!();
    await vi.advanceTimersByTimeAsync(100);
    expect(update).toHaveBeenCalledTimes(2);
    resolveUpdate!();
    await Promise.resolve();
    await stop();
  });
  it("calls onError with the rejection and keeps ticking", async () => {
    vi.useFakeTimers();
    const update = vi.fn().mockRejectedValue(new Error("db down"));
    const onError = vi.fn();
    const stop = startJobHeartbeat(update, onError, 100);
    await vi.advanceTimersByTimeAsync(250);
    expect(update).toHaveBeenCalledTimes(2);
    expect(onError).toHaveBeenCalledTimes(2);
    expect(onError).toHaveBeenCalledWith(expect.any(Error));
    await stop();
  });
  it("waits for a pending update before stopping", async () => {
    vi.useFakeTimers();
    let resolveUpdate: (() => void) | null = null;
    const update = vi.fn(() => new Promise<void>((resolve) => { resolveUpdate = resolve; }));
    const stop = startJobHeartbeat(update, () => {}, 100);
    await vi.advanceTimersByTimeAsync(100);
    expect(update).toHaveBeenCalledTimes(1);
    const stopped = stop();
    let done = false;
    stopped.then(() => { done = true; });
    await Promise.resolve();
    expect(done).toBe(false);
    resolveUpdate!();
    await stopped;
    expect(done).toBe(true);
  });
});

describe("heartbeat bounds (hung DB write cannot silence liveness or shutdown)", () => {
  it("abandons a hung update, reports it, and the next tick tries again", async () => {
    vi.useFakeTimers();
    const update = vi.fn(() => new Promise<void>(() => {}));
    const report = vi.fn();
    const stop = startJobHeartbeat(update, report, 30_000);
    // Tick at 30s starts update #1; ticks at 60/90s skip while pending;
    // the 90s update budget (3 intervals) expires at 120s.
    await vi.advanceTimersByTimeAsync(120_000);
    expect(report).toHaveBeenCalledTimes(1);
    // The tick landing on the abandonment retries immediately.
    expect(update).toHaveBeenCalledTimes(2);
    const stopping = stop();
    await vi.advanceTimersByTimeAsync(5_000);
    await stopping;
  });

  it("stop() resolves within the grace budget even while an update hangs", async () => {
    vi.useFakeTimers();
    const update = vi.fn(() => new Promise<void>(() => {}));
    const stop = startJobHeartbeat(update, vi.fn(), 30_000);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(update).toHaveBeenCalledTimes(1);
    let stopped = false;
    const stopping = stop().then(() => { stopped = true; });
    await vi.advanceTimersByTimeAsync(4_999);
    expect(stopped).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await stopping;
    expect(stopped).toBe(true);
  });

  it("a late-landing abandoned write does not clear a newer pending update", async () => {
    vi.useFakeTimers();
    const releases: (() => void)[] = [];
    const update = vi.fn(() => new Promise<void>((resolve) => { releases.push(resolve); }));
    const stop = startJobHeartbeat(update, vi.fn(), 1_000, { timeoutMs: 2_500, stopGraceMs: 100 });
    await vi.advanceTimersByTimeAsync(3_500); // #1 at 1s, abandoned at 3.5s
    await vi.advanceTimersByTimeAsync(500); // #2 at 4s
    expect(update).toHaveBeenCalledTimes(2);
    releases[0]();
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(1_000); // tick at 5s must still skip (#2 pending)
    expect(update).toHaveBeenCalledTimes(2);
    releases[1]();
    await stop();
  });
});
