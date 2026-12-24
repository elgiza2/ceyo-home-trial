/**
 * Instant ops alerting (audit 6/8, Dec 24 2026).
 *
 * Before this module there was NO sub-minute alert path: Sentry code exists
 * but its DSN is unverified, and payment/OTP/API failures only reached
 * console logs. During a paid campaign that burns budget silently.
 *
 * Channels (either or both, all optional, fail-soft, never throws):
 *  - Telegram: ALERT_TELEGRAM_BOT_TOKEN + ALERT_TELEGRAM_CHAT_ID
 *  - Generic webhook: ALERT_WEBHOOK_URL (POST JSON {text, source, at})
 *
 * Same-source alerts are throttled to one per 5 minutes per instance so an
 * outage under ad traffic cannot flood the channel. Metadata only: callers
 * must never pass user content, emails, tokens or payment payloads.
 */
const THROTTLE_MS = 5 * 60 * 1000;
const lastSent = new Map<string, number>();

export function alertConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(
    (env.ALERT_TELEGRAM_BOT_TOKEN && env.ALERT_TELEGRAM_CHAT_ID) || env.ALERT_WEBHOOK_URL,
  );
}

export async function sendOpsAlert(
  source: string,
  message: string,
  env: Record<string, string | undefined> = process.env,
  request: typeof fetch = fetch,
  now: number = Date.now(),
): Promise<{ sent: boolean; reason?: string }> {
  const last = lastSent.get(source) ?? 0;
  if (now - last < THROTTLE_MS) return { sent: false, reason: "throttled" };
  if (!alertConfigured(env)) return { sent: false, reason: "not_configured" };
  lastSent.set(source, now);
  const text = `[Ceyo alert] ${source}: ${message}`.slice(0, 1000);
  const jobs: Promise<unknown>[] = [];
  if (env.ALERT_TELEGRAM_BOT_TOKEN && env.ALERT_TELEGRAM_CHAT_ID) {
    jobs.push(
      request(`https://api.telegram.org/bot${env.ALERT_TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: env.ALERT_TELEGRAM_CHAT_ID, text }),
        signal: AbortSignal.timeout(5000),
      }),
    );
  }
  if (env.ALERT_WEBHOOK_URL) {
    jobs.push(
      request(env.ALERT_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, source, at: new Date(now).toISOString() }),
        signal: AbortSignal.timeout(5000),
      }),
    );
  }
  const results = await Promise.allSettled(jobs);
  const sent = results.some((r) => r.status === "fulfilled" && (r.value as Response).ok !== false);
  return { sent, reason: sent ? undefined : "delivery_failed" };
}

/** Fire-and-forget wrapper for request handlers; never blocks the response. */
export function opsAlert(source: string, message: string): void {
  void sendOpsAlert(source, message).catch(() => undefined);
}
