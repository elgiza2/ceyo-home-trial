/** @doc Detects Telegram Mini App context and signs the user into Supabase
 *  via our same-origin /api/public/channels/telegram-auth endpoint (verifies
 *  Telegram initData server-side and returns a token_hash we exchange for a
 *  real session). The old Supabase telegram-tasks-bot function is gone
 *  (404), and the Mini App does not load from telegram.ceyo.si (that host
 *  redirects to t.me), so never branch the endpoint on the hostname. */
import { supabase } from "@/integrations/supabase/client";

const BOT_USERNAME = "Ceyoai";
const ENDPOINT = "/api/public/channels/telegram-auth";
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

type TgInset = { top?: number; bottom?: number; left?: number; right?: number };
type TgWebApp = {
  initData?: string;
  initDataUnsafe?: { user?: unknown };
  ready?: () => void;
  expand?: () => void;
  requestFullscreen?: () => void;
  isVersionAtLeast?: (version: string) => boolean;
  onEvent?: (event: string, handler: () => void) => void;
  safeAreaInset?: TgInset;
  contentSafeAreaInset?: TgInset;
  openTelegramLink?: (url: string) => void;
  platform?: string;
  isFullscreen?: boolean;
  BackButton?: { show?: () => void; hide?: () => void; onClick?: (cb: () => void) => void; offClick?: (cb: () => void) => void };
};

function tgWebApp(): TgWebApp | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { Telegram?: { WebApp?: TgWebApp } };
  return w.Telegram?.WebApp ?? null;
}

let telegramInsetsBound = false;
/** Fullscreen hides Telegram's chrome, so mirror its safe-area insets into
 *  the shared --safe-* variables the app chrome already reads. */
function applyTelegramInsets(): void {
  const tg = tgWebApp();
  if (!tg || typeof document === "undefined") return;
  const a = tg.safeAreaInset ?? {}, b = tg.contentSafeAreaInset ?? {};
  const root = document.documentElement.style;
  const set = (name: string, x?: number, y?: number) => {
    const v = Math.max(x ?? 0, y ?? 0);
    if (v > 0) root.setProperty(name, `${v}px`);
  };
  // Fullscreen Telegram chrome (back/menu) overlays content even when the
  // client reports zero insets: reserve its height so nothing sits under it.
  set("--safe-top", Math.max(a.top ?? 0, b.top ?? 0, 112));
  set("--safe-bottom", a.bottom, b.bottom);
  set("--safe-left", a.left, b.left);
  set("--safe-right", a.right, b.right);
}

/** Call as early as possible so Telegram populates initData, expands the
 *  view and goes fullscreen (Bot API 8.0+; older clients just expand). */
let telegramInitRetries = 0;
export function initTelegramWebApp(): void {
  const tg = tgWebApp();
  if (!tg || !isInsideTelegram()) {
    // SDK script may land after boot: keep retrying briefly so fullscreen
    // happens on open, not only after a later tap re-calls init.
    if (typeof window !== "undefined" && telegramInitRetries < 50 && (/[?#&]tgWebApp/.test(window.location.href) || "TelegramWebviewProxy" in window || /Telegram/i.test(navigator.userAgent))) {
      telegramInitRetries++;
      setTimeout(initTelegramWebApp, 100);
    }
    return;
  }
  try { tg.ready?.(); } catch { /* ignore */ }
  try { tg.expand?.(); } catch { /* ignore */ }
  const goFullscreen = () => { try { if (!tg.isFullscreen && tg.requestFullscreen && (tg.isVersionAtLeast?.("8.0") ?? true)) tg.requestFullscreen(); } catch { /* unsupported */ } };
  goFullscreen();
  // SDK/client may not be ready on first tick: retry until fullscreen lands.
  for (const ms of [300, 1000, 2500]) setTimeout(goFullscreen, ms);
  try {
    const onBack = () => { if (window.history.length > 1) window.history.back(); };
    tg.BackButton?.offClick?.(onBack); tg.BackButton?.onClick?.(onBack);
    if (window.location.pathname !== "/") tg.BackButton?.show?.(); else tg.BackButton?.hide?.();
  } catch { /* ignore */ }
  applyTelegramInsets();
  if (!telegramInsetsBound && tg.onEvent) {
    telegramInsetsBound = true;
    for (const ev of ["safeAreaChanged", "contentSafeAreaChanged", "fullscreenChanged", "viewportChanged"]) {
      try { tg.onEvent(ev, applyTelegramInsets); } catch { /* ignore */ }
    }
  }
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
    // Same-origin on every host: the signed initData is the credential and
    // the server verifies its HMAC; the hostname proves nothing.
    const resp = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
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
