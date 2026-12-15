import { describe, expect, it } from "vitest";
import {
  createTokenMeter,
  estimateTokens,
  MAX_NEW_INPUT_TOKENS_PER_STEP,
  MAX_STEP_TOKENS,
  REASONING_ALLOWANCE_TOKENS,
} from "./tokenMetering";

// Regression: a fresh free account hit the daily limit after ONE short
// message with search results. The old metering charged the full
// prompt_tokens (system + tool schemas + history + injected search
// results) once per run, plus unbounded reasoning in completion_tokens,
// and the answer is generated twice on a search turn (draft + verify).
describe("tokenMetering", () => {
  it("one short search turn (draft + verification) counts a small fraction of a free day", () => {
    const meter = createTokenMeter("latest news today?");
    // Step 1: huge fixed prompt (system/tools/search injection), short
    // answer, large invisible reasoning in the provider figure.
    const draft = meter.recordStep({
      promptTokens: 28_000,
      completionTokens: 4_500,
      outputText: "x".repeat(1_200),
    });
    // Step 2: verification re-answer; prompt grew by the draft only.
    const verify = meter.recordStep({
      promptTokens: 28_000 + 4_500,
      completionTokens: 4_200,
      outputText: "x".repeat(1_200),
    });
    expect(draft).toBeLessThan(2_000);
    expect(verify).toBeLessThan(2_000);
    expect(draft + verify).toBeLessThan(50_000 / 10);
  });

  it("fixed prompt overhead and prior history are never charged, on any message", () => {
    for (let message = 0; message < 5; message++) {
      const meter = createTokenMeter("hi");
      const counted = meter.recordStep({
        promptTokens: 30_000 + message * 2_000, // history keeps growing
        completionTokens: 900,
        outputText: "hello there, how can I help?",
      });
      expect(counted).toBeLessThan(1_100);
    }
  });

  it("tool results count once as new input, not again on every later step", () => {
    const meter = createTokenMeter("search for X and summarise");
    // Step 1: model calls the search tool (small visible output).
    meter.recordStep({ promptTokens: 25_000, completionTokens: 120, outputText: "", toolArgsText: '{"query":"X"}' });
    // Step 2: prompt grew by the tool call (already counted) + a ~3k-token
    // search result entering the transcript.
    const withResult = meter.recordStep({
      promptTokens: 25_000 + 120 + 3_000,
      completionTokens: 800,
      outputText: "y".repeat(800),
    });
    expect(withResult).toBeGreaterThan(3_000);
    expect(withResult).toBeLessThan(3_000 + 800 + REASONING_ALLOWANCE_TOKENS);
    // Step 3: same transcript re-sent (verification) — result not re-charged.
    const verify = meter.recordStep({
      promptTokens: 25_000 + 120 + 3_000 + 800,
      completionTokens: 700,
      outputText: "y".repeat(800),
    });
    expect(verify).toBeLessThan(800 + REASONING_ALLOWANCE_TOKENS);
  });

  it("compaction shrinking the prompt does not make regrowth count twice", () => {
    const meter = createTokenMeter("long task");
    meter.recordStep({ promptTokens: 40_000, completionTokens: 500, outputText: "z".repeat(400) });
    // Compaction: prompt drops well below the high-water mark.
    const compacted = meter.recordStep({ promptTokens: 18_000, completionTokens: 500, outputText: "z".repeat(400) });
    expect(compacted).toBeLessThan(500 + REASONING_ALLOWANCE_TOKENS);
    // Regrowth back toward (but not past) the old size: still no input charge.
    const regrown = meter.recordStep({ promptTokens: 30_000, completionTokens: 500, outputText: "z".repeat(400) });
    expect(regrown).toBeLessThan(500 + REASONING_ALLOWANCE_TOKENS);
  });

  it("reasoning beyond the allowance is not charged; visible output always is", () => {
    const meter = createTokenMeter("hi");
    const counted = meter.recordStep({
      promptTokens: 20_000,
      completionTokens: 8_192, // mostly invisible reasoning
      outputText: "short answer",
    });
    expect(counted).toBeLessThanOrEqual(estimateTokens("short answer") + REASONING_ALLOWANCE_TOKENS + estimateTokens("hi"));
    // A genuinely long visible answer counts in full even if the
    // provider under-reports completion.
    const meter2 = createTokenMeter("write a long report");
    const long = meter2.recordStep({
      promptTokens: 20_000,
      completionTokens: 10,
      outputText: "w".repeat(20_000),
    });
    expect(long).toBeGreaterThanOrEqual(estimateTokens("w".repeat(20_000)));
  });

  it("total-only and missing usage never charge the whole prompt", () => {
    const totalOnly = createTokenMeter("latest news?");
    expect(totalOnly.recordStep({ totalTokens: 32_000, outputText: "a".repeat(600) })).toBeLessThan(2_000);

    const noUsage = createTokenMeter("latest news?");
    const first = noUsage.recordStep({ outputText: "a".repeat(600), promptEstimateTokens: 30_000 });
    expect(first).toBeLessThan(1_000);
    // Later step, transcript estimate grew by a tool result: only the
    // growth (minus the previous output) counts, capped per step.
    const second = noUsage.recordStep({ outputText: "a".repeat(600), promptEstimateTokens: 30_000 + 150 + 20_000 });
    expect(second).toBeLessThanOrEqual(150 + MAX_NEW_INPUT_TOKENS_PER_STEP);
  });

  it("a bogus provider figure cannot wipe out a day in one step", () => {
    const meter = createTokenMeter("hi");
    meter.recordStep({ promptTokens: 25_000, completionTokens: 100, outputText: "ok" });
    const bogus = meter.recordStep({
      promptTokens: 5_000_000,
      completionTokens: 5_000_000,
      outputText: "ok",
    });
    expect(bogus).toBeLessThanOrEqual(MAX_STEP_TOKENS);
    expect(bogus).toBeLessThan(50_000);
  });

  it("long multi-step tasks still accumulate toward the cap", () => {
    const meter = createTokenMeter("build the whole thing");
    let prompt = 25_000;
    let total = 0;
    for (let step = 0; step < 20; step++) {
      total += meter.recordStep({
        promptTokens: prompt,
        completionTokens: 2_000,
        outputText: "c".repeat(4_000),
      });
      prompt += 2_000 + 2_500; // previous completion + a new tool result
    }
    expect(total).toBeGreaterThan(50_000);
  });

  it("estimateTokens weighs Arabic text denser than Latin", () => {
    expect(estimateTokens("")).toBe(0);
    expect(estimateTokens("a".repeat(400))).toBe(100);
    expect(estimateTokens("ا".repeat(400))).toBe(200);
  });
});
