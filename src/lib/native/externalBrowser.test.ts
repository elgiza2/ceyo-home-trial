import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: () => false, getPlatform: () => "web" },
}));
vi.mock("@/integrations/supabase/legacyClient", () => ({ supabase: { auth: {} } }));

import { isHttpsUrl, openExternalBrowser, shouldUseExternalBrowser } from "./externalBrowser";

afterEach(() => {
  delete (window as unknown as { MegsyAndroid?: unknown }).MegsyAndroid;
  vi.restoreAllMocks();
});

describe("externalBrowser", () => {
  it("detects the Android WebView shell", () => {
    expect(shouldUseExternalBrowser()).toBe(false);
    (window as unknown as { MegsyAndroid?: unknown }).MegsyAndroid = {};
    expect(shouldUseExternalBrowser()).toBe(true);
  });

  it("only accepts https connect URLs", () => {
    expect(isHttpsUrl("https://connect.composio.dev/link/a")).toBe(true);
    expect(isHttpsUrl("about:blank")).toBe(false);
    expect(isHttpsUrl("http://example.com")).toBe(false);
    expect(isHttpsUrl(undefined)).toBe(false);
  });

  it("opens the real URL directly, never about:blank", async () => {
    const open = vi.spyOn(window, "open").mockReturnValue({} as Window);
    await expect(openExternalBrowser("https://accounts.google.com/o/oauth2/auth?x=1")).resolves.toBe("external");
    expect(open).toHaveBeenCalledWith("https://accounts.google.com/o/oauth2/auth?x=1", "_blank", "noopener");
  });

  it("refuses to open a blank/invalid URL", async () => {
    const open = vi.spyOn(window, "open");
    await expect(openExternalBrowser("about:blank")).rejects.toThrow(/unavailable/);
    expect(open).not.toHaveBeenCalled();
  });
});
