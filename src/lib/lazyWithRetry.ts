import { lazy, ComponentType } from "react";
import { recoverFromChunkLoadError } from "@/lib/chunkRecovery";

// 20s, not 8s: on a weak/emulated CPU the timeout budget is spent mostly on
// parsing+executing the chunk, not the network. An 8s budget fired on healthy
// loads and the recovery path then reloaded the whole document, restarting
// the cold boot that was already too slow (first-launch ANR, Dec 22 2026).
const LOAD_TIMEOUT_MS = 20_000;

function withTimeout<T>(factory: () => Promise<T>, timeoutMs: number): Promise<T> {
  let timer = 0;
  const timeout = new Promise<never>((_, reject) => {
    timer = window.setTimeout(() => {
      // A timeout is NOT a chunk-load failure: the module may still arrive.
      // Naming it ChunkLoadError made recoverFromChunkLoadError reload the
      // page, which is the most expensive possible response to slowness.
      const error = new Error("Screen module load timed out");
      error.name = "ChunkLoadTimeout";
      reject(error);
    }, timeoutMs);
  });
  return Promise.race([factory(), timeout]).finally(() => window.clearTimeout(timer)) as Promise<T>;
}

export function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
  // Heavy chunks (CallHost bundles the call screens) need longer than the
  // default on slow connections; the default stays tight for light screens.
  options?: { timeoutMs?: number },
): ReturnType<typeof lazy<T>> {
  const timeoutMs = options?.timeoutMs ?? LOAD_TIMEOUT_MS;
  return lazy(() =>
    withTimeout(factory, timeoutMs).catch(async (first) => {
      // A slow connection is far more common than a stale deploy, so retry the
      // import once before falling back to a full reload. Reloading on the
      // first hiccup is what makes the app look like it never finishes loading.
      await new Promise((r) => setTimeout(r, 600));
      try {
        return await withTimeout(factory, timeoutMs);
      } catch (error) {
        // Browsers memoize failed module imports, so one guarded reload is the
        // only way to pick up the current HTML and its matching chunks.
        recoverFromChunkLoadError(error ?? first);
        throw error ?? first;
      }
    }),
  );
}
