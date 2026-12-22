#!/usr/bin/env node
/**
 * Issue-extraction digest: pulls the top problems out of the startup
 * observability tools into one plain report (run manually or from cron).
 *
 *   SENTRY_AUTH_TOKEN=... SENTRY_ORG=... SENTRY_PROJECT=... \
 *   LANGFUSE_PUBLIC_KEY=... LANGFUSE_SECRET_KEY=... \
 *   node scripts/observability-digest.mjs
 *
 * Read-only. Prints counts/titles only — never keys, never user content.
 * Missing credentials degrade to a clear "not configured" line per tool.
 */
const out = [];
const line = (s = "") => out.push(s);
let failed = false; // configured-but-failing tools exit 1 so cron notices

async function sentry() {
  const { SENTRY_AUTH_TOKEN, SENTRY_ORG, SENTRY_PROJECT } = process.env;
  line("## Sentry — top unresolved issues (24h)");
  if (!SENTRY_AUTH_TOKEN || !SENTRY_ORG || !SENTRY_PROJECT) {
    line("- not configured (SENTRY_AUTH_TOKEN/SENTRY_ORG/SENTRY_PROJECT)");
    return;
  }
  const url = `https://sentry.io/api/0/projects/${encodeURIComponent(SENTRY_ORG)}/${encodeURIComponent(SENTRY_PROJECT)}/issues/?query=is:unresolved&statsPeriod=24h&sort=freq&limit=15`;
  const res = await fetch(url, { headers: { authorization: `Bearer ${SENTRY_AUTH_TOKEN}` }, signal: AbortSignal.timeout(20_000) });
  if (!res.ok) { failed = true; return line(`- Sentry API ${res.status}`); }
  const issues = await res.json();
  if (!issues.length) return line("- no unresolved issues in 24h");
  for (const i of issues) {
    line(`- [${i.count}x, ${i.userCount} users] ${String(i.title).slice(0, 140)} (${i.permalink})`);
  }
}

async function langfuse() {
  const { LANGFUSE_PUBLIC_KEY, LANGFUSE_SECRET_KEY } = process.env;
  const host = (process.env.LANGFUSE_HOST || "https://cloud.langfuse.com").replace(/\/$/, "");
  line("\n## Langfuse — model/agent traces (last 100 generations)");
  if (!LANGFUSE_PUBLIC_KEY || !LANGFUSE_SECRET_KEY) {
    line("- not configured (LANGFUSE_PUBLIC_KEY/LANGFUSE_SECRET_KEY)");
    return;
  }
  const auth = Buffer.from(`${LANGFUSE_PUBLIC_KEY}:${LANGFUSE_SECRET_KEY}`).toString("base64");
  const res = await fetch(`${host}/api/public/observations?type=GENERATION&limit=100`, {
    headers: { authorization: `Basic ${auth}` }, signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) { failed = true; return line(`- Langfuse API ${res.status}`); }
  const { data = [] } = await res.json();
  const byModel = new Map();
  let errors = 0;
  for (const o of data) {
    const key = o.model || o.name || "unknown";
    byModel.set(key, (byModel.get(key) || 0) + 1);
    if (o.level === "ERROR") errors += 1;
  }
  line(`- generations sampled: ${data.length}, errors: ${errors}`);
  for (const [model, n] of [...byModel.entries()].sort((a, b) => b[1] - a[1])) {
    line(`- ${model}: ${n}`);
  }
}

await sentry().catch((e) => { failed = true; line(`- Sentry failed: ${e.message}`); });
await langfuse().catch((e) => { failed = true; line(`- Langfuse failed: ${e.message}`); });
// Mixpanel has no read API wired here (needs a service account); say so
// instead of implying the digest covers it.
line("\n## Mixpanel\n- not in digest (no service-account read wired); check Live View / Lexicon in Mixpanel");
console.log(out.join("\n"));
if (failed) process.exitCode = 1;
