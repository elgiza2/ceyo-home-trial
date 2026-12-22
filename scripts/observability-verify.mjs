#!/usr/bin/env node
/** Activation proof for observability sinks — names only, never values.
 *
 *   node scripts/observability-verify.mjs            # presence report only
 *   node scripts/observability-verify.mjs --send     # + one synthetic event
 *                                                    # per configured sink
 *
 * Env (fallback) names; Supabase provider_api_keys pool names in brackets.
 * The pool itself is checked in the Supabase dashboard / owner key bot —
 * this script never reads or prints a secret value.
 *
 *   Mixpanel   VITE_MIXPANEL_TOKEN (browser build) + MIXPANEL_TOKEN [mixpanel]
 *   Langfuse   LANGFUSE_PUBLIC_KEY [langfuse_public]
 *              LANGFUSE_SECRET_KEY [langfuse_secret]  LANGFUSE_HOST (opt)
 *   Sentry     VITE_SENTRY_DSN (browser) + SENTRY_DSN (server)
 *              digest only: SENTRY_AUTH_TOKEN / SENTRY_ORG / SENTRY_PROJECT
 *   Future AGI FI_API_KEY [futureagi] + FI_SECRET_KEY [futureagi_secret]
 *              + FUTURE_AGI_ENABLED [future_agi_enabled] — OFF until the
 *              owner approves the card gate; --send never touches it.
 *
 * Arrival proof after --send (synthetic ids are printed, no user data):
 *   Mixpanel: Live View -> event "observability_probe", distinct_id below.
 *   Langfuse: Traces -> "ceyo-observability-probe".
 *   Sentry:   Issues -> "[probe] observability verification".
 * GTM/Meta/Clarity/TikTok are browser tags: proof is GTM Preview /
 * Meta Events Manager Test Events / Clarity dashboard / TikTok Events
 * Manager after accepting cookies on the live site (see
 * docs/observability.md). This script cannot prove browser tags.
 */
const send = process.argv.includes("--send");
const probeId = `probe-${Date.now()}`;
const has = (n) => Boolean(process.env[n]?.trim());
const rows = [
  ["Mixpanel browser", "VITE_MIXPANEL_TOKEN", "build-time env on live project"],
  ["Mixpanel server", "MIXPANEL_TOKEN", "or pool provider: mixpanel"],
  ["Langfuse public", "LANGFUSE_PUBLIC_KEY", "or pool provider: langfuse_public"],
  ["Langfuse secret", "LANGFUSE_SECRET_KEY", "or pool provider: langfuse_secret"],
  ["Sentry browser", "VITE_SENTRY_DSN", "build-time env on live project"],
  ["Sentry server", "SENTRY_DSN", "server env"],
  ["Sentry digest", "SENTRY_AUTH_TOKEN", "+ SENTRY_ORG / SENTRY_PROJECT"],
  ["Future AGI key", "FI_API_KEY", "or pool provider: futureagi (card gate)"],
  ["Future AGI secret", "FI_SECRET_KEY", "or pool provider: futureagi_secret"],
  ["Future AGI enable", "FUTURE_AGI_ENABLED", "or pool: future_agi_enabled; owner approval first"],
];
console.log(`# Observability activation — env presence (values never printed)`);
for (const [label, name, note] of rows) {
  console.log(`- ${label}: ${name} ${has(name) ? "SET" : "missing"} (${note})`);
}
if (!send) {
  console.log("\nDry run. Re-run with --send to emit one synthetic probe per configured sink.");
  process.exit(0);
}

let failed = false;
const post = async (label, url, init) => {
  try {
    const r = await fetch(url, { ...init, signal: AbortSignal.timeout(15_000) });
    console.log(`- ${label}: HTTP ${r.status}${r.ok ? "" : " (check keys/host)"}`);
    if (!r.ok) failed = true;
  } catch (e) {
    failed = true;
    console.log(`- ${label}: FAILED ${e.message}`);
  }
};

if (has("MIXPANEL_TOKEN")) {
  await post("Mixpanel probe", "https://api.mixpanel.com/track?ip=0", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify([{
      event: "observability_probe",
      properties: {
        token: process.env.MIXPANEL_TOKEN.trim(),
        distinct_id: probeId,
        time: Math.floor(Date.now() / 1000),
        $insert_id: probeId,
        source: "verify-script",
      },
    }]),
  });
  console.log(`  proof: Mixpanel Live View, event observability_probe, distinct_id ${probeId}`);
} else console.log("- Mixpanel probe: skipped (MIXPANEL_TOKEN missing; pool-only token cannot be read here)");

if (has("LANGFUSE_PUBLIC_KEY") && has("LANGFUSE_SECRET_KEY")) {
  const host = (process.env.LANGFUSE_HOST || "https://cloud.langfuse.com").replace(/\/$/, "");
  const auth = Buffer.from(`${process.env.LANGFUSE_PUBLIC_KEY.trim()}:${process.env.LANGFUSE_SECRET_KEY.trim()}`).toString("base64");
  await post("Langfuse probe", `${host}/api/public/ingestion`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Basic ${auth}` },
    body: JSON.stringify({ batch: [{
      id: crypto.randomUUID(), type: "trace-create", timestamp: new Date().toISOString(),
      body: { id: crypto.randomUUID(), name: "ceyo-observability-probe", metadata: { probe: probeId }, tags: ["ceyo", "probe"] },
    }] }),
  });
  console.log("  proof: Langfuse Traces -> ceyo-observability-probe");
} else console.log("- Langfuse probe: skipped (keys missing)");

if (has("SENTRY_DSN")) {
  try {
    const dsn = new URL(process.env.SENTRY_DSN.trim());
    const projectId = dsn.pathname.replace(/\//g, "");
    const eventId = crypto.randomUUID().replace(/-/g, "");
    const body = [
      JSON.stringify({ event_id: eventId, dsn: process.env.SENTRY_DSN.trim() }),
      JSON.stringify({ type: "event" }),
      JSON.stringify({
        event_id: eventId, timestamp: Date.now() / 1000, platform: "node",
        level: "error", logger: "ceyo-verify",
        message: { formatted: "[probe] observability verification" },
        extra: { probe: probeId }, environment: "probe",
      }),
    ].join("\n");
    await post("Sentry probe", `${dsn.origin}/api/${projectId}/envelope/`, {
      method: "POST",
      headers: {
        "content-type": "application/x-sentry-envelope",
        "x-sentry-auth": `Sentry sentry_version=7, sentry_client=ceyo-verify/1.0, sentry_key=${dsn.username}`,
      },
      body,
    });
    console.log("  proof: Sentry Issues -> [probe] observability verification");
  } catch { failed = true; console.log("- Sentry probe: DSN unparsable"); }
} else console.log("- Sentry probe: skipped (SENTRY_DSN missing)");

console.log("- Future AGI: never probed here (card gate; owner approval first)");
if (failed) process.exitCode = 1;
