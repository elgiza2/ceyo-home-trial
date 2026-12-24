/**
 * Meta Conversions API (server-side) — audit 5/8, Dec 24 2026.
 *
 * Browser Pixel alone loses conversions to Safari ITP / ad blockers, so
 * Purchase (and CompleteRegistration) also fire from the server with the
 * SAME event_id the browser used; Meta deduplicates on (event_name,
 * event_id). Purchase fires only from the verified settle transition
 * (webhook/reconcile), never from a success redirect, with the order's
 * real amount/currency — refresh/replay cannot duplicate or inflate it.
 *
 * Config (server env only, never VITE_):
 *   META_CAPI_ACCESS_TOKEN  — Events Manager system-user token. Without
 *                             it this module is a silent no-op.
 *   META_CAPI_DATASET_ID    — defaults to the documented Ceyo dataset
 *                             1474535754148962 (same id as the browser
 *                             pixel in src/routes/__root.tsx).
 *   META_CAPI_TEST_EVENT_CODE — optional, Events Manager test tab only.
 *
 * Privacy: consent-gated by the caller (attribution record exists only
 * after consent). Email is sent SHA-256 hashed; fbp/fbc come from the
 * stored attribution click id when available. No raw PII in logs.
 */
import { createHash } from "node:crypto";

const DEFAULT_DATASET_ID = "1474535754148962";

export interface MetaCapiEvent {
  eventName: "Purchase" | "CompleteRegistration" | "InitiateCheckout";
  /** Same id the browser pixel sent as eventID (order id for Purchase). */
  eventId: string;
  value?: number;
  currency?: string;
  contentName?: string;
  email?: string | null;
  /** fbclid from stored attribution; becomes fbc = fb.1.<ts>.<fbclid>. */
  fbclid?: string | null;
  fbp?: string | null;
  eventSourceUrl?: string;
  /** Unix seconds; defaults to now. Meta accepts up to 7 days old. */
  eventTime?: number;
}

function sha256(value: string): string {
  return createHash("sha256").update(value.trim().toLowerCase()).digest("hex");
}

export function buildCapiPayload(event: MetaCapiEvent, testEventCode?: string) {
  const userData: Record<string, unknown> = {};
  if (event.email) userData.em = [sha256(event.email)];
  if (event.fbp) userData.fbp = event.fbp;
  if (event.fbclid) {
    userData.fbc = `fb.1.${(event.eventTime ?? Math.floor(Date.now() / 1000)) * 1000}.${event.fbclid}`;
  }
  const customData: Record<string, unknown> = {};
  if (typeof event.value === "number" && Number.isFinite(event.value)) customData.value = event.value;
  if (event.currency) customData.currency = event.currency.toUpperCase();
  if (event.contentName) customData.content_name = event.contentName;
  const payload: Record<string, unknown> = {
    data: [
      {
        event_name: event.eventName,
        event_time: event.eventTime ?? Math.floor(Date.now() / 1000),
        event_id: event.eventId,
        action_source: "website",
        ...(event.eventSourceUrl ? { event_source_url: event.eventSourceUrl } : {}),
        user_data: userData,
        custom_data: customData,
      },
    ],
  };
  if (testEventCode) payload.test_event_code = testEventCode;
  return payload;
}

/** Fire-and-forget; never throws, never blocks payment settlement. */
export async function sendMetaCapiEvent(
  event: MetaCapiEvent,
  fetchImpl: typeof fetch = fetch,
): Promise<{ sent: boolean; reason?: string }> {
  const token = process.env.META_CAPI_ACCESS_TOKEN;
  if (!token) return { sent: false, reason: "META_CAPI_ACCESS_TOKEN not set" };
  const datasetId = process.env.META_CAPI_DATASET_ID || DEFAULT_DATASET_ID;
  try {
    const res = await fetchImpl(
      `https://graph.facebook.com/v21.0/${datasetId}/events?access_token=${encodeURIComponent(token)}`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(buildCapiPayload(event, process.env.META_CAPI_TEST_EVENT_CODE)),
      },
    );
    return res.ok ? { sent: true } : { sent: false, reason: `HTTP ${res.status}` };
  } catch {
    return { sent: false, reason: "network error" };
  }
}
