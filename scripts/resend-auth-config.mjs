// Operator-only module. Never import into the browser or a public endpoint.
// Audit 6/8: Supabase Auth OTP must NOT run on the default mailer (a few
// emails/hour, then signup dies under ad traffic). ceyo.si is already
// verified in Resend with DKIM published (resend._domainkey), so Resend
// SMTP is the fastest safe path: smtp.resend.com:465, user "resend",
// password = Resend API key. Also raises the Auth email rate limit so a
// 5,000-visitor hour is not throttled by Supabase defaults.
import { pathToFileURL } from "node:url";
export const projectRef = "kcrssdgsefhpzoidlhhm";

export function buildResendAuthConfig(env) {
  if (!env.RESEND_API_KEY) throw new Error("RESEND_API_KEY is not set.");
  const from = env.CEYO_AUTH_FROM || "hello@ceyo.si";
  if (!from.endsWith("@ceyo.si")) throw new Error("Sender must be on the verified ceyo.si domain.");
  return {
    smtp_host: "smtp.resend.com",
    smtp_port: "465",
    smtp_user: "resend",
    smtp_pass: env.RESEND_API_KEY,
    smtp_admin_email: from,
    smtp_sender_name: env.CEYO_AUTH_SENDER_NAME || "Ceyo",
    // Auth emails/hour ceiling (OTP + confirm + recovery). Default custom-
    // SMTP value is far below ad-traffic needs; Resend quota is the real cap.
    rate_limit_email_sent: Number(env.CEYO_AUTH_EMAILS_PER_HOUR || 2000),
  };
}

export async function configureResendAuth(env, request = fetch) {
  if (!env.CEYO_SUPABASE_MANAGEMENT_TOKEN) {
    throw new Error("Supabase management authorization is required before activating email.");
  }
  const config = buildResendAuthConfig(env);
  const url = `https://api.supabase.com/v1/projects/${projectRef}/config/auth`;
  const headers = {
    Authorization: `Bearer ${env.CEYO_SUPABASE_MANAGEMENT_TOKEN}`,
    "Content-Type": "application/json",
  };
  const response = await request(url, {
    method: "PATCH", headers, body: JSON.stringify(config), signal: AbortSignal.timeout(30_000),
  });
  // Never print response bodies: management APIs can return SMTP credentials.
  if (!response.ok) throw new Error(`Email configuration was not applied (HTTP ${response.status}).`);
  const verification = await request(url, { headers, signal: AbortSignal.timeout(30_000) });
  if (!verification.ok) throw new Error("Email configuration read-back failed; activation is unverified.");
  const current = await verification.json();
  const matches = current.smtp_host === config.smtp_host
    && String(current.smtp_port) === String(config.smtp_port)
    && current.smtp_user === config.smtp_user
    && current.smtp_admin_email === config.smtp_admin_email;
  if (!matches) throw new Error("Email configuration read-back did not match; activation is unverified.");
  return { configured: true, rateLimitEmailSent: current.rate_limit_email_sent ?? null };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  configureResendAuth(process.env)
    .then((r) => { console.log(`Resend SMTP configured and read-back verified (emails/hour limit: ${r.rateLimitEmailSent}). Inbox delivery still needs a real OTP test.`); })
    .catch((e) => { console.error(e.message); process.exit(1); });
}
