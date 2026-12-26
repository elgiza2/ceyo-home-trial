// Operator-only module. Never import this into the browser or a public endpoint.
import { pathToFileURL } from "node:url";
export const projectRef = "kcrssdgsefhpzoidlhhm";

export function buildHostingerAuthConfig(env) {
  const required = [
    "HOSTINGER_SMTP_HOST", "HOSTINGER_SMTP_PORT", "HOSTINGER_SMTP_USER",
    "HOSTINGER_SMTP_PASSWORD", "HOSTINGER_SMTP_FROM", "HOSTINGER_SMTP_SENDER_NAME",
  ];
  if (required.some((name) => !env[name])) {
    throw new Error("Required Hostinger configuration is not set.");
  }
  if (env.HOSTINGER_SMTP_HOST !== "smtp.hostinger.com" || env.HOSTINGER_SMTP_PORT !== "465") {
    throw new Error("Hostinger requires the configured TLS SMTP endpoint.");
  }
  if (env.HOSTINGER_SMTP_USER !== "support@ceyo.si" || env.HOSTINGER_SMTP_FROM !== "support@ceyo.si") {
    throw new Error("The configured sender must be the authorized Ceyo mailbox.");
  }
  return {
    smtp_host: env.HOSTINGER_SMTP_HOST,
    smtp_port: env.HOSTINGER_SMTP_PORT,
    smtp_user: env.HOSTINGER_SMTP_USER,
    smtp_pass: env.HOSTINGER_SMTP_PASSWORD,
    smtp_admin_email: env.HOSTINGER_SMTP_FROM,
    smtp_sender_name: env.HOSTINGER_SMTP_SENDER_NAME,
    // Management-API SMTP does NOT raise the built-in 2 emails/hour cap
    // (dashboard does, to 30). Without this, OTPs stop arriving after
    // two sends project-wide. 100/hr stays inside mailbox quota.
    rate_limit_email_sent: 100,
    external_email_enabled: true,
    // One sender only: an enabled Send-Email hook makes Auth ignore SMTP.
    hook_send_email_enabled: false,
    // UI asks for a 6-digit code; default templates are link-only.
    mailer_templates_magic_link_content: "<p>Your Ceyo code is <b>{{ .Token }}</b></p><p>Or sign in with this link: <a href=\"{{ .ConfirmationURL }}\">Sign in to Ceyo</a></p>",
    mailer_templates_confirmation_content: "<p>Your Ceyo code is <b>{{ .Token }}</b></p><p>Or confirm with this link: <a href=\"{{ .ConfirmationURL }}\">Confirm your Ceyo account</a></p>",
    mailer_subjects_magic_link: "Your Ceyo sign-in code",
    mailer_subjects_confirmation: "Your Ceyo confirmation code",
  };
}

export async function configureHostingerAuth(env, request = fetch) {
  if (!env.CEYO_SUPABASE_MANAGEMENT_TOKEN) {
    throw new Error("Supabase management authorization is required before activating email.");
  }
  const config = buildHostingerAuthConfig(env);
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
  const matches = current.smtp_host === config.smtp_host && String(current.smtp_port) === String(config.smtp_port)
    && current.smtp_user === config.smtp_user && current.smtp_admin_email === config.smtp_admin_email
    && current.smtp_sender_name === config.smtp_sender_name
    && Number(current.rate_limit_email_sent) >= 30
    && current.external_email_enabled === true
    && current.hook_send_email_enabled !== true
    && String(current.mailer_templates_magic_link_content || "").includes("{{ .Token }}")
    && String(current.mailer_templates_confirmation_content || "").includes("{{ .Token }}");
  if (!matches) throw new Error("Email configuration read-back did not match; activation is unverified.");
  return { configured: true };
}
// CLI entrypoint (operator only): `node scripts/hostinger-auth-config.mjs`
// reads the HOSTINGER_SMTP_* + CEYO_SUPABASE_MANAGEMENT_TOKEN env vars,
// applies SMTP config via the Management API and read-back verifies it.
// Prints only a plain status line — never credentials or response bodies.
// Importing this module (tests) runs nothing.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  configureHostingerAuth(process.env)
    .then(() => { console.log("Hostinger SMTP configured and read-back verified. Inbox delivery still needs a real sign-in email test."); })
    .catch((e) => { console.error(`Hostinger SMTP not configured: ${e.message}`); process.exitCode = 1; });
}
