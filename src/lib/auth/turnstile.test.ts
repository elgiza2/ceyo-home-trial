import { afterEach, describe, expect, it, vi } from "vitest";
import {
  captchaOption,
  captchaOptions,
  getTurnstileToken,
  turnstileSiteKey,
} from "./turnstile";

afterEach(() => {
  delete (window as { turnstile?: unknown }).turnstile;
  document.body.innerHTML = "";
});

describe("turnstile readiness", () => {
  it("is disabled without a site key (fail-open, today's behavior)", async () => {
    expect(turnstileSiteKey({})).toBeUndefined();
    expect(turnstileSiteKey({ VITE_TURNSTILE_SITE_KEY: "  " })).toBeUndefined();
    expect(turnstileSiteKey({ VITE_TURNSTILE_SITE_KEY: " 0xabc " })).toBe("0xabc");
    await expect(getTurnstileToken(undefined)).resolves.toBeUndefined();
    expect(captchaOption(undefined)).toEqual({});
    expect(captchaOption("tok")).toEqual({ captchaToken: "tok" });
  });

  it("mints a fresh token per call and cleans up the widget", async () => {
    let n = 0;
    const remove = vi.fn();
    (window as { turnstile?: unknown }).turnstile = {
      render: (_el: HTMLElement, opts: Record<string, unknown>) => {
        const cb = opts.callback as (t: string) => void;
        queueMicrotask(() => cb(`token-${++n}`));
        return `w${n}`;
      },
      execute: vi.fn(),
      remove,
    };
    await expect(getTurnstileToken("site-key")).resolves.toBe("token-1");
    await expect(getTurnstileToken("site-key")).resolves.toBe("token-2");
    expect(remove).toHaveBeenCalledTimes(2);
    expect(document.body.children.length).toBe(0);
  });

  it("rejects on widget error instead of hanging the auth form", async () => {
    (window as { turnstile?: unknown }).turnstile = {
      render: (_el: HTMLElement, opts: Record<string, unknown>) => {
        const cb = opts["error-callback"] as () => void;
        queueMicrotask(cb);
        return "w1";
      },
      execute: vi.fn(),
      remove: vi.fn(),
    };
    await expect(getTurnstileToken("site-key")).rejects.toThrow("captcha_failed");
    expect(document.body.children.length).toBe(0);
  });

  it("captchaOptions is empty when no site key is configured", async () => {
    await expect(captchaOptions()).resolves.toEqual({});
  });
});
