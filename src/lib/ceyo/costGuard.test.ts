import { describe, expect, it } from "vitest";
import { chatCostGuard } from "./costGuard";

describe("chat cost guard", () => {
  it("defaults: free 30/5min, paid 120/5min, nothing paused", () => {
    expect(chatCostGuard(false, {})).toEqual({ paused: false, burstPer5Min: 30 });
    expect(chatCostGuard(true, {})).toEqual({ paused: false, burstPer5Min: 120 });
  });

  it("free pause does not touch paid; all-pause touches everyone", () => {
    const env = { CEYO_FREE_CHAT_PAUSED: "1" };
    expect(chatCostGuard(false, env).paused).toBe(true);
    expect(chatCostGuard(true, env).paused).toBe(false);
    expect(chatCostGuard(true, { CEYO_CHAT_PAUSED_ALL: "1" }).paused).toBe(true);
    expect(chatCostGuard(false, { CEYO_FREE_CHAT_PAUSED: "0" }).paused).toBe(false);
  });

  it("burst env is clamped and invalid values fall back", () => {
    expect(chatCostGuard(false, { CEYO_FREE_CHAT_BURST_PER_5MIN: "5" }).burstPer5Min).toBe(5);
    expect(chatCostGuard(false, { CEYO_FREE_CHAT_BURST_PER_5MIN: "9999" }).burstPer5Min).toBe(120);
    expect(chatCostGuard(false, { CEYO_FREE_CHAT_BURST_PER_5MIN: "abc" }).burstPer5Min).toBe(30);
    expect(chatCostGuard(true, { CEYO_PAID_CHAT_BURST_PER_5MIN: "1" }).burstPer5Min).toBe(10);
    expect(chatCostGuard(false, { CEYO_FREE_CHAT_BURST_PER_5MIN: "" }).burstPer5Min).toBe(30);
  });
});
