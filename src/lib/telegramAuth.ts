/** @doc Detects Telegram Mini App context and signs the user into Supabase
 *  via the /harmony/auth endpoint (verifies Telegram initData server-side
 *  and returns a token_hash we exchange for a real session). */
import { supabase } from "@/integrations/supabase/client";

// Same public project configuration as the main Supabase client. The
// previous hard-coded anon JWT belonged to a different project ref than
// SUPABASE_URL, so the legacy endpoint call was sent with a foreign key.
const SUPABASE_URL = (import.meta.env["VITE_SUPABASE_URL"] as string | undefined) || "https://kcrssdgsefhpzoidlhhm.supabase.co";
// Publishable (public) fallback for the same project, as in native/googleAuth.
const ANON_KEY = (import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string | undefined) || "sb_publishable_qoVkpETZyG-dHOq_XYnFPw_vrxR_aJC";

const BOT_USERNAME = "Ceyoai";
const ENDPOINT = `${SUPABASE_URL}/functions/v1/telegram-tasks-bot/harmony/auth`;
const BOT_MINI_APP_URL = `https://t.me/${BOT_USERNAME}?startapp=login`;

/** Explicit sign-out inside Telegram must stick for this webview session:
 *  otherwise boot auto-login immediately recreates the session (and, after
 *  account deletion, re-registers the account). sessionStorage clears when
 *  the Mini App webview closes, so the next launch auto-signs-in again. */
const SIGNED_OUT_KEY = "ceyo_telegram_signed_out";
export function markTelegramSignedOut(): void {
  try { sessionStorage.setItem(SIGNED_OUT_KEY, "1"); } catch { /* storage unavailable */ }
}
export function telegramExplicitlySignedOut(): boolean {
  try { return sessionStorage.getItem(SIGNED_OUT_KEY) === "1"; } catch { return false; }
}
function clearTelegramSignedOut(): void {
  try { sessionStorage.removeItem(SIGNED_OUT_KEY); } catch { /* storage unavailable */ }
}

type TgWebApp = {
  initData?: string;
  initDataUnsafe?: { user?: unknown };
  ready?: () => void;
  expand?: () => void;
  openTelegramLink?: (url: string) => void;
  platform?: string;
};

function tgWebApp(): TgWebApp | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { Telegram?: { WebApp?: TgWebApp } };
  return w.Telegram?.WebApp ?? null;
}

/** Call as early as possible so Telegram populates initData and expands the view. */
export function initTelegramWebApp(): void {
  const tg = tgWebApp();
  if (!tg) return;
  try { tg.ready?.(); } catch { /* ignore */ }
  try { tg.expand?.(); } catch { /* ignore */ }
}

/** Wait briefly for `initData` — the Telegram SDK sometimes populates it
 *  a tick after `WebApp` is available (especially on iOS/Android clients). */
async function waitForInitData(timeoutMs = 5000): Promise<string | null> {
  const tg = tgWebApp();
  if (!tg) return null;
  if (tg.initData && tg.initData.length > 0) return tg.initData;
  initTelegramWebApp();
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const t = tgWebApp();
    if (t?.initData && t.initData.length > 0) return t.initData;
    await new Promise((r) => setTimeout(r, 80));
  }
  return null;
}

export type TelegramUser={first_name?:string;last_name?:string;username?:string;photo_url?:string};
export function getTelegramUser():TelegramUser|null{const u=tgWebApp()?.initDataUnsafe?.user as TelegramUser|undefined;return u&&typeof u==='object'?u:null}
export function isTelegramVersion():boolean{return isInsideTelegram()||(typeof window!=='undefined'&&window.location.hostname==='telegram.ceyo.si')}
export function getTelegramInitData(): string | null {
  const tg = tgWebApp();
  if (tg?.initData && tg.initData.length > 0) return tg.initData;
  return null;
}

/** True when the page is running inside the Telegram in-app browser / Mini App,
 *  even if initData hasn't populated yet. */
export function isInsideTelegram(): boolean {
  const tg = tgWebApp();
  if (!tg) return false;
  if (tg.initData && tg.initData.length > 0) return true;
  if (tg.initDataUnsafe && (tg.initDataUnsafe as { user?: unknown }).user) return true;
  if (typeof tg.platform === "string" && tg.platform && tg.platform !== "unknown") return true;
  return false;
}

/** Open the bot's Main Mini App directly. `?startapp=login` launches the
 *  Mini App (configured via BotFather → Menu Button / Main Mini App) with
 *  `start_param=login`, so Telegram signs the user's identity into `initData`
 *  and our auto-login runs on arrival — no manual /start step needed. */
export function openBotForLogin() {
  const tg = tgWebApp();
  // `tg.openTelegramLink` is a no-op stub outside the real Telegram client
  // (the telegram-web-app.js SDK is loaded globally, so `tg` is truthy in
  // regular browsers too). Only use it when we're actually inside Telegram;
  // otherwise fall back to opening the deep link in a new tab so desktop /
  // mobile Safari users are handed off to Telegram to launch the Mini App.
  if (isInsideTelegram() && tg?.openTelegramLink) {
    tg.openTelegramLink(BOT_MINI_APP_URL);
  } else if (typeof window !== "undefined") {
    // Same-tab navigation is more reliable on mobile than window.open(): it
    // hands the browser directly to Telegram instead of leaving the user in a
    // background tab that cannot ever receive Telegram initData.
    window.location.href = BOT_MINI_APP_URL;
  }
}

let telegramSignInInFlight: Promise<{ ok: boolean; error?: string }> | null = null;

/** One shared in-flight attempt: startup and the auth page must not race
 *  single-use login tokens or publish duplicate sign-in transitions. */
export function signInWithTelegram(): Promise<{ ok: boolean; error?: string }> {
  // An explicit sign-in attempt overrides a previous explicit sign-out;
  // tryAutoLoginTelegram checks the flag before ever reaching here.
  clearTelegramSignedOut();
  if (!telegramSignInInFlight) {
    telegramSignInInFlight = signInWithTelegramOnce().finally(() => { telegramSignInInFlight = null; });
  }
  return telegramSignInInFlight;
}

async function signInWithTelegramOnce(): Promise<{ ok: boolean; error?: string }> {
  try {
    // Give the Telegram SDK a moment to populate initData on slow clients.
    const initData = getTelegramInitData() ?? (await waitForInitData());
    if (!initData) {
      // Either not inside Telegram, or inside Telegram's in-app browser but
      // not launched as a Mini App (no initData). In both cases the fix is
      // the same: relaunch through the bot's Main Mini App gateway so
      // Telegram signs the user's identity into initData automatically.
      openBotForLogin();
      return { ok: false, error: isInsideTelegram() ? "no_init_data" : "not_in_telegram" };
    }
    // Telegram version only: on telegram.ceyo.si use our own initData auth
    // (auto-registration); other hosts keep the legacy endpoint untouched.
    const onTelegramHost = typeof window !== "undefined" && window.location.hostname === "telegram.ceyo.si";
    if (!onTelegramHost && !ANON_KEY) return { ok: false, error: "auth_unavailable" };
    const resp = await fetch(onTelegramHost ? "/api/public/channels/telegram-auth" : ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(ANON_KEY ? { apikey: ANON_KEY } : {}),
        // New sb_publishable_ keys are opaque, not bearer JWTs (the main
        // client strips them from Authorization for the same reason).
        ...(ANON_KEY.startsWith("eyJ") ? { Authorization: `Bearer ${ANON_KEY}` } : {}),
      },
      body: JSON.stringify({ initData }),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data.token_hash || !data.email) {
      return { ok: false, error: data?.error || `auth_failed_${resp.status}` };
    }
    const { data: authData, error } = await supabase.auth.verifyOtp({
      token_hash: data.token_hash,
      // Supabase's current token-hash flow verifies email magic links with
      // type "email". "magiclink" is deprecated and can create/link the user
      // server-side while failing to persist a browser session client-side.
      type: "email",
    });
    if (error) return { ok: false, error: error.message };
    if (!authData.session?.access_token || !authData.session?.refresh_token) {
      return { ok: false, error: "session_unavailable" };
    }
    {
      const { error: setErr } = await supabase.auth.setSession({
        access_token: authData.session.access_token,
        refresh_token: authData.session.refresh_token,
      });
      if (setErr) return { ok: false, error: setErr.message };
    }
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

/** Auto-login when opened inside Telegram Mini App and not already signed in. */
export async function tryAutoLoginTelegram(): Promise<boolean> {
  const onTelegramHost = typeof window !== "undefined" && window.location.hostname === "telegram.ceyo.si";
  if (!onTelegramHost && !isInsideTelegram()) return false;
  if (telegramExplicitlySignedOut()) return false;
  const { data } = await supabase.auth.getSession();
  // Already signed in counts as success for callers deciding whether to
  // leave the auth/welcome screens; explicit sign-out returned above.
  if (data.session) return true;
  const r = await signInWithTelegram();
  return r.ok;
}
