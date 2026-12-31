import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  verifyOtp: vi.fn(),
  setSession: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { getSession: mocks.getSession, verifyOtp: mocks.verifyOtp, setSession: mocks.setSession } },
}));

import { initTelegramWebApp, markTelegramSignedOut, signInWithTelegram, tryAutoLoginTelegram } from "./telegramAuth";

const setInitData = (value: string | null) => {
  (window as unknown as { Telegram?: unknown }).Telegram = value
    ? { WebApp: { initData: value, platform: "android", ready: vi.fn(), expand: vi.fn() } }
    : undefined;
};

describe("telegram sign-in", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    setInitData("auth_date=1&hash=abc");
    mocks.getSession.mockResolvedValue({ data: { session: null } });
    mocks.verifyOtp.mockResolvedValue({
      data: { session: { access_token: "at", refresh_token: "rt" } },
      error: null,
    });
    mocks.setSession.mockResolvedValue({ error: null });
    vi.stubGlobal("fetch", vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ token_hash: "th", email: "tg1@telegram.ceyo.si" }),
    })));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    setInitData(null);
  });

  it("auto-login respects an explicit sign-out in this webview session", async () => {
    markTelegramSignedOut();
    await expect(tryAutoLoginTelegram()).resolves.toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("explicit sign-in overrides the sign-out mark and exchanges the token hash", async () => {
    markTelegramSignedOut();
    await expect(signInWithTelegram()).resolves.toEqual({ ok: true });
    expect(sessionStorage.getItem("ceyo_telegram_signed_out")).toBeNull();
    expect(mocks.verifyOtp).toHaveBeenCalledWith({ token_hash: "th", type: "email" });
  });

  it("posts initData to the same-origin endpoint, never the dead legacy function", async () => {
    await expect(signInWithTelegram()).resolves.toEqual({ ok: true });
    expect(fetch).toHaveBeenCalledWith("/api/public/channels/telegram-auth", expect.objectContaining({ method: "POST" }));
  });

  it("requests fullscreen inside Telegram", () => {
    const requestFullscreen = vi.fn();
    (window as unknown as { Telegram?: unknown }).Telegram = {
      WebApp: { initData: "x", platform: "android", ready: vi.fn(), expand: vi.fn(), requestFullscreen, isVersionAtLeast: () => true },
    };
    initTelegramWebApp();
    expect(requestFullscreen).toHaveBeenCalledTimes(1);
  });

  it("does not report success when verifyOtp returns no session", async () => {
    mocks.verifyOtp.mockResolvedValue({ data: { session: null }, error: null });
    await expect(signInWithTelegram()).resolves.toEqual({ ok: false, error: "session_unavailable" });
  });

  it("reports already-signed-in as success for boot redirect decisions", async () => {
    mocks.getSession.mockResolvedValue({ data: { session: { user: { id: "u1" } } } });
    await expect(tryAutoLoginTelegram()).resolves.toBe(true);
    expect(fetch).not.toHaveBeenCalled();
  });
});
