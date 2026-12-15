/**
 * Cached schema-availability probe with a bounded negative cache.
 *
 * The old probes cached their first answer for the life of the process:
 * a transient DB error at boot, or the schema being applied while the
 * process was already warm, pinned every later caller to the legacy
 * fail-soft path until a restart — silently, with no recovery. And a
 * probe query that hung hung every caller awaiting it.
 *
 * Rules here: a positive answer is cached for the process (a schema
 * does not un-apply); a negative answer is re-probed after
 * `negativeTtlMs`; one probe is bounded by `timeoutMs` and a timeout
 * counts as negative; concurrent callers share the in-flight probe.
 * A late probe result after a timeout is ignored (the next caller
 * after the TTL re-probes), never written over a newer answer.
 */
export interface CachedSchemaProbe<Arg> {
  check: (arg: Arg) => Promise<boolean>;
  reset: () => void;
}

export function createCachedSchemaProbe<Arg>(
  probe: (arg: Arg) => Promise<boolean>,
  opts: { negativeTtlMs?: number; timeoutMs?: number; now?: () => number } = {},
): CachedSchemaProbe<Arg> {
  const negativeTtlMs = opts.negativeTtlMs ?? 60_000;
  const timeoutMs = opts.timeoutMs ?? 10_000;
  const now = opts.now ?? Date.now;
  let positive = false;
  let negativeUntil = 0;
  let inFlight: Promise<boolean> | null = null;
  let generation = 0;

  const check = (arg: Arg): Promise<boolean> => {
    if (positive) return Promise.resolve(true);
    if (inFlight) return inFlight;
    if (now() < negativeUntil) return Promise.resolve(false);
    const gen = generation;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const bounded = Promise.race([
      (async () => probe(arg))(),
      new Promise<boolean>((resolve) => {
        timer = setTimeout(() => resolve(false), timeoutMs);
      }),
    ])
      .catch(() => false)
      .then((ready) => {
        clearTimeout(timer);
        // A reset (tests) or a newer probe supersedes this answer.
        if (gen === generation) {
          if (ready) positive = true;
          else negativeUntil = now() + negativeTtlMs;
          if (inFlight === bounded) inFlight = null;
        }
        return ready;
      });
    inFlight = bounded;
    return bounded;
  };

  const reset = () => {
    generation += 1;
    positive = false;
    negativeUntil = 0;
    inFlight = null;
  };

  return { check, reset };
}
