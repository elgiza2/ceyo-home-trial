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

const webhookUrl = (env: Record<string, string | undefined>) =>
  env.ALERT_WEBHOOK_URL || env.CEYO_SECURITY_WEBHOOK_URL;

export function alertConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(alertTelegramTargets(env) || webhookUrl(env));
}

/** Env first, then the server key pool (Vault): the Telegram bot token and
 *  admin ids live there, not in Vercel env. Names only, values never logged. */
export async function alertEnv(env: Record<string, string | undefined> = process.env) {
  if (env !== process.env || alertConfigured(env)) return env;
  try {
    const { poolSecret } = await import("@/lib/keys/secrets.server");
    const [token, admins, chat] = await Promise.all([
      poolSecret("TELEGRAM_BOT_TOKEN"), poolSecret("TELEGRAM_ADMIN_IDS"), poolSecret("ALERT_TELEGRAM_CHAT_ID"),
    ]);
    return { ...env, TELEGRAM_BOT_TOKEN: token ?? undefined, TELEGRAM_ADMIN_IDS: admins ?? undefined, ALERT_TELEGRAM_CHAT_ID: chat ?? undefined };
  } catch { return env; }
}

/** Email through the existing support@ mailbox: used when no chat or webhook
 *  channel is set. Goes to the owner address, else to the mailbox itself. */
export async function alertMailTarget(env: Record<string, string | undefined> = process.env) {
  try {
    let source = env;
    if (env === process.env) {
      const { poolSecret } = await import("@/lib/keys/secrets.server");
      const [user, pass] = await Promise.all([poolSecret("HOSTINGER_SMTP_USER"), poolSecret("HOSTINGER_SMTP_PASSWORD")]);
      source = { ...env, HOSTINGER_SMTP_USER: user ?? undefined, HOSTINGER_SMTP_PASSWORD: pass ?? undefined };
    }
    const { hostingerConfig } = await import("@/lib/email-templates/hostinger");
    const config = hostingerConfig(source);
    return config ? { config, to: env.CEYO_OWNER_EMAIL || config.user } : null;
  } catch {
    return null;
  }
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
  env = await alertEnv(env);
  const mail = alertConfigured(env) ? null : await alertMailTarget(env);
  if (!alertConfigured(env) && !mail) return { sent: false, reason: "not_configured" };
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
  if (webhookUrl(env)) {
    jobs.push(
      request(webhookUrl(env)!, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, source, at: new Date(now).toISOString() }),
        signal: AbortSignal.timeout(5000),
      }),
    );
  }
  if (mail) {
    jobs.push(
      import("@/lib/email-templates/smtp.server").then(({ sendSmtpEmail }) =>
        sendSmtpEmail(mail.config, { to: mail.to, subject: `Ceyo alert: ${source}`, text, html: `<p>${text.replace(/</g, "&lt;")}</p>` })),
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
