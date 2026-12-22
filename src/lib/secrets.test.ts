import { describe, expect, it } from "vitest";
import { redactSecrets, redactSecretsDeep } from "./secrets";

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

describe("redactSecrets provider prefixes + Arabic labels", () => {
  it("redacts Ceyo/Stripe/Groq-style keys and Arabic password labels", () => {
    const fake = (p: string) => p + "a".repeat(32);
    for (const key of [fake("ceyo_live_"), fake("sk_live_"), fake("gsk_"), fake("whsec_")]) {
      expect(redactSecrets(`key ${key} end`).text).not.toContain(key);
    }
    expect(redactSecrets("كلمة السر هي hunter2secret").text).not.toContain("hunter2secret");
    expect(redactSecrets("الباسورد: hunter2secret").text).not.toContain("hunter2secret");
    // Ordinary prose is untouched.
    expect(redactSecrets("كلمة السر مهمة لحماية حسابك").redacted).toBe(false);
  });
});
