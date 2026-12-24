/**
 * @doc Unified observability taxonomy for Ceyo (startup-program tools).
 *
 * One event vocabulary feeds every sink we actually hold credits for:
 *  - Mixpanel (accepted Dec 1, 2026 — first year free, must send data
 *    within 90 days): product/site/click/funnel events.
 *  - Sentry ($5k startup credit, card-gated activation): errors + replay.
 *  - Langfuse ($2k startup credit): model/agent traces (server side).
 *  - Future AGI ($6k, card-gated): sampled quality evals (server side).
 *  - GTM / Meta Pixel / Microsoft Clarity: already loaded in __root.tsx;
 *    this layer mirrors key events into dataLayer + Clarity tags.
 *
 * Privacy contract (non-negotiable): events carry metadata only — never
 * chat text, prompts, emails, names, tokens or file contents. sanitizeProps
 * enforces it at the boundary so a careless call site cannot leak PII into
 * a third-party analytics tool. We never claim we share user data; this is
 * first-party product telemetry with content stripped.
 */

export const OBS_EVENTS = {
  pageView: "page_view",
  click: "click",
  rageClick: "rage_click",
  deadClick: "dead_click",
  signupStarted: "signup_started",
  signupCompleted: "signup_completed",
  firstTask: "first_task",
  taskCompleted: "task_completed",
  checkoutStarted: "checkout_started",
  checkoutOrderCreated: "checkout_order_created",
  paymentCompleted: "payment_completed",
  appsumoRedeem: "appsumo_redeem",
  planViewed: "plan_viewed",
  downloadClicked: "download_clicked",
  botCreated: "bot_created",
  integrationConnected: "integration_connected",
  clientError: "client_error",
  webVital: "web_vital",
  agentStep: "agent_step",
  agentError: "agent_error",
  providersDown: "providers_down",
} as const;

export type ObsEvent = (typeof OBS_EVENTS)[keyof typeof OBS_EVENTS];

const BLOCKED_KEY =
  /(email|phone|password|token|secret|api[_-]?key|authorization|prompt|message|content|text|name|address|card|iban|otp|query|title|code$)/i;
const SAFE_LABEL = /^[a-z0-9][a-z0-9_.:-]{0,79}$/i;
const MAX_STRING = 160;
const MAX_KEYS = 24;

/** Strip anything that could carry user content or secrets. Pure + tested. */
export function sanitizeProps(
  props?: Record<string, unknown> | null,
): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  if (!props) return out;
  for (const [key, value] of Object.entries(props).slice(0, MAX_KEYS)) {
    if (BLOCKED_KEY.test(key)) continue;
    if (typeof value === "number" && Number.isFinite(value)) out[key] = value;
    else if (typeof value === "boolean") out[key] = value;
    else if (typeof value === "string") {
      // Labels are tracking ids only. Aria labels can contain bot/chat/person
      // names, so free-form label text never leaves the browser/server.
      if (key === "label" && !SAFE_LABEL.test(value)) continue;
      // Paths/hrefs are route templates only; error strings are codes only.
      if (key === "path" || key === "href") {
        let v = value;
        try { v = new URL(value).pathname; } catch { /* already a path */ }
        out[key] = normalizePath(v); continue;
      }
      if (key === "error" && !SAFE_LABEL.test(value)) continue;
      // Drop values that look like emails / long free text outright.
      if (/@/.test(value) || value.length > MAX_STRING) continue;
      out[key] = value.replace(/https?:\/\/\S+/g, "[url]").slice(0, MAX_STRING);
    }
  }
  return out;
}

/** Path without ids/query so funnels group instead of exploding. */
export function normalizePath(path: string): string {
  const clean = (path || "/").split(/[?#]/)[0] || "/";
  return clean
    // Sensitive dynamic segments (invite tokens, usernames, document ids)
    // never reach analytics, whatever their shape.
    .replace(/\/(invite|g|u|profile|library\/preview|document|preview|slides\/preview|slides\/file-preview|research\/preview)\/[^/]+/gi, "/$1/:id")
    .replace(/[0-9a-f]{8}-[0-9a-f-]{27,}/gi, ":id")
    .replace(/\/\d+(?=\/|$)/g, "/:id")
    .replace(/\/[A-Za-z0-9_-]{24,}(?=\/|$)/g, "/:id")
    .slice(0, 120);
}

/** Deterministic sample gate (0..1) so evals/traces stay inside free quotas. */
export function sampled(rate: number, seed: string): boolean {
  if (rate >= 1) return true;
  if (rate <= 0) return false;
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295 < rate;
}
