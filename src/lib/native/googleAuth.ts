import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { Capacitor } from "@capacitor/core";
import { supabase } from "@/integrations/supabase/client";

/** Hard ceiling for a Google/provider sign-in attempt: after this the UI
 *  stops spinning, says so, and lets the user retry instead of hanging. */
export const PROVIDER_AUTH_TIMEOUT_MS = 120_000;
export const NATIVE_GOOGLE_RETURN = "https://app.ceyo.si/auth/native-return";
export const NATIVE_GOOGLE_CALLBACK = "ceyo://auth/callback";

export function nativeGoogleCode(raw: string): string | null {
  try {
    const url = new URL(raw);
    if (url.protocol !== "ceyo:" || url.hostname !== "auth" || url.pathname !== "/callback") return null;
    const code = url.searchParams.get("code");
    return code && code.length <= 2048 ? code : null;
  } catch { return null; }
}

let nativeClient: SupabaseClient | undefined;
function authClient() {
  // Publishable configuration only; never embed the Google client secret.
  if (!nativeClient) nativeClient = createClient("https://kcrssdgsefhpzoidlhhm.supabase.co", "sb_publishable_qoVkpETZyG-dHOq_XYnFPw_vrxR_aJC", {
    auth: {
      flowType: "pkce", detectSessionInUrl: false, persistSession: true,
      autoRefreshToken: false, storageKey: "ceyo-native-google", storage: window.localStorage,
    },
  });
  return nativeClient;
}

export type NativeOAuthProvider = "google" | "apple" | "azure";

/** Android opens every provider in the system browser and returns a PKCE code to the app. */
export async function startNativeOAuth(provider: NativeOAuthProvider) {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== "android") return false;
  const { Browser } = await import("@capacitor/browser");
  const { data, error } = await authClient().auth.signInWithOAuth({
    provider,
    options: { redirectTo: NATIVE_GOOGLE_RETURN, skipBrowserRedirect: true, ...(provider === "azure" ? { scopes: "email" } : {}) },
  });
  if (error) throw error;
  if (!data.url) throw new Error("Sign-in unavailable");
  await Browser.open({ url: data.url });
  return true;
}

export const startNativeGoogle = () => startNativeOAuth("google");

/** Only a PKCE code reaches the custom scheme; session tokens never enter a URL. */
export async function listenNativeGoogle(onSuccess: () => void, onError: (error: unknown) => void) {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== "android") return () => {};
  const { App } = await import("@capacitor/app");
  let exchanging = false;
  let disposed = false;
  const receive = async (url: string) => {
    const code = nativeGoogleCode(url);
    if (!code || exchanging || disposed) return;
    exchanging = true;
    try {
      const { data, error } = await authClient().auth.exchangeCodeForSession(code);
      if (error) throw error;
      if (!data.session) throw new Error("Sign-in unavailable");
      const restored = await supabase.auth.setSession({ access_token: data.session.access_token, refresh_token: data.session.refresh_token });
      if (restored.error) throw restored.error;
      const verified = await supabase.auth.getUser();
      if (verified.error || !verified.data.user) throw new Error("Sign-in could not be verified");
      window.localStorage.removeItem("ceyo-native-google");
      if (!disposed) onSuccess();
    } catch (error) { if (!disposed) onError(error); }
    finally { exchanging = false; }
  };
  const listener = await App.addListener("appUrlOpen", ({ url }) => { void receive(url); });
  const launch = await App.getLaunchUrl();
  if (launch?.url) void receive(launch.url);
  return () => { disposed = true; void listener.remove(); };
}
/** Google sign-in inside the Android app via Credential Manager: the native
 *  account sheet opens over the app — no browser, no external redirect.
 *  Returns false when this build has no native bridge (old app / web), so the
 *  caller falls back to the PKCE flow (startNativeGoogle via
 *  startNativeOAuth) and then the web OAuth flow; never tell the user to
 *  update the app. A present bridge that fails throws instead of silently
 *  redirecting the user out of the app. */
export async function startGoogleCredentialManager(): Promise<boolean> {
  const bridge = (window as any).MegsyAndroid as { googleSignIn?: (nonce: string) => void } | undefined;
  if (!bridge?.googleSignIn) {
    // Old Android app shell without Credential Manager: when the PKCE
    // fallback can run (Capacitor Android) return false so the caller
    // starts it; otherwise stay in-app with a friendly, generic message
    // instead of an external browser page — with no mention of updating.
    const inAndroidApp = Boolean(bridge) || /CeyoAndroid\//.test(window.navigator?.userAgent || "");
    if (inAndroidApp && !(Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android"))
      throw new Error("Google sign-in isn't available right now. Please try another sign-in option.");
    return false;
  }
  const rawNonce = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, "0")).join("");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(rawNonce));
  const hashedNonce = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
  const token = await new Promise<string>((resolve, reject) => {
    const timer = window.setTimeout(() => { cleanup(); reject(new Error("Google sign-in timed out")); }, PROVIDER_AUTH_TIMEOUT_MS);
    const cleanup = () => { window.clearTimeout(timer); delete (window as any).megsyGoogleCredential; };
    (window as any).megsyGoogleCredential = (idToken: string | null, error: string | null) => {
      cleanup();
      if (idToken) resolve(idToken);
      else reject(new Error(error === "cancelled" ? "Google sign-in cancelled" : "Google sign-in unavailable"));
    };
    bridge.googleSignIn!(hashedNonce);
  });
  const { data, error } = await Promise.race([
    supabase.auth.signInWithIdToken({ provider: "google", token, nonce: rawNonce }),
    new Promise<never>((_, reject) =>
      window.setTimeout(() => reject(new Error("Google sign-in timed out")), 30_000)),
  ]);
  if (error) throw error;
  if (!data.session) throw new Error("Sign-in unavailable");
  return true;
}
