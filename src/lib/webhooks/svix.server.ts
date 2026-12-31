/** Server-only Svix outgoing webhooks (startup program, Dec 31 2026:
 * $1,000/mo credits for 12 months, Free plan capped at 50,000
 * messages/mo). Fail-soft: with no key configured every send is a
 * no-op, so production never depends on Svix being set up. The key
 * lives in Supabase provider_api_keys (provider "svix") / SVIX_API_KEY
 * env fallback, never in the repo. No card is ever added by code and
 * sends stop at the free cap instead of billing. */
import { getProviderKey } from "@/lib/keys/providerKey.server";

export const SVIX_FREE_MONTHLY_CAP = 50_000;
const BASE = "https://api.svix.com/api/v1";

export type CeyoWebhookEvent =
  | "subscription.activated"
  | "subscription.renewed"
  | "subscription.cancelled"
  | "payment.failed";

let monthKey = "";
let sentThisMonth = 0;

export function svixCapReached(now = new Date()): boolean {
  const key = `${now.getUTCFullYear()}-${now.getUTCMonth()}`;
  if (key !== monthKey) { monthKey = key; sentThisMonth = 0; }
  return sentThisMonth >= SVIX_FREE_MONTHLY_CAP;
}

async function svix(path: string, token: string, body: unknown): Promise<Response> {
  return fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

/** One Svix application per Ceyo user (uid = user id, idempotent create). */
export async function ensureSvixApp(userId: string, token: string): Promise<string | null> {
  const res = await svix("/app/", token, { name: `ceyo-${userId}`, uid: userId }).catch(() => null);
  if (!res) return null;
  if (res.ok) {
    const j = (await res.json().catch(() => ({}))) as { id?: string };
    return j.id ?? userId;
  }
  // 409 = app with this uid already exists; the uid itself addresses it.
  return res.status === 409 ? userId : null;
}

export async function sendCeyoWebhook(
  userId: string,
  eventType: CeyoWebhookEvent,
  payload: Record<string, unknown>,
  eventId?: string,
): Promise<{ sent: boolean; reason?: string }> {
  try {
    if (svixCapReached()) return { sent: false, reason: "free_cap" };
    const token = await getProviderKey("svix").catch(() => null);
    if (!token) return { sent: false, reason: "not_configured" };
    const appId = await ensureSvixApp(userId, token);
    if (!appId) return { sent: false, reason: "app_failed" };
    const res = await svix(`/app/${encodeURIComponent(appId)}/msg/`, token, {
      eventType,
      payload: { user_id: userId, ...payload },
      ...(eventId ? { eventId } : {}),
    }).catch(() => null);
    if (!res?.ok) return { sent: false, reason: `svix_${res?.status ?? "network"}` };
    sentThisMonth += 1;
    return { sent: true };
  } catch {
    return { sent: false, reason: "error" };
  }
}

/** Fire-and-forget wrapper for payment paths: never blocks settlement. */
export function notifyCeyoWebhook(
  userId: string,
  eventType: CeyoWebhookEvent,
  payload: Record<string, unknown>,
  eventId?: string,
): void {
  void sendCeyoWebhook(userId, eventType, payload, eventId).catch(() => undefined);
}
