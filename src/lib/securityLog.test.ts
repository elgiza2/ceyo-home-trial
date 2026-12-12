// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { logSecurityEvent, safeSecretEqual } from "./securityLog";

describe("safeSecretEqual", () => {
  it("matches equal secrets only", () => {
    expect(safeSecretEqual("abc123", "abc123")).toBe(true);
    expect(safeSecretEqual("abc123", "abc124")).toBe(false);
    expect(safeSecretEqual("abc", "abc123")).toBe(false);
    expect(safeSecretEqual("", "")).toBe(false);
  });
});
describe("logSecurityEvent", () => {
  it("emits structured JSON without secrets", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    logSecurityEvent("auth_failed", { route: "ceyo-jobs" });
    const entry = JSON.parse(String(spy.mock.calls[0][0]));
    expect(entry.security).toBe("auth_failed");
    expect(entry.route).toBe("ceyo-jobs");
    spy.mockRestore();
  });
});
