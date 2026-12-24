// Operator-only module. Never import into the browser or a public endpoint.
//
// Ceyo OTP/SMTP activation (audit 6/8, hardened Dec 24 2026 v2).
// Supabase Auth OTP must NOT run on the default mailer (2 emails/hour,
// project-wide, team addresses only). ceyo.si is verified in Resend with
// DKIM published (resend._domainkey), so Resend SMTP is the fastest safe
// path: smtp.resend.com:587 (live-proven Dec 24, magic-link Delivered),
// user "resend", password = Resend API key, sender support@ceyo.si.
//
// Modes:
//   node scripts/resend-auth-config.mjs --check    read-only: prints the
//     CURRENT hosted Auth config (safe fields only, never secrets).
//   node scripts/resend-auth-config.mjs --dry-run  validates env and prints
//     the plan (no secret values), changes nothing.
//   node scripts/resend-auth-config.mjs            applies + read-back
//     verifies every field it set. Inbox delivery still needs a real OTP.
//
// Env (names only; values live in the operator secret store):
//   RESEND_API_KEY                     (required to apply)
//   CEYO_SUPABASE_MANAGEMENT_TOKEN     (required, all modes)
//   CEYO_AUTH_FROM                     default support@ceyo.si (live sender)
//   CEYO_AUTH_SMTP_PORT                default 587 (465/587/2465/2587)
//   CEYO_AUTH_SENDER_NAME              default Ceyo
//   CEYO_AUTH_EMAILS_PER_HOUR          default 30, integer 5..5000 (free-plan brake)
//   CEYO_AUTH_EMAIL_QUOTA_CONFIRMED=1  required when emails/hour > 30:
//     operator has checked the Resend plan quota covers the campaign
//     (a free Resend plan is ~100 emails/day; 2000/hour against it dies
//     silently mid-campaign).
//   CEYO_AUTH_OTP_PER_5MIN             default 300, integer 30..1000
//     (rate_limit_otp: signup/OTP/resend per IP. Supabase default 30/5min
//     breaks Egyptian mobile CGNAT, where thousands of real users share
//     one IP during ad traffic.)
//   CEYO_AUTH_VERIFY_PER_5MIN          default 150, integer 30..600
//     (rate_limit_verify per IP; OTP is 6 digits + 600s expiry, so this
//     still caps guessing at ~300 tries per code per IP.)
//   CEYO_AUTH_TOKEN_PER_5MIN           default 450, integer 150..1500
//     (rate_limit_token_refresh: password sign-in + refresh per IP;
//     default 150/5min is also CGNAT-fragile.)
//   CEYO_ENABLE_TURNSTILE=1 + TURNSTILE_SECRET_KEY +
//   CEYO_TURNSTILE_NATIVE_TESTED=1     all three required to enable
//     server-side captcha. Default: captcha fields are NOT touched.
//     Enabling captcha before the frontend site key is deployed (and
//     native Android auth is proven to produce tokens) locks out every
//     email sign-in, so it is a separate, explicit step.
import { pathToFileURL } from "node:url";

export const projectRef = "kcrssdgsefhpzoidlhhm";
const AUTH_CONFIG_URL = `https://api.supabase.com/v1/projects/${projectRef}/config/auth`;

function intEnv(env, name, fallback, min, max) {
  const raw = env[name];
  if (raw === undefined || raw === "") return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${name} must be an integer between ${min} and ${max}.`);
  }
  return value;
}

export function buildResendAuthConfig(env) {
  const apiKey = env.RESEND_API_KEY ?? "";
  if (!apiKey) throw new Error("RESEND_API_KEY is not set.");
  if (apiKey !== apiKey.trim() || /\s/.test(apiKey)) {
    throw new Error("RESEND_API_KEY contains whitespace (paste error); re-copy it.");
  }
  if (!apiKey.startsWith("re_")) {
    throw new Error("RESEND_API_KEY does not look like a Resend key (expected re_ prefix).");
  }
  const from = (env.CEYO_AUTH_FROM || "support@ceyo.si").trim().toLowerCase();
  if (!/^[a-z0-9._%+-]+@ceyo\.si$/.test(from)) {
    throw new Error("Sender must be a single mailbox on the verified ceyo.si domain.");
  }
  const senderName = (env.CEYO_AUTH_SENDER_NAME || "Ceyo").trim();
  if (!senderName || senderName.length > 60) throw new Error("CEYO_AUTH_SENDER_NAME is invalid.");

  const smtpPort = (env.CEYO_AUTH_SMTP_PORT || "587").trim();
  if (!["465", "587", "2465", "2587"].includes(smtpPort)) {
    throw new Error("CEYO_AUTH_SMTP_PORT must be one of 465, 587, 2465, 2587.");
  }
  const emailsPerHour = intEnv(env, "CEYO_AUTH_EMAILS_PER_HOUR", 30, 5, 5000);
  if (emailsPerHour > 30 && env.CEYO_AUTH_EMAIL_QUOTA_CONFIRMED !== "1") {
    throw new Error(
      "CEYO_AUTH_EMAILS_PER_HOUR > 30 requires CEYO_AUTH_EMAIL_QUOTA_CONFIRMED=1 " +
      "after checking the Resend plan quota covers the expected signup volume.",
    );
  }

  const config = {
    smtp_host: "smtp.resend.com",
    smtp_port: smtpPort,
    smtp_user: "resend",
    smtp_pass: apiKey,
    smtp_admin_email: from,
    smtp_sender_name: senderName,
    // Minimum seconds between two auth emails to the SAME user. Matches
    // the 60s resend countdown already in AuthPage/siteAuth.
    smtp_max_frequency: 60,
    // 6-digit code (the UI is a fixed six-box input), 10-minute expiry.
    // Hosted defaults can be far longer (up to 24h), which widens the
    // guessing/forwarding window for no user benefit.
    // Confirm-email ON: signUp returns no session until the code/link is
    // verified. (mailer_autoconfirm=true was the straight-to-onboarding bug.)
    mailer_autoconfirm: false,
    mailer_otp_length: 6,
    mailer_otp_exp: 600,
    rate_limit_email_sent: emailsPerHour,
    rate_limit_otp: intEnv(env, "CEYO_AUTH_OTP_PER_5MIN", 300, 30, 1000),
    rate_limit_verify: intEnv(env, "CEYO_AUTH_VERIFY_PER_5MIN", 150, 30, 600),
    rate_limit_token_refresh: intEnv(env, "CEYO_AUTH_TOKEN_PER_5MIN", 450, 150, 1500),
  };

  if (env.CEYO_ENABLE_TURNSTILE === "1") {
    if (!env.TURNSTILE_SECRET_KEY) {
      throw new Error("CEYO_ENABLE_TURNSTILE=1 requires TURNSTILE_SECRET_KEY.");
    }
    if (env.CEYO_TURNSTILE_NATIVE_TESTED !== "1") {
      throw new Error(
        "Refusing to enable captcha: set CEYO_TURNSTILE_NATIVE_TESTED=1 only after " +
        "web + native Android email auth are proven with VITE_TURNSTILE_SITE_KEY deployed.",
      );
    }
    config.security_captcha_enabled = true;
    config.security_captcha_provider = "turnstile";
    config.security_captcha_secret = env.TURNSTILE_SECRET_KEY;
  }
  return config;
}

/** Safe, printable view of an auth config: never includes pass/secret. */
export function summarizeAuthConfig(current) {
  if (!current || typeof current !== "object") return { readable: false };
  const pick = (k) => (current[k] === undefined ? null : current[k]);
  return {
    readable: true,
    smtp_host: pick("smtp_host"),
    smtp_port: pick("smtp_port"),
    smtp_user: pick("smtp_user"),
    smtp_admin_email: pick("smtp_admin_email"),
    smtp_sender_name: pick("smtp_sender_name"),
    smtp_max_frequency: pick("smtp_max_frequency"),
    mailer_otp_length: pick("mailer_otp_length"),
    mailer_otp_exp: pick("mailer_otp_exp"),
    rate_limit_email_sent: pick("rate_limit_email_sent"),
    rate_limit_otp: pick("rate_limit_otp"),
    rate_limit_verify: pick("rate_limit_verify"),
    rate_limit_token_refresh: pick("rate_limit_token_refresh"),
    // Confirm-email proof + template proof, booleans only (never content):
    // a magic-link delivery does NOT prove the confirmation template
    // carries a typed code, so --check must show both separately.
    mailer_autoconfirm: pick("mailer_autoconfirm"),
    confirm_email_enabled: current.mailer_autoconfirm === false,
    confirmation_template_has_token:
      typeof current.mailer_templates_confirmation_content === "string"
        ? /\{\{\s*\.Token\s*\}\}/.test(current.mailer_templates_confirmation_content)
        : null,
    magic_link_template_has_token:
      typeof current.mailer_templates_magic_link_content === "string"
        ? /\{\{\s*\.Token\s*\}\}/.test(current.mailer_templates_magic_link_content)
        : null,
    recovery_template_has_token:
      typeof current.mailer_templates_recovery_content === "string"
        ? /\{\{\s*\.Token\s*\}\}/.test(current.mailer_templates_recovery_content)
        : null,
    external_email_enabled: pick("external_email_enabled"),
    security_captcha_enabled: pick("security_captcha_enabled"),
    security_captcha_provider: pick("security_captcha_provider"),
    site_url: pick("site_url"),
  };
}

function headers(env) {
  if (!env.CEYO_SUPABASE_MANAGEMENT_TOKEN) {
    throw new Error("CEYO_SUPABASE_MANAGEMENT_TOKEN is required (management token, not anon/service key).");
  }
  return {
    Authorization: `Bearer ${env.CEYO_SUPABASE_MANAGEMENT_TOKEN}`,
    "Content-Type": "application/json",
  };
}

async function readCurrent(env, request) {
  const response = await request(AUTH_CONFIG_URL, {
    headers: headers(env),
    signal: AbortSignal.timeout(30_000),
  });
  // Never print response bodies: management APIs can return SMTP credentials.
  if (!response.ok) throw new Error(`Auth config read failed (HTTP ${response.status}).`);
  return response.json();
}

/** Read-only: what is actually live right now (safe fields only). */
export async function checkAuthConfig(env, request = fetch) {
  return summarizeAuthConfig(await readCurrent(env, request));
}

const VERIFY_FIELDS = [
  "smtp_host", "smtp_user", "smtp_admin_email", "smtp_sender_name",
  "smtp_max_frequency", "mailer_autoconfirm", "mailer_otp_length", "mailer_otp_exp",
  "rate_limit_email_sent", "rate_limit_otp", "rate_limit_verify",
  "rate_limit_token_refresh",
];

export async function configureResendAuth(env, request = fetch) {
  const config = buildResendAuthConfig(env);
  const response = await request(AUTH_CONFIG_URL, {
    method: "PATCH",
    headers: headers(env),
    body: JSON.stringify(config),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`Email configuration was not applied (HTTP ${response.status}).`);
  const current = await readCurrent(env, request);
  const mismatched = VERIFY_FIELDS.filter(
    (k) => String(current[k]) !== String(config[k]),
  );
  if (String(current.smtp_port) !== String(config.smtp_port)) mismatched.push("smtp_port");
  if (config.security_captcha_enabled) {
    if (current.security_captcha_enabled !== true) mismatched.push("security_captcha_enabled");
    if (current.security_captcha_provider !== "turnstile") mismatched.push("security_captcha_provider");
  }
  if (mismatched.length > 0) {
    throw new Error(
      `Read-back did not match for: ${mismatched.join(", ")}. Activation is unverified.`,
    );
  }
  return { configured: true, summary: summarizeAuthConfig(current) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const mode = process.argv.includes("--check")
    ? "check"
    : process.argv.includes("--dry-run")
      ? "dry-run"
      : "apply";
  const run = async () => {
    if (mode === "check") {
      console.log(JSON.stringify(await checkAuthConfig(process.env), null, 2));
      return;
    }
    if (mode === "dry-run") {
      const plan = summarizeAuthConfig(buildResendAuthConfig(process.env));
      console.log("Dry run — nothing changed. Would apply:");
      console.log(JSON.stringify(plan, null, 2));
      return;
    }
    const r = await configureResendAuth(process.env);
    console.log("Resend SMTP + Auth limits applied and read-back verified:");
    console.log(JSON.stringify(r.summary, null, 2));
    console.log("Inbox delivery is NOT proven yet: run a real new-user OTP test.");
  };
  run().catch((e) => { console.error(e.message); process.exit(1); });
}
