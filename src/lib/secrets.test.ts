import { describe, expect, it } from "vitest";
import { redactSecretsDeep } from "./secrets";

describe("redactSecretsDeep", () => {
  it("redacts sensitive keys and secret-shaped strings before persistence", () => {
    const out = redactSecretsDeep({
      part: {
        args: {
          headers: { Authorization: "Bearer abcdefghijklmnopqrstuvwxyz" },
          api_key: "plain-secret-value",
          query: "token=abcdefghijklmnopqrstuvwxyz",
        },
        result: "done with sk-abcdefghijklmnopqrstuvwxyz123456",
      },
    });
    const text = JSON.stringify(out);
    expect(text).not.toContain("plain-secret-value");
    expect(text).not.toContain("abcdefghijklmnopqrstuvwxyz");
    expect(text).toContain("[redacted]");
  });

  it("caps long strings and survives circular values", () => {
    const value: Record<string, unknown> = { result: "x".repeat(100) };
    value.self = value;
    expect(redactSecretsDeep(value, 10)).toEqual({
      result: "xxxxxxxxxx…[truncated]",
      self: "[circular]",
    });
  });
});
