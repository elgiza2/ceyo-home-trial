/**
 * Instant ops alerting (audit 6/8, Dec 24 2026).
 *
 * Before this module there was NO sub-minute alert path: Sentry code exists
 * but its DSN is unverified, and payment/OTP/API failures only reached
 * console logs. During a paid campaign that burns budget silently.
 *
 * Channels (either or both, all optional, fail-soft, never throws):
 *  - Telegram: ALERT_TELEGRAM_BOT_TOKEN + ALERT_TELEGRAM_CHAT_ID
 *    (comma-separated ids allowed; TELEGRAM_ADMIN_IDS is accepted as an
 *    alias for the chat ids, with TELEGRAM_BOT_TOKEN as token fallback
 *    only when TELEGRAM_ADMIN_IDS is set)
 *  - Generic webhook: ALERT_WEBHOOK_URL (POST JSON {text, source, at})
 *
 * Same-source alerts are throttled to one per 5 minutes per instance so an
 * outage under ad traffic cannot flood the channel. Metadata only: callers
 * must never pass user content, emails, tokens or payment payloads.
 */
const THROTTLE_MS = 5 * 60 * 1000;
// A FAILED delivery only throttles for 60s: the old code stamped the
// 5-minute throttle before sending, so one network blip silenced the
// alert channel for the whole outage window that mattered.
const FAILURE_THROTTLE_MS = 60 * 1000;
const lastSent = new Map<string, number>();

export function alertTelegramTargets(
  env: Record<string, string | undefined> = process.env,
): { token: string; chatIds: string[] } | null {
  const chatIds = [
    ...new Set(
      `${env.ALERT_TELEGRAM_CHAT_ID ?? ""},${env.TELEGRAM_ADMIN_IDS ?? ""}`
        .split(",").map((s) => s.trim()).filter(Boolean),
    ),
  ];
  const token =
    env.ALERT_TELEGRAM_BOT_TOKEN ||
    (env.TELEGRAM_ADMIN_IDS ? env.TELEGRAM_BOT_TOKEN : undefined);
  return token && chatIds.length > 0 ? { token, chatIds } : null;
}

export function alertConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(alertTelegramTargets(env) || env.ALERT_WEBHOOK_URL);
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
  const text = `[Ceyo alert] ${source}: ${message}`.slice(0, 1000);
  const jobs: Promise<unknown>[] = [];
  const telegram = alertTelegramTargets(env);
  if (telegram) {
    for (const chatId of telegram.chatIds) {
      jobs.push(
        request(`https://api.telegram.org/bot${telegram.token}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chat_id: chatId, text }),
          signal: AbortSignal.timeout(5000),
        }),
      );
    }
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
  // Stamp the throttle only now: full 5 minutes on success, 60s on
  // failure so the next failure event retries delivery soon.
  lastSent.set(source, sent ? now : now - THROTTLE_MS + FAILURE_THROTTLE_MS);
  return { sent, reason: sent ? undefined : "delivery_failed" };
}

/** Fire-and-forget wrapper for request handlers; never blocks the response. */
export function opsAlert(source: string, message: string): void {
  void sendOpsAlert(source, message).catch(() => undefined);
}
