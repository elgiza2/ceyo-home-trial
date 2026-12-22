import { createClient } from "npm:@supabase/supabase-js@2";
import { mfaChallengeRequired } from "../_shared/mfaGate.ts";

/**
 * Server-side TikTok Events API copy of browser pixel events.
 *
 * Authenticated only, fail closed: the caller must present a real
 * signed-in user's Supabase access token. The publishable/anon key
 * alone is NOT accepted (auth.getUser rejects it), so anonymous
 * callers cannot forge CompletePayment events. Identity sent to
 * TikTok (email / phone / external_id) comes from the verified user
 * record, never from the request body. If auth is not configured,
 * the endpoint answers 503 and sends nothing.
 *
 * Note: `value`/`currency` remain client-reported (the browser knows
 * the quote it paid); authentication binds the event to a real
 * account and the caps below bound abuse, but this endpoint does not
 * itself verify a payment settled.
 */
const TIKTOK_PIXEL_ID = "DAKS6DRC77UES9754TBG";
const TIKTOK_ENDPOINT = "https://business-api.tiktok.com/open_api/v1.3/event/track/";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// Only the events the client actually mirrors server-side.
// CompleteRegistration is deliberately absent: the client emits it
// from the browser pixel only (see src/lib/analytics/tiktokPixel.ts).
const ALLOWED_EVENTS = new Set([
  "CompletePayment",
  "ViewContent",
  "InitiateCheckout",
]);

type PurchasePayload = {
  /** Defaults to CompletePayment so existing callers keep working. */
  event?: string;
  eventId: string;
  contentId?: string;
  value?: number;
  currency?: string;
  productName?: string;
  url?: string;
  referrer?: string;
  userAgent?: string;
  ttclid?: string;
  ttp?: string;
  // email / phone / externalId / testEventCode are intentionally not
  // accepted from the body: identity comes from the verified token,
  // and test events are not a client-selectable mode.
};

async function sha256(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value.trim().toLowerCase());
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

/** TikTok wants E.164 digits with no "+" or separators. */
function normalizePhone(raw: string): string {
  const digits = raw.replace(/[^\d]/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) return digits.slice(2);
  // Local Egyptian numbers (01xxxxxxxxx) carry no country code.
  if (digits.startsWith("01") && digits.length === 11) return `2${digits}`;
  return digits;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

const shortString = (v: unknown, max: number): string | undefined =>
  typeof v === "string" && v.length > 0 && v.length <= max ? v : undefined;

/** Only attribute the event to a real Ceyo page; anything else is dropped. */
function ceyoPageUrl(raw: unknown): string | undefined {
  const value = shortString(raw, 2048);
  if (!value) return undefined;
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    const allowed = host === "ceyo.si" || host.endsWith(".ceyo.si") ||
      host === "ceyo.app" || host.endsWith(".ceyo.app");
    return url.protocol === "https:" && allowed ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

type VerifiedUser = { id: string; email?: string | null; phone?: string | null };

/** Resolve the bearer token to a real signed-in user, or null. */
async function requireUser(request: Request): Promise<VerifiedUser | null> {
  const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  if (!token) return null;
  const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user || mfaChallengeRequired(data.user, token)) return null;
  return data.user;
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ ok: false, reason: "method_not_allowed" }, 405);

  // Fail closed when auth cannot be verified at all.
  if (!SUPABASE_URL || !SERVICE_KEY) return json({ ok: false, reason: "auth_not_configured" }, 503);
  const user = await requireUser(request).catch(() => null);
  if (!user) return json({ ok: false, reason: "unauthorized" }, 401);

  const token = Deno.env.get("TIKTOK_EVENTS_ACCESS_TOKEN")?.trim();
  if (!token) return json({ ok: false, reason: "missing_token" }, 503);

  let data: PurchasePayload;
  try {
    data = await request.json();
  } catch {
    return json({ ok: false, reason: "invalid_json" }, 400);
  }
  if (!data || typeof data !== "object") return json({ ok: false, reason: "invalid_json" }, 400);

  if (!data.eventId || typeof data.eventId !== "string" || data.eventId.length > 200) {
    return json({ ok: false, reason: "invalid_event_id" }, 400);
  }
  if (
    data.value !== undefined &&
    (!Number.isFinite(data.value) || data.value < 0 || data.value > 1_000_000)
  ) {
    return json({ ok: false, reason: "invalid_value" }, 400);
  }
  if (data.currency !== undefined && !/^[A-Za-z]{3}$/.test(data.currency)) {
    return json({ ok: false, reason: "invalid_currency" }, 400);
  }
  if (data.event !== undefined && !ALLOWED_EVENTS.has(data.event)) {
    return json({ ok: false, reason: "invalid_event" }, 400);
  }
  const eventName = data.event ?? "CompletePayment";

  // TikTok scores a web event far lower without ip + user_agent, and can drop
  // it entirely, so both are attached from the request itself when possible.
  const forwarded = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim();

  const tiktokUser: Record<string, string> = {};
  const userAgent = shortString(data.userAgent, 512);
  if (userAgent) tiktokUser.user_agent = userAgent;
  if (forwarded) tiktokUser.ip = forwarded;
  const ttclid = shortString(data.ttclid, 512);
  if (ttclid) tiktokUser.ttclid = ttclid;
  const ttp = shortString(data.ttp, 512);
  if (ttp) tiktokUser.ttp = ttp;
  // Identity from the verified account only — body fields are ignored.
  if (user.email) tiktokUser.email = await sha256(user.email);
  const phone = user.phone ? normalizePhone(user.phone) : "";
  if (phone) tiktokUser.phone = await sha256(phone);
  tiktokUser.external_id = await sha256(user.id);

  const contentId = shortString(data.contentId, 200) || data.eventId;
  const productName = shortString(data.productName, 200);
  const properties: Record<string, unknown> = {
    content_type: "product",
    content_id: contentId,
    content_name: productName,
    contents: [
      {
        content_id: contentId,
        content_name: productName,
        quantity: 1,
        price: data.value,
      },
    ],
  };
  if (data.value !== undefined) properties.value = data.value;
  if (data.currency) properties.currency = data.currency.toUpperCase();

  const pageUrl = ceyoPageUrl(data.url);
  const referrer = ceyoPageUrl(data.referrer);

  const response = await fetch(TIKTOK_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Access-Token": token },
    body: JSON.stringify({
      event_source: "web",
      event_source_id: TIKTOK_PIXEL_ID,
      data: [
        {
          event: eventName,
          event_time: Math.floor(Date.now() / 1000),
          event_id: data.eventId,
          user: tiktokUser,
          properties,
          page: pageUrl ? { url: pageUrl, referrer } : undefined,
        },
      ],
    }),
  });

  const text = await response.text();
  if (!response.ok) {
    console.error(`TikTok Events API failed [${response.status}]: ${text}`);
    return json({ ok: false, reason: "tiktok_http_error" }, 502);
  }

  try {
    const result = JSON.parse(text) as {
      code?: number;
      message?: string;
      request_id?: string;
      data?: { request_id?: string };
    };
    if (result.code && result.code !== 0) {
      console.error(`TikTok Events API rejected event: ${text}`);
      return json({
        ok: false,
        reason: "tiktok_rejected",
        code: result.code,
        message: result.message,
        requestId: result.request_id ?? result.data?.request_id,
      }, 502);
    }

    const requestId = result.request_id ?? result.data?.request_id;
    console.log(`TikTok accepted ${data.eventId}; request_id=${requestId ?? "not_returned"}`);
    return json({
      ok: true,
      eventId: data.eventId,
      requestId,
      message: result.message ?? "OK",
    });
  } catch {
    return json({ ok: false, reason: "invalid_tiktok_response" }, 502);
  }
});
