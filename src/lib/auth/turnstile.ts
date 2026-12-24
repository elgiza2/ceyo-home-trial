/**
 * Cloudflare Turnstile readiness for Supabase Auth (Dec 24 2026).
 *
 * Fail-open by design until the operator flips both switches:
 *  1. VITE_TURNSTILE_SITE_KEY set in the frontend build (this file), and
 *  2. server captcha enabled in Supabase (scripts/resend-auth-config.mjs
 *     CEYO_ENABLE_TURNSTILE=1, only after native auth is proven).
 * With no site key, getTurnstileToken() resolves undefined and every auth
 * call behaves exactly as today. With a site key, each call mints a FRESH
 * single-use token (tokens cannot be replayed across auth attempts).
 *
 * The widget is rendered on demand in an offscreen container with
 * appearance "interaction-only": no design change to the auth screens;
 * a challenge UI appears only when Cloudflare actually requires one.
 */

type TurnstileApi = {
  render: (
    el: HTMLElement,
    opts: Record<string, unknown>,
  ) => string;
  execute: (id: string) => void;
  remove: (id: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

export function turnstileSiteKey(
  env: Record<string, string | undefined> = import.meta.env as Record<
    string,
    string | undefined
  >,
): string | undefined {
  const key = env.VITE_TURNSTILE_SITE_KEY?.trim();
  return key ? key : undefined;
}

/** Spread into supabase auth options: {} when captcha is not configured. */
export function captchaOption(
  token: string | undefined,
): { captchaToken: string } | Record<string, never> {
  return token ? { captchaToken: token } : {};
}

let scriptPromise: Promise<TurnstileApi> | null = null;

function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement("script");
    script.src =
      "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.defer = true;
    const timer = window.setTimeout(() => {
      scriptPromise = null; // a hung load must not poison every later attempt
      script.remove();
      reject(new Error("captcha_load_timeout"));
    }, 15_000);
    script.onload = () => {
      window.clearTimeout(timer);
      if (window.turnstile) resolve(window.turnstile);
      else reject(new Error("captcha_unavailable"));
    };
    script.onerror = () => {
      window.clearTimeout(timer);
      scriptPromise = null; // allow a later retry (e.g. transient network)
      reject(new Error("captcha_load_failed"));
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

// Serialize token mints: two parallel auth attempts must not share a
// widget or a token.
let mintChain: Promise<unknown> = Promise.resolve();

export function getTurnstileToken(
  siteKey: string | undefined = turnstileSiteKey(),
): Promise<string | undefined> {
  if (!siteKey) return Promise.resolve(undefined);
  const run = mintChain.then(() => mintToken(siteKey));
  mintChain = run.catch(() => undefined);
  return run;
}

async function mintToken(siteKey: string): Promise<string> {
  const api = await loadTurnstile();
  return new Promise<string>((resolve, reject) => {
    const container = document.createElement("div");
    container.style.position = "fixed";
    container.style.bottom = "16px";
    container.style.insetInlineEnd = "16px";
    container.style.zIndex = "9999";
    document.body.appendChild(container);
    let widgetId: string | undefined;
    const cleanup = () => {
      window.clearTimeout(timer);
      try {
        if (widgetId !== undefined) api.remove(widgetId);
      } catch {
        /* widget already gone */
      }
      container.remove();
    };
    const timer = window.setTimeout(() => {
      cleanup();
      reject(new Error("captcha_timeout"));
    }, 30_000);
    try {
      widgetId = api.render(container, {
        sitekey: siteKey,
        appearance: "interaction-only",
        execution: "execute",
        callback: (token: string) => {
          cleanup();
          resolve(token);
        },
        "error-callback": () => {
          cleanup();
          reject(new Error("captcha_failed"));
        },
        "expired-callback": () => {
          cleanup();
          reject(new Error("captcha_expired"));
        },
      });
      api.execute(widgetId);
    } catch (e) {
      cleanup();
      reject(e instanceof Error ? e : new Error("captcha_failed"));
    }
  });
}

/** Convenience for auth call sites: options fragment, fresh token. */
export async function captchaOptions(): Promise<
  { captchaToken: string } | Record<string, never>
> {
  return captchaOption(await getTurnstileToken());
}
