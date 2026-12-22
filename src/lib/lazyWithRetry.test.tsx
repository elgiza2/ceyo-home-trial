import { Suspense } from "react";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { isChunkLoadError } from "./chunkRecovery";
import { lazyWithRetry } from "./lazyWithRetry";

describe("lazyWithRetry", () => {
  afterEach(cleanup);

  it("a slow load that eventually lands renders instead of reloading", async () => {
    vi.useFakeTimers();
    // Browsers memoize a dynamic import: the retry re-awaits the same
    // in-flight module, it does not start a second download.
    const inFlight = new Promise<{ default: () => JSX.Element }>((resolve) => {
      setTimeout(() => resolve({ default: () => <div>slow screen</div> }), 25_000);
    });
    const Slow = lazyWithRetry(() => inFlight, { timeoutMs: 20_000 });
    render(<Suspense fallback={<div>loading</div>}><Slow /></Suspense>);
    // Past the first timeout: retry re-awaits the same import, no reload.
    await vi.advanceTimersByTimeAsync(26_000);
    vi.useRealTimers();
    await waitFor(() => expect(screen.getByText("slow screen")).toBeTruthy());
  });

  it("timeout errors are not chunk-load errors (no document reload)", () => {
    const error = new Error("Screen module load timed out");
    error.name = "ChunkLoadTimeout";
    expect(isChunkLoadError(error)).toBe(false);
    const stale = new Error("Failed to fetch dynamically imported module");
    expect(isChunkLoadError(stale)).toBe(true);
  });
});
