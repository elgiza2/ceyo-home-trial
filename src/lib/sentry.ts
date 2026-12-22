/** @doc Optional Sentry error monitoring. No-op when VITE_SENTRY_DSN is not set. */
import { COOKIES_ACCEPTED_EVENT, hasTrackingConsent } from "@/lib/analytics/consent";

type SentryModule = typeof import("@sentry/react");

let initialized = false;
let sentry: SentryModule | null = null;

/**
 * Sentry is loaded lazily: the SDK is ~1MB and must never sit in the initial
 * bundle. When no DSN is configured the chunk is never fetched at all.
 */
export async function initSentry() {
  if (initialized) return;
  const dsn = import.meta.env.VITE_SENTRY_DSN as string | undefined;
  if (!dsn) return; // silently disabled — Sentry is optional
  // Opt-in only, same gate as every optional tracker: no choice yet means
  // no Sentry. If the visitor accepts later, boot then.
  if (!hasTrackingConsent()) {
    try {
      window.addEventListener(COOKIES_ACCEPTED_EVENT, () => void initSentry(), { once: true });
    } catch { /* ignore */ }
    return;
  }
  try {
    const Sentry = await import("@sentry/react");
    sentry = Sentry;
    Sentry.init({
      dsn,
      environment: import.meta.env.MODE,
      integrations: [
        Sentry.browserTracingIntegration(),
        Sentry.replayIntegration({
          // Session Replay records the DOM: chat text (including anything a
          // user pastes) must never be captured unmasked. Mask all text and
          // block all media; replays are only a debugging aid.
          maskAllText: true,
          blockAllMedia: true,
        }),
      ],
      tracesSampleRate: 0.1,
      replaysSessionSampleRate: 0,
      replaysOnErrorSampleRate: 1.0,
      // Never send known noise
      ignoreErrors: [
        "ResizeObserver loop completed with undelivered notifications",
        "ResizeObserver loop limit exceeded",
        "Non-Error promise rejection captured",
        /Loading chunk \d+ failed/i,
        /Failed to fetch dynamically imported module/i,
      ],
      beforeSend(event) {
        // Metadata only: drop user identity, breadcrumbs (they carry URLs,
        // clicks and console text), extra/contexts payloads and query strings.
        delete event.user;
        delete event.breadcrumbs;
        delete event.extra;
        delete event.contexts;
        if (event.transaction) {
          event.transaction = event.transaction
            .replace(/\/(invite|g|u|profile|document|preview)\/[^/]+/gi, "/$1/:id")
            .replace(/[0-9a-f]{8}-[0-9a-f-]{27,}/gi, ":id");
        }
        if (event.request?.url) {
          try {
            const url = new URL(event.request.url);
            url.search = "";
            url.pathname = url.pathname
              .replace(/\/(invite|g|u|profile|document|preview)\/[^/]+/gi, "/$1/:id")
              .replace(/[0-9a-f]{8}-[0-9a-f-]{27,}/gi, ":id");
            event.request.url = url.toString();
            delete event.request.headers;
            delete event.request.cookies;
            delete event.request.data;
          } catch {
            delete event.request;
          }
        }
        return event;
      },
    });
    initialized = true;
  } catch {
    /* ignore — never let Sentry break the app */
  }
}

export function captureAppError(err: unknown, context?: Record<string, unknown>) {
  if (!initialized || !sentry) return;
  try {
    // Only slug-like context values leave the browser.
    const safe = context
      ? Object.fromEntries(Object.entries(context).filter(([, v]) =>
          typeof v === "number" || typeof v === "boolean"
          || (typeof v === "string" && /^[a-z0-9][a-z0-9_.:-]{0,79}$/i.test(v))))
      : undefined;
    sentry.captureException(err, safe && Object.keys(safe).length ? { extra: safe } : undefined);
  } catch {
    /* ignore */
  }
}
