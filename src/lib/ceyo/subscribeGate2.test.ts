import { describe, expect, it } from "vitest";
import { gateState, subscribeGateFallback, subscribeGatePrompt, type GateStatus } from "./subscribeGate";

const gate = (over: Partial<GateStatus> = {}): GateStatus => ({
  hasAccess: false,
  isPaid: false,
  plan: "free",
  tokensToday: 0,
  tokenLimit: 50000,
  ...over,
});

describe("gateState", () => {
  it.each([
    [{ tokensToday: 0, tokenLimit: 50000 }, "no_access"],
    [{ tokensToday: 49999, tokenLimit: 50000 }, "no_access"],
    [{ tokensToday: 50000, tokenLimit: 50000 }, "daily_limit"],
    [{ tokensToday: 60000, tokenLimit: 50000 }, "daily_limit"],
    [{ tokensToday: 0, tokenLimit: 0 }, "no_access"],
    [{ tokensToday: 100, tokenLimit: 0 }, "no_access"],
    [{ tokensToday: 0, tokenLimit: -5 }, "no_access"],
  ])("%j -> %s", (over, expected) => {
    expect(gateState(gate(over))).toBe(expected);
  });
});

describe("subscribeGatePrompt", () => {
  it("describes the free plan and no access", () => {
    const prompt = subscribeGatePrompt(gate());
    expect(prompt).toContain("You are Ceyo, a friendly assistant.");
    expect(prompt).toContain("plan: free");
    expect(prompt).toContain("Never mention token numbers");
    expect(prompt).not.toContain("50,000");
    expect(prompt).toContain("The user has no access yet");
    expect(prompt).toContain("free plan (no card needed)"); expect(prompt).not.toContain("500,000 tokens a day");
    expect(prompt).toContain("Do NOT carry out, start, plan in detail or pretend to do any task");
    expect(prompt).toContain("[See plans](/pricing)");
    expect(prompt).toContain("invite them to start with the free plan");
  });
  it("describes a paid daily limit with the plan name", () => {
    const prompt = subscribeGatePrompt(gate({ isPaid: true, plan: "pro", tokensToday: 500000, tokenLimit: 500000 }));
    expect(prompt).toContain("plan: pro");
    expect(prompt).not.toContain("500,000");
    expect(prompt).toContain("The user is on the pro plan and used today's allowance.");
    expect(prompt).toContain("explain their limit renews tomorrow");
  });
  it("describes a free daily limit without a plan name", () => {
    const prompt = subscribeGatePrompt(gate({ tokensToday: 50000, tokenLimit: 50000 }));
    expect(prompt).toContain("The user is on the free plan and used today's allowance.");
  });
  it("never leaks token numbers to the model prompt", () => {
    const prompt = subscribeGatePrompt(gate({ tokensToday: 1234567, tokenLimit: 1000000 }));
    expect(prompt).not.toContain("1,234,567");
    expect(prompt).not.toContain("1,000,000");
    expect(prompt).toContain("only Ultra raises the daily limit");
  });
  it("ends with the exact pricing link on its own line", () => {
    const prompt = subscribeGatePrompt(gate());
    expect(prompt.trimEnd().endsWith("[See plans](/pricing)")).toBe(true);
  });
  it("never claims work was done", () => {
    expect(subscribeGatePrompt(gate())).toContain("Never claim work was done.");
  });
});

describe("subscribeGateFallback", () => {
  it("replies in Arabic for Arabic input", () => {
    const out = subscribeGateFallback("عايز أعمل موقع");
    expect(out).toContain("حابب أساعدك في ده فورًا!");
    expect(out).toContain("الباقة المجانية");
    expect(out).toContain("[شوف الباقات](/pricing)");
  });
  it("replies in English otherwise", () => {
    const out = subscribeGateFallback("I want a website");
    expect(out).toContain("I'd love to help with that!");
    expect(out).toContain("free plan");
    expect(out).toContain("[See plans](/pricing)");
  });
  it("detects Arabic anywhere in the message", () => {
    expect(subscribeGateFallback("hello مرحبا")).toContain("حابب أساعدك");
    expect(subscribeGateFallback("")).toContain("I'd love to help");
    expect(subscribeGateFallback("12345")).toContain("I'd love to help");
  });
  it("mentions the free plan and renewal in both languages", () => {
    expect(subscribeGateFallback("hi")).toContain("free plan (no card needed)");
    expect(subscribeGateFallback("hi")).toContain("renew tomorrow");
    expect(subscribeGateFallback("مرحبا")).toContain("من غير كارت");
    expect(subscribeGateFallback("مرحبا")).toContain("هتتجدد بكرة");
  });
});
