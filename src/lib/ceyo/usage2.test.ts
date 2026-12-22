import { describe, expect, it } from "vitest";
import {
  DAILY_LIMIT_MESSAGE,
  FREE_BOT_LIMIT,
  FREE_DAILY_TOKEN_LIMIT,
  NO_ACCESS_MESSAGE,
  blockedMessage,
  dailyLimitForPlan,
  isUsageExhausted,
  usageMessageText,
  usagePercent,
  type UsageStatus,
} from "./usage";

const status = (over: Partial<UsageStatus> = {}): UsageStatus => ({
  plan: "free",
  isPaid: false,
  hasAccess: true,
  trialActive: false,
  trialEndsAt: null,
  trialUsed: false,
  tokensToday: 0,
  tokenLimit: 50000,
  allowanceUsd: 10,
  spentUsd: 0,
  remainingUsd: 10,
  stepUsd: 0.01,
  ...over,
});

describe("usagePercent", () => {
  // Token cap first: the legacy USD allowance is not reconciled for paid
  // accounts, so USD percent showed subscribers near 100% of "today's limit".
  it.each([
    [0, 50000, 0],
    [25000, 50000, 50],
    [60000, 250000, 24],
    [250000, 250000, 100],
    [300000, 250000, 100],
  ])("tokens %d of %d -> %d%%", (tokens, limit, expected) => {
    expect(usagePercent(status({ tokensToday: tokens, tokenLimit: limit, spentUsd: 10, allowanceUsd: 10 }))).toBe(expected);
  });
  it("falls back to USD only when there is no token cap", () => {
    expect(usagePercent(status({ tokenLimit: 0, spentUsd: 5, allowanceUsd: 10 }))).toBe(50);
    expect(usagePercent(status({ tokenLimit: 0, allowanceUsd: 0, spentUsd: 0 }))).toBe(100);
    expect(usagePercent(status({ tokenLimit: 0, spentUsd: Number.NaN, allowanceUsd: 10 }))).toBe(0);
  });
});

describe("plan constants", () => {
  it("free tier is 500,000 tokens a day", () => {
    expect(FREE_DAILY_TOKEN_LIMIT).toBe(500000);
  });
  it("free plan includes exactly one bot", () => {
    expect(FREE_BOT_LIMIT).toBe(1);
  });
  it.each([
    ["free", 500000],
    ["plus", 500000],
    ["pro", 500000],
    ["ultra", 1000000],
    ["unknown", 500000],
    ["", 500000],
    ["PRO", 500000],
    ["Plus", 500000],
  ])("dailyLimitForPlan(%j) = %d", (plan, expected) => {
    expect(dailyLimitForPlan(plan)).toBe(expected);
  });
});

describe("isUsageExhausted", () => {
  it("detects the daily-limit message", () => {
    expect(isUsageExhausted(DAILY_LIMIT_MESSAGE)).toBe(true);
    expect(isUsageExhausted(`Error: ${DAILY_LIMIT_MESSAGE} (code 402)`)).toBe(true);
  });
  it("detects the no-access message", () => {
    expect(isUsageExhausted(NO_ACCESS_MESSAGE)).toBe(true);
    expect(isUsageExhausted(`Blocked: ${NO_ACCESS_MESSAGE}`)).toBe(true);
  });
  it.each([
    "Your 3-day free trial has ended",
    "Start your 3-day free trial",
    "1,000,000 free trial tokens",
    "prefix Your 3-day free trial has ended suffix",
  ])("detects legacy message %j", (message) => {
    expect(isUsageExhausted(message)).toBe(true);
  });
  it.each([null, undefined, "", "Something else went wrong", "Could not check usage"])(
    "returns false for %j",
    (message) => {
      expect(isUsageExhausted(message)).toBe(false);
    },
  );
});

describe("usageMessageText", () => {
  it("returns the English message as-is", () => {
    expect(usageMessageText(DAILY_LIMIT_MESSAGE, false)).toBe(DAILY_LIMIT_MESSAGE);
    expect(usageMessageText(NO_ACCESS_MESSAGE, false)).toBe(NO_ACCESS_MESSAGE);
  });
  it("translates to Arabic", () => {
    expect(usageMessageText(DAILY_LIMIT_MESSAGE, true)).toBe(
      "استخدمت حد النهارده كله. الحد بيتجدد بكرة — وباقة Ultra بترفع الحد اليومي.",
    );
    expect(usageMessageText(NO_ACCESS_MESSAGE, true)).toBe(
      "انت على الباقة المجانية، من غير كارت.",
    );
  });
  it("falls back to the no-access message for unknown input", () => {
    expect(usageMessageText("weird error", false)).toBe(NO_ACCESS_MESSAGE);
    expect(usageMessageText("weird error", true)).toBe("انت على الباقة المجانية، من غير كارت.");
  });
});

describe("blockedMessage", () => {
  it("reports no access when hasAccess is false", () => {
    expect(blockedMessage(status({ hasAccess: false }))).toBe(NO_ACCESS_MESSAGE);
    expect(blockedMessage(status({ hasAccess: false, tokensToday: 999999, tokenLimit: 50000 }))).toBe(DAILY_LIMIT_MESSAGE);
  });
  it("reports the daily limit when tokens are used up", () => {
    expect(blockedMessage(status({ tokensToday: 50000, tokenLimit: 50000 }))).toBe(DAILY_LIMIT_MESSAGE);
    expect(blockedMessage(status({ tokensToday: 60000, tokenLimit: 50000 }))).toBe(DAILY_LIMIT_MESSAGE);
  });
  it("reports no access (fail-closed) when tokens remain but hasAccess is true", () => {
    expect(blockedMessage(status({ tokensToday: 100, tokenLimit: 50000 }))).toBe(NO_ACCESS_MESSAGE);
  });
});

describe("messages", () => {
  it("daily-limit message mentions renewal tomorrow", () => {
    expect(DAILY_LIMIT_MESSAGE).toContain("renews tomorrow");
  });
  it("no-access message mentions the free plan", () => {
    expect(NO_ACCESS_MESSAGE).toContain("free plan");
    expect(NO_ACCESS_MESSAGE).not.toMatch(/\d/); // token numbers are never published
  });
});
