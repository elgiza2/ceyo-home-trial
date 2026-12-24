import { z } from "zod";
import { BROWSER_MINUTE_LIMITS, normalizePlanTier } from "@/lib/payments/plans";

export { BROWSER_MINUTE_LIMITS };

/** Disconnecting one control client must not destroy the remote task session. */
export const browserSessionLifetime = { timeout: 600, keepAlive: true };
/** Never replay an action which may already have changed the account. */
export function canRetryBrowserRead(action: string, error: string) {
  return ["read", "look"].includes(action) && /closed|disconnect|ECONNRESET|websocket|connect_over_cdp/i.test(error);
}

/** A page that does not answer within this long counts as hung; the session is restarted. */
export const BROWSER_STEP_TIMEOUT_MS = 30_000;
export const BROWSER_MAX_ATTEMPTS = 3;
/** Repeatable actions are retried after a hang or a dropped connection, on a fresh session from the 2nd retry on. */
export function browserRecovery(action: string, error: string, attempt: number): { retry: boolean; restart: boolean; waitMs: number } {
  const repeatable = ["navigate", "read", "look"].includes(action);
  const broken = /timed out|timeout|closed|disconnect|ECONNRESET|websocket|connect_over_cdp|Target page|crash|net::ERR/i.test(error);
  if (!repeatable || !broken || attempt >= BROWSER_MAX_ATTEMPTS) return { retry: false, restart: false, waitMs: 0 };
  return { retry: true, restart: attempt >= 1 || /timed out|timeout|crash/i.test(error), waitMs: 1000 * 2 ** (attempt - 1) };
}

/** Providers end a browser about 10 minutes after it starts. */
export const BROWSER_SESSION_MS = 600_000;
/** A browser an earlier reply left open is reused only while it clearly has time left. */
export function canResumeBrowser(expiresAt: string | null | undefined, now = Date.now()) {
  const end = expiresAt ? Date.parse(expiresAt) : NaN;
  return Number.isFinite(end) && end - now > 45_000;
}
/** The browser stays open for the next message while the user signs in, or when the bot answered straight after working in it. */
export function keepBrowserOpen(state: { handoff: boolean; idleMs: number; remainingMs: number }) {
  return state.remainingMs > 60_000 && (state.handoff || state.idleMs < 120_000);
}
/** The connection never opened: nothing ran on the page and that browser has ended. */
export function browserNeverConnected(error: string) {
  return /websocket connection failed/i.test(error);
}

export function withBrowserTimeout<T>(work: Promise<T>, ms = BROWSER_STEP_TIMEOUT_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const hung = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error(`Browser page timed out after ${Math.round(ms / 1000)}s`)), ms); });
  return Promise.race([work, hung]).finally(() => clearTimeout(timer));
}

export const browserAction = z.object({
  action: z.enum(["navigate", "read", "click", "fill", "press", "login", "look", "show_user", "click_at", "type_text", "fill_vault", "inspect_url"]),
  x: z.number().int().min(0).max(4000).optional(),
  y: z.number().int().min(0).max(4000).optional(),
  question: z.string().max(1000).optional(),
  url: z.string().url().optional(),
  selector: z.string().min(1).max(500).optional(),
  value: z.string().max(10000).optional(),
  /** Server-set origin binding for vault fills: the fill only happens if
   *  the page's actual hostname strictly matches this host, checked in the
   *  same page evaluation as the fill. A model-supplied value can only
   *  restrict its own fill, never widen it. */
  expected_host: z.string().max(253).optional(),
});
export function publicBrowserUrl(raw: string) {
  const url = new URL(raw);
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  // SSRF guard: public http(s) hosts only. IP literals in every spelling
  // (dotted quad, single decimal, hex, IPv6) are rejected outright — a real
  // public site the agent must read has a DNS name; internal/metadata
  // endpoints are reached by address. DNS names that resolve to private
  // addresses are caught by assertPublicHost before a server-side fetch.
  const ipLike = /^\d+\.\d+\.\d+\.\d+$/.test(host) || /^\d+$/.test(host) || /^0x[0-9a-f]+$/.test(host)
    || host.split(".").every((part) => /^(0x[0-9a-f]+|\d+)$/.test(part)) && host.includes(".")
    || host.includes(":") || host.startsWith("[");
  if (!/^https?:$/.test(url.protocol) || url.username || url.password || ipLike
    || host === "localhost" || /\.(localhost|local|internal|intranet|home|lan|corp)$/.test(host)
    || !host.includes(".")) throw new Error("Use a public website URL");
  url.hostname = host;
  return url.href;
}

/** True for loopback/private/link-local/reserved addresses (v4 and v6). */
export function isPrivateAddress(address: string): boolean {
  const a = address.toLowerCase().replace(/^\[|\]$/g, "");
  if (a.includes(":")) {
    if (a === "::1" || a === "::") return true;
    if (/^fe[89ab]/.test(a) || /^f[cd]/.test(a)) return true; // link-local + unique-local
    const mapped = a.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    return mapped ? isPrivateAddress(mapped[1]) : false;
  }
  const parts = a.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const [x, y] = parts;
  return x === 0 || x === 10 || x === 127 || (x === 172 && y >= 16 && y <= 31)
    || (x === 192 && y === 168) || (x === 169 && y === 254) || (x === 100 && y >= 64 && y <= 127)
    || x >= 224;
}

/**
 * DNS-rebinding guard for server-side fetches: a public-looking name that
 * resolves to a private address is refused. A lookup error does not block
 * (the fetch itself will fail); a successful private resolution always does.
 * Residual risk: the fetch re-resolves, so a racing TTL flip is not fully
 * excluded — this raises the bar, it is not a pinning proxy.
 */
export async function assertPublicHost(rawUrl: string): Promise<string> {
  const url = publicBrowserUrl(rawUrl);
  const host = new URL(url).hostname;
  try {
    const { lookup } = await import("node:dns/promises");
    const rows = await lookup(host, { all: true });
    if (rows.some((row) => isPrivateAddress(row.address))) throw new Error("Use a public website URL");
  } catch (error) {
    if (error instanceof Error && error.message === "Use a public website URL") throw error;
    // Unresolvable here: let the fetch surface its own error.
  }
  return url;
}

/**
 * fetch() for agent-supplied URLs: validates the first URL and every
 * redirect hop against the SSRF guard (a public URL must not bounce the
 * server into an internal one), caps hops, and drops credential headers
 * when a redirect crosses origins.
 */
/** Whole-chain budget for one agent-supplied fetch (all redirect hops). */
export const FETCH_PUBLIC_TIMEOUT_MS = 30_000;
export async function fetchPublic(rawUrl: string, init: RequestInit = {}, maxRedirects = 5): Promise<Response> {
  let url = await assertPublicHost(rawUrl);
  let method = (init.method || "GET").toUpperCase();
  let body = init.body;
  const headers = new Headers(init.headers);
  if (!headers.has("user-agent")) headers.set("User-Agent", "CeyoAgent/1.0");
  // Never hang on a silent host: callers outside the agent loop (approved
  // http/webhook actions, RSS) pass no signal of their own.
  const timeout = AbortSignal.timeout(FETCH_PUBLIC_TIMEOUT_MS);
  const signal = init.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
  for (let hop = 0; ; hop++) {
    const res = await fetch(url, { ...init, method, body, headers, signal, redirect: "manual" });
    const location = res.headers.get("location");
    if (![301, 302, 303, 307, 308].includes(res.status) || !location) return res;
    if (hop >= maxRedirects) throw new Error("Too many redirects");
    const next = await assertPublicHost(new URL(location, url).href);
    if (new URL(next).origin !== new URL(url).origin) {
      headers.delete("authorization");
      headers.delete("cookie");
      headers.delete("x-api-key");
    }
    if (res.status === 303 || ((res.status === 301 || res.status === 302) && method === "POST")) {
      method = "GET";
      body = undefined;
      headers.delete("content-type");
      headers.delete("content-length");
    }
    url = next;
  }
}
/**
 * Approval gate classification for browser actions. A click/fill/press that
 * sends, buys, pays, deletes or otherwise commits something on the user's
 * account needs the user's approval card first; ordinary navigation and
 * typing do not. The label-based reason below (selector + the model's own
 * question) is only one signal, unioned in domApprovalReason with the real
 * DOM target read from the page — an innocent label must never ungate a
 * consequential element. The typed value is not a signal, except a
 * trailing newline in type_text, which is Enter in message boxes.
 */
const CONSEQUENTIAL = /\b(send|submit|buy|purchase|checkout|pay|payment|delete|remove|place order|confirm order|confirm|book|publish|post|transfer|withdraw|subscribe|sign up|register|create account|save changes|apply|approve|accept|invite|share|upload|download invoice)\b|إرسال|ارسل|أرسل|شراء|اشتري|اشترِ|ادفع|دفع|حذف|احذف|تأكيد|انشر|نشر|حجز|احجز|تحويل|اشترك|تسجيل|موافق|قبول|دعوة|مشاركة|رفع/;
const SUBMIT_CONTROL = /type\s*=\s*["']?submit|button\[type|form[^>]*\b(submit|send|checkout|pay|order)\b|\b(btn|button|cta)[-_ ]?(send|submit|buy|pay|checkout|confirm|delete|order|book|publish|post)\b/i;

export type BrowserActionInput = { action: string; selector?: string; value?: string; question?: string; url?: string };

/** Why this browser action needs approval, or null when it may run directly. */
export function browserApprovalReason(input: BrowserActionInput): string | null {
  const label = `${input.selector ?? ""} ${input.question ?? ""}`.toLowerCase().replace(/[_-]+/g, " ");
  const consequential = CONSEQUENTIAL.test(label) || SUBMIT_CONTROL.test(input.selector ?? "");
  switch (input.action) {
    case "navigate": {
      // A plain GET navigation can still commit (delete/logout/confirm links).
      let path = "";
      try { path = new URL(input.url ?? "").pathname.toLowerCase(); } catch { /* run() validates */ }
      return /\/(delete|remove|logout|signout|unsubscribe|confirm|approve|checkout|pay)(\/|$)/.test(path)
        ? "This link deletes, confirms, pays or signs out on your account."
        : null;
    }
    case "click":
      return consequential ? "This click sends, buys, pays, deletes or confirms something on your account." : null;
    case "click_at":
      // Coordinates carry no label to classify: fail safe and ask. Always
      // allow per site keeps visual browsing on trusted sites smooth.
      return "This visual click could send, buy, pay, delete or confirm something on your account.";
    case "press": {
      const key = (input.value ?? "").toLowerCase();
      if (!/^(enter|return)$/.test(key)) return null;
      // Enter is the actual submit in most forms and message boxes; only a
      // clearly-labelled search box stays ungated.
      return /\b(search|query)\b|بحث/.test(label) && !consequential
        ? null
        : "Pressing Enter here sends or submits something on your account.";
    }
    case "fill":
      // Filling a field commits nothing by itself; only a submit-labelled
      // control does. Secret fields are refused separately, never gated.
      return SUBMIT_CONTROL.test(input.selector ?? "") ? "This submits a form on your account." : null;
    case "type_text":
      // A trailing newline is Enter in chat/message boxes whatever the
      // model called the field: gate it on the value shape alone.
      return /\r?\n\s*$/.test(input.value ?? "")
        ? "This sends or submits something on your account."
        : null;
    default:
      return null;
  }
}

/**
 * Secret fields the model must never type into: passwords, one-time codes
 * and payment-card fields are entered by the user in the live handoff
 * window, so the secret never passes through the model or the chat log.
 */
const SECRET_FIELD = /password|passwd|one[-_ ]?time|otp|verification[-_ ]?code|authenticator|2fa|cvv|cvc|card[-_ ]?(number|num)|cc[-_ ]?number|كلمة المرور|كود التحقق|رقم البطاقة/i;
const SECRET_REFUSAL = "Do not type passwords, one-time codes or card details yourself, and never ask the user to send them in chat. For a password: if a saved vault login exists use browser fill_vault (server-side); else call request_secure_login to open the secure account box in chat. One-time codes/cards: call login/show_user for the live window.";
export function secretFieldRefusal(input: BrowserActionInput): string | null {
  if (!["fill", "type_text"].includes(input.action)) return null;
  const label = `${input.selector ?? ""} ${input.question ?? ""}`;
  if (!SECRET_FIELD.test(label)) return null;
  return SECRET_REFUSAL;
}

/**
 * The actual DOM target of a browser action, read from the page itself
 * (directBrowser inspects before executing). Classification must come from
 * this — the real element's type/text/form — never from the selector or
 * question the model supplied: a neutral selector ("#btn1") plus an
 * innocent question ("open the menu") used to walk a Send/Pay/Delete click
 * straight past the approval gate, and a password field named "#f2" past
 * the secret-field refusal.
 */
export type DomTarget = {
  tag: string;
  type?: string;
  role?: string;
  text?: string;
  ariaLabel?: string;
  name?: string;
  id?: string;
  autocomplete?: string;
  href?: string;
  formAction?: string;
  formMethod?: string;
  inForm?: boolean;
  contentEditable?: boolean;
};

const domLabel = (t: DomTarget) =>
  `${t.text ?? ""} ${t.ariaLabel ?? ""} ${t.name ?? ""} ${t.id ?? ""}`.toLowerCase().replace(/[_-]+/g, " ");

/** Secret field by DOM facts: password type, credential/card autocomplete,
 *  or a secret-looking name/id/label on the real element. */
export function domSecretRefusal(input: BrowserActionInput, target: DomTarget | null): string | null {
  if (!["fill", "type_text"].includes(input.action) || !target) return null;
  const type = (target.type ?? "").toLowerCase();
  const auto = (target.autocomplete ?? "").toLowerCase();
  if (type === "password") return SECRET_REFUSAL;
  if (/^(current-password|new-password|one-time-code|cc-number|cc-csc|cc-exp|cc-exp-month|cc-exp-year)$/.test(auto)) return SECRET_REFUSAL;
  if (SECRET_FIELD.test(domLabel(target))) return SECRET_REFUSAL;
  return null;
}

/**
 * Approval reason from the real DOM target, unioned with the label-based
 * reason (a consequential label still gates; an innocent label can no
 * longer ungate a consequential element). A missing target (selector found
 * nothing, no focused field) fails safe for click/type: the action cannot
 * be classified, so it is gated rather than waved through — execution
 * would fail on a missing control anyway, and approval keeps that honest.
 */
export function domApprovalReason(input: BrowserActionInput, target: DomTarget | null): string | null {
  const type = (target?.type ?? "").toLowerCase();
  const tag = (target?.tag ?? "").toLowerCase();
  const label = target ? domLabel(target) : "";
  const consequential = CONSEQUENTIAL.test(label);
  // Enter in a real search field (DOM type/role) only submits a search:
  // ungated even when the model's label never said "search". A
  // consequential real label (e.g. a pay form's search) still gates.
  if (input.action === "press" && /^(enter|return)$/.test((input.value ?? "").toLowerCase())
    && (type === "search" || (target?.role ?? "").toLowerCase() === "searchbox") && !consequential) return null;
  // click_at is label-gated only because coordinates carry no label; with
  // the real element under the point identified, the DOM decides instead.
  const labelReason = input.action === "click_at" && target ? null : browserApprovalReason(input);
  if (labelReason) return labelReason;
  switch (input.action) {
    case "click":
    case "click_at": {
      if (!target) return "This click could not be identified on the page, so it needs your approval first.";
      if (type === "submit" || type === "image") return "This submits a form on your account.";
      if (consequential) return "This click sends, buys, pays, deletes or confirms something on your account.";
      if (target.href) {
        try {
          const path = new URL(target.href).pathname.toLowerCase();
          if (/\/(delete|remove|logout|signout|unsubscribe|confirm|approve|checkout|pay)(\/|$)/.test(path)) {
            return "This link deletes, confirms, pays or signs out on your account.";
          }
        } catch { /* relative/opaque href: text/type already checked */ }
      }
      // A plain button inside a form defaults to type=submit in HTML.
      if (tag === "button" && target.inForm && !type) return "This submits a form on your account.";
      return null;
    }
    case "fill":
      // Filling commits nothing by itself; a submit control is not a field.
      return type === "submit" ? "This submits a form on your account." : null;
    case "press": {
      const key = (input.value ?? "").toLowerCase();
      if (!/^(enter|return)$/.test(key)) return null;
      // Only a real search field (DOM type/role, not the model's word)
      // stays ungated; Enter anywhere else sends/submits.
      const isSearch = type === "search" || (target?.role ?? "").toLowerCase() === "searchbox";
      return isSearch && !consequential ? null : "Pressing Enter here sends or submits something on your account.";
    }
    case "type_text": {
      if (/\r?\n\s*$/.test(input.value ?? "")) return "This sends or submits something on your account.";
      if (!target) return "This typing could not be identified on the page, so it needs your approval first.";
      return null;
    }
    default:
      return null;
  }
}

/**
 * Parse the DOM-blocked result browser.server returns when directBrowser
 * classified the real element and executed nothing: `secret` = refuse the
 * typing outright, `approval` = gate the exact action on a card for the
 * page's actual host (in `url`), then re-run it approved. Anything else
 * (a normal observation, a widget card, plain text) returns null.
 */
export function browserBlockedResult(result: string): { kind: "approval" | "secret"; reason: string; url: string } | null {
  if (!result.includes("browser_blocked")) return null;
  try {
    const parsed = JSON.parse(result) as { browser_blocked?: { kind?: unknown; reason?: unknown }; url?: unknown };
    const blocked = parsed?.browser_blocked;
    if (!blocked || (blocked.kind !== "approval" && blocked.kind !== "secret")) return null;
    return {
      kind: blocked.kind,
      reason: typeof blocked.reason === "string" && blocked.reason ? blocked.reason : "This browser action needs the user's approval first.",
      url: typeof parsed.url === "string" ? parsed.url : "",
    };
  } catch { return null; }
}

/**
 * Browser-minute metering: conservative monthly caps per plan live in
 * plans.ts (BROWSER_MINUTE_LIMITS, re-exported above) so public pricing
 * copy shows the same numbers. Metering records actual session wall-clock;
 * the cap is checked before a new session opens.
 */
export function browserMinuteLimit(plan: string | null | undefined): number {
  // Normalize every billing spelling (premium/ceyo_plus_monthly/Plus):
  // an exact-match lookup gave subscribers the free 30 minutes.
  return BROWSER_MINUTE_LIMITS[normalizePlanTier(plan)] ?? BROWSER_MINUTE_LIMITS.free;
}
