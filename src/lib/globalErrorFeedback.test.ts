import { beforeEach, describe, expect, it } from "vitest";
import { globalErrorMessage, resetGlobalErrorFeedbackForTests, shouldShowGlobalError } from "./globalErrorFeedback";

describe("globalErrorMessage", () => {
  it("turns an unhandled failure into a user-visible message", () => {
    expect(globalErrorMessage(new Error("Failed to fetch"))).toMatch(/network/i);
    expect(globalErrorMessage(new Error("boom"))).toMatch(/something went wrong/i);
  });
  it("stays quiet for aborts, cancellations and browser noise", () => {
    expect(globalErrorMessage(new DOMException("aborted", "AbortError"))).toBeNull();
    expect(globalErrorMessage(new Error("Google sign-in cancelled"))).toBeNull();
    expect(globalErrorMessage(new Error("ResizeObserver loop completed with undelivered notifications"))).toBeNull();
    expect(globalErrorMessage(null)).toBeNull();
    expect(globalErrorMessage("")).toBeNull();
  });
});

describe("shouldShowGlobalError", () => {
  beforeEach(() => resetGlobalErrorFeedbackForTests());
  it("throttles bursts and dedupes repeats", () => {
    expect(shouldShowGlobalError("a", 1_000)).toBe(true);
    expect(shouldShowGlobalError("b", 2_000)).toBe(false);
    expect(shouldShowGlobalError("a", 5_000)).toBe(false);
    expect(shouldShowGlobalError("a", 12_000)).toBe(true);
  });
});
