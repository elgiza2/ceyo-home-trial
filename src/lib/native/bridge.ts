/** @doc Bridge to the Ceyo Android app (WebView JavascriptInterface `MegsyAndroid`).
 *  Real alarms/reminders are scheduled on the phone; the push token is stored per user.
 *  See docs/android-bridge.md for the native side. No-ops in a normal browser. */
import { supabase } from "@/integrations/supabase/legacyClient";

type NativeApi = {
  saveSession?: (json: string) => void;
  clearSession?: () => void;
  scheduleAlarm?: (json: string) => void;
  scheduleReminder?: (json: string) => void;
  cancel?: (id: string) => void;
  requestPushToken?: () => void;
};

declare global {
  interface Window {
    MegsyAndroid?: NativeApi;
    megsyNativePushToken?: (token: string, pkg?: string) => void;
  }
}

export type NativeTask = { id: string; title: string; kind: string | null; remind_at: string | null; status?: string | null };

function api(): NativeApi | null {
  return typeof window !== "undefined" && window.MegsyAndroid ? window.MegsyAndroid : null;
}

export const isNativeApp = () =>
  !!api() ||
  (typeof window !== "undefined" &&
    (!!(window as unknown as { CeyoNative?: unknown }).CeyoNative ||
      /CeyoAndroid\//.test(navigator.userAgent || "")));

/** Schedule (or reschedule) a task on the phone. Done/past/timeless tasks get cancelled. */
export function syncNativeTask(t: NativeTask): void {
  const a = api();
  if (!a) return;
  try {
    const at = t.remind_at ? new Date(t.remind_at).getTime() : 0;
    if (!at || at < Date.now() || t.status === "done") {
      a.cancel?.(t.id);
      return;
    }
    const payload = JSON.stringify({ id: t.id, title: t.title, at, path: "/tasks" });
    if (t.kind === "alarm") a.scheduleAlarm?.(payload);
    else a.scheduleReminder?.(payload);
  } catch {
    /* ignore bridge errors */
  }
}

export function cancelNativeTask(id: string): void {
  try {
    api()?.cancel?.(id);
  } catch {
    /* ignore */
  }
}

/** Registers this phone for closed-app replies: the native shell hands back its Firebase token,
 *  which is saved for the signed-in user. Re-runs on every sign-in so account switches move the phone. */
let pushBooted = false;

/** Hand the live Supabase session to the native assistant on every
 *  sign-in/refresh, so it never asks a signed-in user to sign in. */
export function pushSessionToNative(session: { access_token: string; refresh_token?: string; expires_at?: number } | null): void {
  const a = api() as (NativeApi & { saveSession?: (j: string) => void; clearSession?: () => void }) | null;
  const ceyo = (typeof window !== "undefined"
    ? (window as unknown as { CeyoNative?: NativeApi }).CeyoNative : undefined);
  const target = a?.saveSession ? a : ceyo;
  if (!target) return;
  try {
    if (!session?.access_token) { target.clearSession?.(); return; }
    target.saveSession?.(JSON.stringify({
      access_token: session.access_token,
      refresh_token: session.refresh_token ?? "",
      expires_at: session.expires_at ?? 0,
      supabase_url: "",
      anon_key: "",
    }));
  } catch { /* bridge errors never break the web app */ }
}

export async function bootNativeBridge(): Promise<void> {
  const a = api();
  if (pushBooted) return;
  if (!a?.requestPushToken && !(window as unknown as { CeyoNative?: unknown }).CeyoNative) return;
  pushBooted = true;
  window.megsyNativePushToken = (token, pkg) => {
    void import("./push.functions")
      .then(({ registerPushToken }) => registerPushToken({ data: { token, pkg: pkg === "si.ceyo.app.trial" ? "si.ceyo.app.trial" : "si.ceyo.app" } }))
      .catch(() => { /* signed out or offline: retried on the next sign-in */ });
  };
  const request = () => { try { a.requestPushToken?.(); } catch { /* push unavailable in this build */ } };
  const { data } = await supabase.auth.getSession();
  pushSessionToNative(data.session);
  if (data.session) { request(); }
  supabase.auth.onAuthStateChange((event, session) => {
    pushSessionToNative(event === "SIGNED_OUT" ? null : session);
    if (event === "SIGNED_IN") { request(); }
  });
}
