// Stub for `cloudflare:sockets` on non-Cloudflare runtimes (e.g. Vercel).
// worker-mailer (SMTP) only works on Cloudflare Workers; on Vercel the
// HTTP mail providers (Resend/SendGrid/Mailgun) are used instead.
// This stub lets the bundle build and only fails if SMTP is attempted.
export function connect(): never {
  throw new Error(
    "cloudflare:sockets is unavailable on this runtime; SMTP via worker-mailer requires Cloudflare Workers. Configure an HTTP mail provider instead.",
  );
}
export default { connect };
