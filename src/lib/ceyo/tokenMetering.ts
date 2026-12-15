/**
 * Daily-allowance metering for one agent run (internal only — never publish
 * these numbers).
 *
 * Root cause of "fresh free account exhausted after one short search
 * message": the loop charged the provider's full `prompt_tokens` once per
 * RUN. That prompt is mostly fixed overhead the user did not write — the
 * system prompt, every tool schema, planning rules, memory/skills, the
 * whole prior transcript and any server-injected search results — and it
 * was charged again on every new message, every nested/group run and
 * every retry. On top of that, `completion_tokens` includes invisible
 * reasoning, and a search turn generates the answer twice (draft +
 * verification step), so one short ask could burn most of a free day.
 *
 * What counts now, per step:
 *  - the visible output (answer text + tool-call arguments), estimated
 *    from the text itself, plus a bounded allowance for reasoning when
 *    the provider reports more completion than the visible output; and
 *  - NEW input only: the user's latest message on the first step, then
 *    the growth of the prompt above its previous high-water mark (tool
 *    results entering the transcript), minus the previous completion
 *    that was already counted. Fixed overhead, prior history and
 *    re-sent search results are never re-charged; compaction shrinking
 *    the prompt does not make regrowth count twice.
 *
 * Long tasks still accumulate: every step's output and every new tool
 * result counts, so a multi-step task reaches the daily cap as before —
 * a short chat/search turn no longer does.
 */

/** Bounded reasoning counted per step on top of the visible output. */
export const REASONING_ALLOWANCE_TOKENS = 1_024;
/** Cap on new-input tokens counted for one step (several parallel tool
 *  results, each already capped before entering the transcript). */
export const MAX_NEW_INPUT_TOKENS_PER_STEP = 6_000;
/** Hard ceiling for one recorded step: a bogus provider figure must never
 *  wipe out a whole day (the old ceiling was a full top-tier day). */
export const MAX_STEP_TOKENS = 32_768;

/** Rough token estimate: ~4 chars/token, ~2 for Arabic-script text. */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  let arabic = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    if (code >= 0x0600 && code <= 0x06ff) arabic++;
  }
  return Math.ceil(arabic / 2 + (text.length - arabic) / 4);
}

export type StepUsage = {
  /** Provider-reported prompt/input tokens for this step, if any. */
  promptTokens?: number | null;
  /** Provider-reported completion/output tokens (includes reasoning). */
  completionTokens?: number | null;
  /** Provider-reported total when no split is available. */
  totalTokens?: number | null;
  /** Visible answer text produced by this step. */
  outputText?: string;
  /** Tool-call argument text produced by this step. */
  toolArgsText?: string;
  /** Estimated prompt size when the provider reported no usage at all. */
  promptEstimateTokens?: number | null;
};

const finitePositive = (v: number | null | undefined): number | null =>
  typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null;

export type TokenMeter = {
  /** Tokens to record toward the daily allowance for one model step. */
  recordStep(usage: StepUsage): number;
};

/**
 * One meter per agent run. `latestUserText` is the only first-step input
 * charged; everything else in the first prompt (system, tools, history,
 * server-injected search results) is fixed overhead / already counted.
 */
export function createTokenMeter(latestUserText: string): TokenMeter {
  let highWaterPrompt: number | null = null;
  let prevCompletion = 0;
  let firstStep = true;

  return {
    recordStep(usage: StepUsage): number {
      const outputEstimate = estimateTokens(usage.outputText ?? "") + estimateTokens(usage.toolArgsText ?? "");
      let completion = finitePositive(usage.completionTokens);
      let prompt = finitePositive(usage.promptTokens);
      const total = finitePositive(usage.totalTokens);
      if (completion === null && total !== null) {
        // Total-only report: the visible output is the completion share,
        // the rest is prompt (handled by the delta logic below, so the
        // fixed overhead inside it is still not charged).
        completion = Math.min(total, outputEstimate + REASONING_ALLOWANCE_TOKENS);
        if (prompt === null) prompt = Math.max(0, total - completion);
      }
      if (prompt === null) prompt = finitePositive(usage.promptEstimateTokens);

      // Visible output + bounded reasoning; a provider figure below the
      // visible estimate (or absent) falls back to the estimate.
      const countedCompletion = completion === null
        ? outputEstimate
        : Math.min(Math.max(completion, outputEstimate), outputEstimate + REASONING_ALLOWANCE_TOKENS);

      let countedInput = 0;
      if (firstStep) {
        countedInput = Math.min(estimateTokens(latestUserText), MAX_NEW_INPUT_TOKENS_PER_STEP);
        if (prompt !== null) highWaterPrompt = prompt;
      } else if (prompt !== null) {
        if (highWaterPrompt === null) {
          // First prompt figure arrives mid-run (earlier steps reported
          // none): treat it as the baseline, charge no overhead.
          highWaterPrompt = prompt;
        } else if (prompt > highWaterPrompt) {
          // Growth above the high-water mark is new input (tool results,
          // steering) plus the previous completion re-entering the
          // transcript — that completion was already counted.
          countedInput = Math.min(
            Math.max(0, prompt - highWaterPrompt - prevCompletion),
            MAX_NEW_INPUT_TOKENS_PER_STEP,
          );
          highWaterPrompt = prompt;
        }
        // Prompt at/below the high-water mark (re-sent transcript,
        // compaction, retry of the same step): nothing new to charge.
      }

      firstStep = false;
      prevCompletion = completion ?? outputEstimate;
      return Math.min(Math.ceil(countedCompletion + countedInput), MAX_STEP_TOKENS);
    },
  };
}
