/**
 * Timer-based liveness, independent of model output or slow browser tools.
 *
 * Bounded on both ends so a hung database write can neither silence the
 * heartbeat nor hang shutdown:
 * - one update that never settles is abandoned after `timeoutMs`
 *   (default 3 intervals, far inside the 10-minute job lease), reported
 *   through onError, and the next tick tries again — previously the
 *   pending flag stayed set forever, the lease expired under a live
 *   worker, and the tick could start a duplicate slice. The abandoned
 *   write is an idempotent lease extension, so it landing late is safe.
 * - stop() waits at most `stopGraceMs` for an in-flight update instead
 *   of awaiting it forever in the slice's finally block.
 */
export function startJobHeartbeat(
  update: () => Promise<void>,
  onError: () => void,
  intervalMs = 30_000,
  opts: { timeoutMs?: number; stopGraceMs?: number } = {},
) {
  const interval =
    Number.isFinite(intervalMs) && intervalMs > 0 ? intervalMs : 30_000;
  const timeoutMs = opts.timeoutMs ?? interval * 3;
  const stopGraceMs = opts.stopGraceMs ?? 5_000;
  let pending: Promise<void> | null = null;
  const timer = setInterval(() => {
    if (pending) return;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const bounded = Promise.race([
      Promise.resolve().then(update),
      new Promise<never>((_, reject) => {
        timeout = setTimeout(
          () => reject(new Error("heartbeat update timed out")),
          timeoutMs,
        );
      }),
    ])
      .catch(onError)
      .finally(() => {
        clearTimeout(timeout);
        if (pending === bounded) pending = null;
      });
    pending = bounded;
  }, interval);
  return async () => {
    clearInterval(timer);
    if (!pending) return;
    let grace: ReturnType<typeof setTimeout> | undefined;
    await Promise.race([
      pending,
      new Promise<void>((resolve) => {
        grace = setTimeout(resolve, stopGraceMs);
      }),
    ]);
    clearTimeout(grace);
  };
}
