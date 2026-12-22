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
  paymentCompleted: "payment_completed",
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
  /(email|phone|password|token|secret|api[_-]?key|authorization|prompt|message|content|text|name|address|card|iban|otp|code$)/i;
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
    .replace(/[0-9a-f]{8}-[0-9a-f-]{27,}/gi, ":id")
    .replace(/\/\d+(?=\/|$)/g, "/:id")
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
