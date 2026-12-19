import { describe, expect, it, vi } from "vitest";
import { voiceRateForModel, voiceUsageTokens, estimateVoiceCostUsd } from "./session";

const recordDailyTokens = vi.fn(async () => undefined);
vi.mock("@/lib/ceyo/usage.server", () => ({ recordDailyTokens }));

function fakeDb() {
  const rows = new Map<string, any>();
  return {
    rows,
    from() {
      let id = "";
      const chain: any = {
        select: () => chain,
        eq: (_c: string, v: string) => { id = v; return chain; },
        maybeSingle: async () => ({ data: rows.get(id) ?? null }),
        upsert: async (row: any) => { rows.set(row.id, { ...rows.get(row.id), ...row }); return { error: null }; },
        update: (patch: any) => ({ eq: async () => { rows.set(id, { ...rows.get(id), ...patch }); return { error: null }; } }),
      };
      return chain;
    },
  };
}

describe("voice usage metering", () => {
  it("prices minutes by model", () => {
    expect(voiceRateForModel("openai/gpt-live-1.2").tokensPerMinute).toBe(5000);
    expect(voiceRateForModel("openai/gpt-live-1.1").tokensPerMinute).toBe(4000);
    expect(voiceRateForModel("pipeline").tokensPerMinute).toBe(3000);
    expect(voiceUsageTokens(600, "openai/gpt-live-1.1")).toBe(40_000);
    expect(voiceUsageTokens(0)).toBe(0);
    expect(estimateVoiceCostUsd(60, "openai/gpt-live-1.2")).toBe(0.05);
  });

  it("charges once across worker + client end reports, delta only", async () => {
    const { recordVoiceCallUsage } = await import("./voiceMetering.server");
    const db = fakeDb();
    const base = { callId: "c1", userId: "u1", botId: "b1", conversationId: "v1", language: "ar", model: "openai/gpt-live-1.1" };
    const first = await recordVoiceCallUsage(db, { ...base, durationSeconds: 600, source: "worker" });
    expect(first.chargedTokens).toBe(40_000);
    const replay = await recordVoiceCallUsage(db, { ...base, durationSeconds: 600, source: "client-followup" });
    expect(replay.chargedTokens).toBe(0);
    const longer = await recordVoiceCallUsage(db, { ...base, durationSeconds: 660, source: "client-followup" });
    expect(longer.chargedTokens).toBe(4_000);
    expect(recordDailyTokens).toHaveBeenCalledTimes(2);
    expect(db.rows.get("c1").metadata.usageTokens).toBe(44_000);
  });
});
