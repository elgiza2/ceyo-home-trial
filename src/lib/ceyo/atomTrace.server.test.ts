import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ATOM_TRACE_QUERY_TIMEOUT_MS,
  collectAtomTrace,
} from "./atomTrace.server";

/** Chainable query stand-in; tables in `hanging` never settle. */
function fakeDb(hanging: Set<string>) {
  return {
    from: (table: string) => {
      const q: any = {
        select: () => q,
        eq: () => q,
        ilike: () => q,
        order: () => q,
        limit: () => q,
        then: (
          resolve: (v: unknown) => void,
          reject?: (e: unknown) => void,
        ) => {
          if (hanging.has(table))
            return new Promise(() => {}).then(resolve, reject);
          const data =
            table === "provider_api_keys"
              ? [{ provider: "groq", status: "active" }]
              : table === "agent_jobs"
                ? [
                    {
                      id: "job-1",
                      status: "queued",
                      goal: "fish report",
                      created_at: new Date().toISOString(),
                      updated_at: new Date().toISOString(),
                    },
                  ]
                : [];
          return Promise.resolve({ data, error: null }).then(resolve, reject);
        },
      };
      return q;
    },
  };
}

afterEach(() => vi.useRealTimers());

describe("atom trace collector bounds", () => {
  it("returns the trace with a named error when one query hangs", async () => {
    vi.useFakeTimers();
    const pending = collectAtomTrace(
      fakeDb(new Set(["slo_events"])),
      "user-1",
      "fish",
    );
    await vi.advanceTimersByTimeAsync(ATOM_TRACE_QUERY_TIMEOUT_MS);
    const trace = await pending;
    expect(trace.errors).toEqual(["slo query timed out"]);
    expect(trace.slo).toEqual([]);
    // The rest of the diagnosis still arrives.
    expect(trace.providers).toEqual({ groq: { active: 1 } });
    expect(trace.recentJobs).toHaveLength(1);
  });

  it("a rejecting query degrades to an error entry, not a failed trace", async () => {
    const db = fakeDb(new Set());
    const original = db.from;
    db.from = (table: string) => {
      if (table !== "messages") return original(table);
      const q: any = {
        select: () => q,
        eq: () => q,
        ilike: () => q,
        order: () => q,
        limit: () => q,
        then: (_resolve: (v: unknown) => void, reject?: (e: unknown) => void) =>
          Promise.reject(new Error("messages unavailable")).then(
            _resolve,
            reject,
          ),
      };
      return q;
    };
    const trace = await collectAtomTrace(db, "user-1", "fish");
    expect(trace.errors).toEqual(["messages unavailable"]);
    expect(trace.matchingMessages).toEqual([]);
  });
});
