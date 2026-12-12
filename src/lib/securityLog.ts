/**
 * Security event logging + optional alerting hook.
 * Events are structured single-line JSON on stderr (host log drain picks them
 * up). If CEYO_SECURITY_WEBHOOK_URL is set, events are also POSTed there
 * (fire-and-forget) so the owner can alert on failed logins / authz errors.
 * Never pass secret values, tokens or passwords in `detail`.
 */
export type SecurityEvent =
  | "auth_failed"
  | "authz_denied"
  | "rate_limited"
  | "webhook_signature_failed"
  | "admin_auth_failed";

export function logSecurityEvent(
  event: SecurityEvent,
  detail: Record<string, string | number | boolean | undefined> = {},
): void {
  const entry = { ts: new Date().toISOString(), security: event, ...detail };
  console.error(JSON.stringify(entry));
  const url = process.env.CEYO_SECURITY_WEBHOOK_URL;
  if (url) {
    void fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(entry),
    }).catch(() => {});
  }
}

/** Constant-time string compare for shared secrets (length-independent). */
export function safeSecretEqual(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0 && a.length > 0;
}
