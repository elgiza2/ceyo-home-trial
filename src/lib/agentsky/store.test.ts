import { describe, expect, it } from "vitest";
import { BOOTSTRAP_ATTEMPTS, bootstrapRetryDelayMs, keepKnownAgents } from "./store";
import type { AgentInfo } from "./client";

const bot = (id: string): AgentInfo => ({
  id, name: id, description: "", color: "mono", prompt: "", isDefault: false, createdAt: "",
});

describe("bots home list resilience", () => {
  it("never replaces a known roster with an empty result", () => {
    const known = [bot("a"), bot("b")];
    expect(keepKnownAgents([], known)).toBe(known);
    expect(keepKnownAgents([bot("c")], known).map((a) => a.id)).toEqual(["c"]);
    expect(keepKnownAgents([], [])).toEqual([]);
  });

  it("retries bootstrap with growing bounded delays", () => {
    expect(BOOTSTRAP_ATTEMPTS).toBeGreaterThan(1);
    expect(bootstrapRetryDelayMs(0)).toBeLessThan(bootstrapRetryDelayMs(1));
    expect(bootstrapRetryDelayMs(BOOTSTRAP_ATTEMPTS)).toBeLessThan(10_000);
  });
});
