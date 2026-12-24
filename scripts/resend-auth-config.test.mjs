// Run: node --test scripts/resend-auth-config.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildResendAuthConfig,
  checkAuthConfig,
  configureResendAuth,
  summarizeAuthConfig,
} from "./resend-auth-config.mjs";

const baseEnv = {
  RESEND_API_KEY: "re_test_dummy_value",
  CEYO_SUPABASE_MANAGEMENT_TOKEN: "dummy-management-token",
  CEYO_AUTH_EMAIL_QUOTA_CONFIRMED: "1",
};

test("builds Resend SMTP + OTP/limit config with safe defaults", () => {
  const c = buildResendAuthConfig(baseEnv);
  assert.equal(c.smtp_host, "smtp.resend.com");
  assert.equal(c.smtp_port, "587");
  assert.equal(c.smtp_user, "resend");
  assert.equal(c.smtp_admin_email, "support@ceyo.si");
  assert.equal(c.mailer_autoconfirm, false);
  assert.equal(c.smtp_max_frequency, 60);
  assert.equal(c.mailer_otp_length, 6);
  assert.equal(c.mailer_otp_exp, 600);
  assert.equal(c.rate_limit_email_sent, 30);
  assert.equal(c.rate_limit_otp, 300);
  assert.equal(c.rate_limit_verify, 150);
  assert.equal(c.rate_limit_token_refresh, 450);
  assert.equal("security_captcha_enabled" in c, false);
});

test("rejects bad keys, senders and out-of-range limits", () => {
  assert.throws(() => buildResendAuthConfig({}), /RESEND_API_KEY is not set/);
  assert.throws(
    () => buildResendAuthConfig({ ...baseEnv, RESEND_API_KEY: " re_x" }),
    /whitespace/,
  );
  assert.throws(
    () => buildResendAuthConfig({ ...baseEnv, RESEND_API_KEY: "sk-nope" }),
    /re_ prefix/,
  );
  assert.throws(
    () => buildResendAuthConfig({ ...baseEnv, CEYO_AUTH_FROM: "a@b@ceyo.si" }),
    /single mailbox/,
  );
  assert.throws(
    () => buildResendAuthConfig({ ...baseEnv, CEYO_AUTH_FROM: "x@evilceyo.si" }),
    /single mailbox/,
  );
  assert.throws(
    () => buildResendAuthConfig({ ...baseEnv, CEYO_AUTH_EMAILS_PER_HOUR: "abc" }),
    /integer between/,
  );
  assert.throws(
    () => buildResendAuthConfig({ ...baseEnv, CEYO_AUTH_EMAILS_PER_HOUR: "99999" }),
    /integer between/,
  );
  assert.throws(
    () => buildResendAuthConfig({ ...baseEnv, CEYO_AUTH_OTP_PER_5MIN: "10" }),
    /integer between/,
  );
});

test("emails/hour above 30 requires explicit provider-quota confirmation", () => {
  const env = { ...baseEnv };
  delete env.CEYO_AUTH_EMAIL_QUOTA_CONFIRMED;
  assert.throws(() => buildResendAuthConfig({ ...env, CEYO_AUTH_EMAILS_PER_HOUR: "31" }), /QUOTA_CONFIRMED/);
  const ok = buildResendAuthConfig({ ...env, CEYO_AUTH_EMAILS_PER_HOUR: "30" });
  assert.equal(ok.rate_limit_email_sent, 30);
  assert.throws(
    () => buildResendAuthConfig({ ...env, CEYO_AUTH_SMTP_PORT: "25" }),
    /SMTP_PORT/,
  );
});

test("captcha enable needs secret + native-tested guard", () => {
  assert.throws(
    () => buildResendAuthConfig({ ...baseEnv, CEYO_ENABLE_TURNSTILE: "1" }),
    /TURNSTILE_SECRET_KEY/,
  );
  assert.throws(
    () => buildResendAuthConfig({
      ...baseEnv, CEYO_ENABLE_TURNSTILE: "1", TURNSTILE_SECRET_KEY: "dummy",
    }),
    /NATIVE_TESTED/,
  );
  const c = buildResendAuthConfig({
    ...baseEnv,
    CEYO_ENABLE_TURNSTILE: "1",
    TURNSTILE_SECRET_KEY: "dummy",
    CEYO_TURNSTILE_NATIVE_TESTED: "1",
  });
  assert.equal(c.security_captcha_enabled, true);
  assert.equal(c.security_captcha_provider, "turnstile");
});

test("summary never leaks secrets", () => {
  const s = summarizeAuthConfig({
    smtp_host: "smtp.resend.com", smtp_pass: "re_secret",
    security_captcha_secret: "shh", rate_limit_email_sent: 2000,
  });
  assert.equal(JSON.stringify(s).includes("re_secret"), false);
  assert.equal(JSON.stringify(s).includes("shh"), false);
  assert.equal(s.rate_limit_email_sent, 2000);
  const proof = summarizeAuthConfig({
    mailer_autoconfirm: false,
    mailer_templates_confirmation_content: "code {{ .Token }}",
    mailer_templates_magic_link_content: "link only {{ .ConfirmationURL }}",
  });
  assert.equal(proof.confirm_email_enabled, true);
  assert.equal(proof.confirmation_template_has_token, true);
  assert.equal(proof.magic_link_template_has_token, false);
});

test("apply PATCHes then read-back verifies every field", async () => {
  const calls = [];
  const request = async (url, opts = {}) => {
    calls.push(opts.method ?? "GET");
    if (opts.method === "PATCH") {
      const body = JSON.parse(opts.body);
      return { ok: true, status: 200, json: async () => body, _body: body };
    }
    const sent = JSON.parse(lastPatchBody);
    return { ok: true, status: 200, json: async () => sent };
  };
  let lastPatchBody;
  const wrapped = async (url, opts = {}) => {
    if (opts.method === "PATCH") lastPatchBody = opts.body;
    return request(url, opts);
  };
  const r = await configureResendAuth(baseEnv, wrapped);
  assert.equal(r.configured, true);
  assert.deepEqual(calls, ["PATCH", "GET"]);
  assert.equal(r.summary.rate_limit_email_sent, 30);
});

test("apply fails loudly when read-back mismatches (e.g. limit stayed 2)", async () => {
  const request = async (url, opts = {}) => {
    if (opts.method === "PATCH") return { ok: true, status: 200, json: async () => ({}) };
    return {
      ok: true, status: 200,
      json: async () => ({
        smtp_host: "smtp.resend.com", smtp_port: "587", smtp_user: "resend",
        smtp_admin_email: "support@ceyo.si", smtp_sender_name: "Ceyo",
        smtp_max_frequency: 60, mailer_autoconfirm: false,
        mailer_otp_length: 6, mailer_otp_exp: 600,
        rate_limit_email_sent: 2, rate_limit_otp: 300,
        rate_limit_verify: 150, rate_limit_token_refresh: 450,
      }),
    };
  };
  await assert.rejects(
    () => configureResendAuth(baseEnv, request),
    /rate_limit_email_sent/,
  );
});

test("check is read-only and requires the management token", async () => {
  await assert.rejects(() => checkAuthConfig({}, async () => ({ ok: true })), /MANAGEMENT_TOKEN/);
  let method = null;
  const s = await checkAuthConfig(baseEnv, async (url, opts = {}) => {
    method = opts.method ?? "GET";
    return { ok: true, status: 200, json: async () => ({ smtp_host: null, rate_limit_email_sent: 2 }) };
  });
  assert.equal(method, "GET");
  assert.equal(s.rate_limit_email_sent, 2);
});
