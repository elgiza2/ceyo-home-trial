import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  native: false,
  platform: "web",
  signInWithIdToken: vi.fn(),
}));

vi.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: () => mocks.native, getPlatform: () => mocks.platform },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { signInWithIdToken: mocks.signInWithIdToken } },
}));

import { NATIVE_GOOGLE_CALLBACK, NATIVE_GOOGLE_RETURN, listenNativeGoogle, nativeGoogleCode, startGoogleCredentialManager, startNativeGoogle, startNativeOAuth } from "./googleAuth";

beforeEach(() => {
  mocks.native = false;
  mocks.platform = "web";
  mocks.signInWithIdToken.mockReset();
  delete (window as any).MegsyAndroid;
  delete (window as any).megsyGoogleCredential;
});

describe("nativeGoogleCode", () => {
  it.each([
    ["ceyo://auth/callback?code=abc123", "abc123"],
    ["ceyo://auth/callback?code=4%2F0Aea", "4/0Aea"],
    ["ceyo://auth/callback?code=x&state=y", "x"],
    // A lone "%" survives URL parsing untouched, so it is returned as-is.
    ["ceyo://auth/callback?code=%", "%"],
    ["ceyo://auth/callback?code=" + "a".repeat(2048), "a".repeat(2048)],
  ])("extracts the PKCE code from %s", (url, expected) => {
    expect(nativeGoogleCode(url)).toBe(expected);
  });

  it.each([
    ["ceyo://auth/callback"],
    ["ceyo://auth/callback?code="],
    ["ceyo://auth/callback?code=" + "a".repeat(2049)],
    ["https://app.ceyo.si/auth/native-return?code=abc"],
    ["ceyo://auth/other?code=abc"],
    ["ceyo://other/callback?code=abc"],
    ["ceyo://auth/callback?token=abc"],
    ["not a url"],
    [""],
  ])("rejects %s", (url) => {
    expect(nativeGoogleCode(url)).toBeNull();
  });

  it("reads the first code when duplicated", () => {
    expect(nativeGoogleCode("ceyo://auth/callback?code=first&code=second")).toBe("first");
  });
});

describe("native OAuth constants", () => {
  it("returns to the app host and listens on the custom scheme", () => {
    expect(NATIVE_GOOGLE_RETURN).toBe("https://app.ceyo.si/auth/native-return");
    expect(NATIVE_GOOGLE_CALLBACK).toBe("ceyo://auth/callback");
    expect(nativeGoogleCode(`${NATIVE_GOOGLE_CALLBACK}?code=z`)).toBe("z");
  });
});

describe("startNativeOAuth off Android", () => {
  it("returns false without opening a browser on the web", async () => {
    await expect(startNativeOAuth("google")).resolves.toBe(false);
    await expect(startNativeOAuth("apple")).resolves.toBe(false);
    await expect(startNativeOAuth("azure")).resolves.toBe(false);
    await expect(startNativeGoogle()).resolves.toBe(false);
  });
});

describe("startGoogleCredentialManager", () => {
  it("returns false on the web so the caller can fall back", async () => {
    await expect(startGoogleCredentialManager()).resolves.toBe(false);
  });

  it("never tells an old app build to update; it shows a friendly message instead", async () => {
    (window as any).MegsyAndroid = {}; // old build: bridge without googleSignIn
    const error = await startGoogleCredentialManager().catch((e) => e);
    expect(error).toBeInstanceOf(Error);
    expect(error.message).not.toMatch(/update/i);
    expect(error.message).toMatch(/try another sign-in option/i);
  });

  it("never tells a CeyoAndroid user-agent shell to update either", async () => {
    const original = window.navigator.userAgent;
    Object.defineProperty(window.navigator, "userAgent", { value: `${original} CeyoAndroid/1.0`, configurable: true });
    try {
      const error = await startGoogleCredentialManager().catch((e) => e);
      expect(error).toBeInstanceOf(Error);
      expect(error.message).not.toMatch(/update/i);
    } finally {
      Object.defineProperty(window.navigator, "userAgent", { value: original, configurable: true });
    }
  });

  it("returns false on Capacitor Android without the bridge so the caller runs the PKCE fallback", async () => {
    mocks.native = true;
    mocks.platform = "android";
    (window as any).MegsyAndroid = {};
    await expect(startGoogleCredentialManager()).resolves.toBe(false);
  });

  it("opens the native account sheet when the bridge is present", async () => {
    const googleSignIn = vi.fn((_nonce: string) => {
      (window as any).megsyGoogleCredential("id-token", null);
    });
    (window as any).MegsyAndroid = { googleSignIn };
    mocks.signInWithIdToken.mockResolvedValue({ data: { session: { access_token: "a" } }, error: null });

    await expect(startGoogleCredentialManager()).resolves.toBe(true);
    expect(googleSignIn).toHaveBeenCalledTimes(1);
    expect(googleSignIn.mock.calls[0][0]).toMatch(/^[0-9a-f]{64}$/); // hashed nonce
    expect(mocks.signInWithIdToken).toHaveBeenCalledWith({
      provider: "google",
      token: "id-token",
      nonce: expect.stringMatching(/^[0-9a-f]{64}$/),
    });
    expect(mocks.signInWithIdToken.mock.calls[0][0].nonce).not.toBe(googleSignIn.mock.calls[0][0]);
  });
});

describe("listenNativeGoogle off Android", () => {
  it("returns a harmless dispose function on the web", async () => {
    const dispose = await listenNativeGoogle(() => {}, () => {});
    expect(typeof dispose).toBe("function");
    expect(() => dispose()).not.toThrow();
  });
});
