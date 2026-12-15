import { afterEach, describe, expect, it, vi } from "vitest";
import { createCachedSchemaProbe } from "./schemaProbe";

afterEach(() => vi.useRealTimers());

describe("cached schema probe (no permanent legacy pin, no hung probe)", () => {
  it("caches a positive answer for the process", async () => {
    const probe = vi.fn(async () => true);
    const cached = createCachedSchemaProbe(probe);
    expect(await cached.check(null)).toBe(true);
    expect(await cached.check(null)).toBe(true);
    expect(probe).toHaveBeenCalledTimes(1);
  });

  it("re-probes a negative answer after the TTL so applied schema recovers without restart", async () => {
    let now = 1_000_000;
    let ready = false;
    const probe = vi.fn(async () => ready);
    const cached = createCachedSchemaProbe(probe, {
      negativeTtlMs: 60_000,
      now: () => now,
    });
    expect(await cached.check(null)).toBe(false);
    ready = true; // schema applied while the process is warm
    expect(await cached.check(null)).toBe(false); // still inside the negative TTL
    expect(probe).toHaveBeenCalledTimes(1);
    now += 60_001;
    expect(await cached.check(null)).toBe(true);
    expect(probe).toHaveBeenCalledTimes(2);
  });

  it("shares one in-flight probe across concurrent callers", async () => {
    let release: ((v: boolean) => void) | undefined;
    const probe = vi.fn(
      () =>
        new Promise<boolean>((resolve) => {
          release = resolve;
        }),
    );
    const cached = createCachedSchemaProbe(probe);
    const a = cached.check(null);
    const b = cached.check(null);
    release?.(true);
    expect(await Promise.all([a, b])).toEqual([true, true]);
    expect(probe).toHaveBeenCalledTimes(1);
  });

  it("a hung probe times out as negative instead of hanging every caller", async () => {
    vi.useFakeTimers();
    const probe = vi.fn(() => new Promise<boolean>(() => {}));
    const cached = createCachedSchemaProbe(probe, { timeoutMs: 10_000 });
    const pending = cached.check(null);
    await vi.advanceTimersByTimeAsync(10_000);
    await expect(pending).resolves.toBe(false);
  });

  it("a throwing probe counts as negative and is retried after the TTL", async () => {
    let now = 0;
    const probe = vi
      .fn()
      .mockRejectedValueOnce(new Error("db down"))
      .mockResolvedValueOnce(true);
    const cached = createCachedSchemaProbe(probe, {
      negativeTtlMs: 1_000,
      now: () => now,
    });
    expect(await cached.check(null)).toBe(false);
    now += 1_001;
    expect(await cached.check(null)).toBe(true);
  });

  it("reset forgets the cached answer", async () => {
    const probe = vi.fn(async () => true);
    const cached = createCachedSchemaProbe(probe);
    await cached.check(null);
    cached.reset();
    await cached.check(null);
    expect(probe).toHaveBeenCalledTimes(2);
  });
});
