/**
 * Meta Pixel funnel events (dataset 1474535754148962, Ceyo business
 * portfolio). The base pixel script lives in src/routes/__root.tsx and
 * fires PageView on every page; this helper fires the conversion events
 * the ad campaigns optimise on. Browser-only and fail-soft: if fbq is
 * blocked or absent, nothing happens and nothing throws. The base pixel
 * only loads after cookie consent, and this helper checks consent before
 * consuming its once-per-browser guard, so an event is not lost forever
 * if the visitor accepts later in the same session.
 *
 * Guard-before-delivery fix (Dec 24, 2026 audit): the once-guard is only
 * consumed when fbq actually exists and the event is handed to it. If the
 * pixel has not loaded yet (consent just granted, script still in flight,
 * caller already consumed its own ref — e.g. CheckoutSheet paidTracked),
 * the event is queued here and retried until fbq appears, instead of
 * being silently dropped with the guard already burned.
 */
import { COOKIES_ACCEPTED_EVENT, hasTrackingConsent } from "./consent";

// No "StartTrial": the free Plus trial was removed (owner, Dec 23 2026);
// pricing is now month 1 $1, month 2 $2, month 3 $6, then regular price.
export type MetaFunnelEvent = "CompleteRegistration" | "Subscribe" | "Purchase" | "InitiateCheckout";

type Fbq = (
  command: string,
  event: string,
  params?: Record<string, unknown>,
  options?: { eventID: string },
) => void;

type MetaOpts = {
  /** Stable id used for the once-per-browser guard (e.g. the user id). */
  dedupeKey?: string;
  value?: number;
  currency?: string;
  contentName?: string;
  /** Fire at most once per browser for this dedupeKey (registration). */
  once?: boolean;
  /** Stable idempotency id (order/checkout id), sent as Meta's eventID so
   * a future Conversions API copy of the same event deduplicates. */
  eventId?: string;
};

const firedEvents = new Set<string>();
/** Events waiting for fbq to exist, keyed by guard key (dedupe). */
const pending = new Map<string, { event: MetaFunnelEvent; opts: MetaOpts }>();
let retryTimer: ReturnType<typeof setInterval> | null = null;
let retryDeadline = 0;

function fbqFn(): Fbq | null {
  const fbq = (window as unknown as { fbq?: unknown }).fbq;
  return typeof fbq === "function" ? (fbq as Fbq) : null;
}

function guardKeyFor(event: MetaFunnelEvent, opts: MetaOpts): string {
  return `megsy_fbq_${event}:${opts.eventId || opts.dedupeKey || "session"}`;
}

/** Hand the event to fbq and consume the guard. Returns false (guard NOT
 * consumed) when fbq is absent or consent was withdrawn, so the queue
 * can retry later. */
function deliver(event: MetaFunnelEvent, opts: MetaOpts): boolean {
  if (!hasTrackingConsent()) return false;
  const guardKey = guardKeyFor(event, opts);
  if (firedEvents.has(guardKey)) return true; // already delivered: done
  const fbq = fbqFn();
  if (!fbq) return false;
  try {
    const store = opts.once ? window.localStorage : window.sessionStorage;
    if (store.getItem(guardKey) === "1") {
      firedEvents.add(guardKey);
      return true;
    }
    store.setItem(guardKey, "1");
  } catch {}
  firedEvents.add(guardKey);

  const params: Record<string, unknown> = {};
  if (typeof opts.value === "number" && Number.isFinite(opts.value)) params.value = opts.value;
  if (opts.currency) params.currency = opts.currency.toUpperCase();
  if (opts.contentName) params.content_name = opts.contentName;

  try {
    if (opts.eventId) fbq("track", event, params, { eventID: opts.eventId });
    else fbq("track", event, params);
  } catch {}
  return true;
}

function flushPending() {
  for (const [key, item] of [...pending]) {
    // Consent withdrawn while queued: drop, never send.
    if (!hasTrackingConsent()) {
      pending.delete(key);
      continue;
    }
    if (deliver(item.event, item.opts)) pending.delete(key);
  }
  if (!pending.size && retryTimer) {
    clearInterval(retryTimer);
    retryTimer = null;
  }
}

function queuePending(event: MetaFunnelEvent, opts: MetaOpts) {
  pending.set(guardKeyFor(event, opts), { event, opts });
  // Retry for up to 60s (pixel script load after consent) and on the
  // consent-accepted event; after that the guard stays unconsumed, so a
  // later call for the same event can still deliver it.
  retryDeadline = Date.now() + 60_000;
  if (!retryTimer) {
    retryTimer = setInterval(() => {
      flushPending();
      if (Date.now() > retryDeadline && retryTimer) {
        clearInterval(retryTimer);
        retryTimer = null;
        pending.clear();
      }
    }, 500);
    try {
      window.addEventListener(COOKIES_ACCEPTED_EVENT, flushPending);
    } catch {}
  }
}

export function trackMetaEvent(event: MetaFunnelEvent, opts: MetaOpts = {}) {
  if (typeof window === "undefined" || !hasTrackingConsent()) return;
  if (deliver(event, opts)) return;
  queuePending(event, opts);
}
