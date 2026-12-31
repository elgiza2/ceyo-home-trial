import { describe, expect, it, vi } from "vitest";
import { alertConfigured, alertTelegramTargets, sendOpsAlert } from "./alert.server";

const okFetch = () => vi.fn(async () => new Response("{}", { status: 200 }));

describe("ops alerting", () => {
  it("is unconfigured without env", async () => {
    expect(alertConfigured({})).toBe(false);
    const r = await sendOpsAlert("test-none", "x", {}, okFetch() as never, 1_000_000);
    expect(r).toEqual({ sent: false, reason: "not_configured" });
  });

  it("sends to telegram and webhook, then throttles same source", async () => {
    const f = okFetch();
    const env = {
      ALERT_TELEGRAM_BOT_TOKEN: "t",
      ALERT_TELEGRAM_CHAT_ID: "1",
      ALERT_WEBHOOK_URL: "https://example.invalid/hook",
    };
    const first = await sendOpsAlert("test-both", "down", env, f as never, 2_000_000);
    expect(first.sent).toBe(true);
    expect(f).toHaveBeenCalledTimes(2);
    const second = await sendOpsAlert("test-both", "down again", env, f as never, 2_060_000);
    expect(second).toEqual({ sent: false, reason: "throttled" });
    const later = await sendOpsAlert("test-both", "still down", env, f as never, 2_000_000 + 5 * 60 * 1000);
    expect(later.sent).toBe(true);
  });

  it("never throws when delivery fails", async () => {
    const f = vi.fn(async () => { throw new Error("network"); });
    const r = await sendOpsAlert("test-fail", "x", { ALERT_WEBHOOK_URL: "https://example.invalid" }, f as never, 3_000_000);
    expect(r.sent).toBe(false);
  });

  it("a failed delivery retries after 60s, not 5 minutes", async () => {
    const env = { ALERT_WEBHOOK_URL: "https://example.invalid/hook" };
    const bad = vi.fn(async () => { throw new Error("network"); });
    const first = await sendOpsAlert("test-retry", "x", env, bad as never, 4_000_000);
    expect(first.sent).toBe(false);
    const tooSoon = await sendOpsAlert("test-retry", "x", env, okFetch() as never, 4_030_000);
    expect(tooSoon).toEqual({ sent: false, reason: "throttled" });
    const retried = await sendOpsAlert("test-retry", "x", env, okFetch() as never, 4_061_000);
    expect(retried.sent).toBe(true);
  });
});

describe("telegram admin alias", () => {
  it("accepts TELEGRAM_ADMIN_IDS list with token fallback", () => {
    expect(alertTelegramTargets({ TELEGRAM_BOT_TOKEN: "t", TELEGRAM_ADMIN_IDS: "1, 2,1" }))
      .toEqual({ token: "t", chatIds: ["1", "2"] });
    expect(alertConfigured({ TELEGRAM_BOT_TOKEN: "t" })).toBe(false);
  });
});

describe("ops alerting fallbacks", () => {
  it("uses the existing security webhook when no alert channel is set", async () => {
    const f = okFetch();
    const r = await sendOpsAlert("test-sec", "x", { CEYO_SECURITY_WEBHOOK_URL: "https://example.invalid/sec" }, f as never, 9_000_000);
    expect(r.sent).toBe(true);
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("can fall back to the support mailbox", async () => {
    const { alertMailTarget } = await import("./alert.server");
    expect(await alertMailTarget({})).toBeNull();
    const mail = await alertMailTarget({ HOSTINGER_SMTP_USER: "support@example.invalid", HOSTINGER_SMTP_PASSWORD: "x", CEYO_OWNER_EMAIL: "owner@example.invalid" });
    expect(mail?.to).toBe("owner@example.invalid");
  });
});
