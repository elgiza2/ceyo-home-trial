import { createFileRoute } from "@tanstack/react-router";

/**
 * Uptime probe (audit 6/8, hardened Dec 24 2026): point a 1-minute
 * external monitor (UptimeRobot/Better Stack, free tier) at
 * https://web.ceyo.si/api/public/health and alert on non-200.
 * Also keyword-alert when the body stops containing `"alerting":true`
 * (alert env was lost) — that alone does not 503, so a missing alert
 * channel cannot mask a real DB outage behind monitor noise.
 *
 * Checks the database is reachable with a cheap single-row read (the
 * old exact-count head query scanned profiles every minute) and a hard
 * 3s ceiling so a hung DB fails fast instead of hanging the monitor.
 * Reports only booleans, never keys, counts or user data. No auth: it
 * must work when auth itself is the thing that is down.
 */
async function healthResponse(): Promise<Response> {
  const started = Date.now();
  let db = false;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const probe = supabaseAdmin.from("profiles").select("id").limit(1);
    const { error } = await Promise.race([
      probe,
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("health_db_timeout")), 3000),
      ),
    ]);
    db = !error;
  } catch {
    db = false;
  }
  const { alertConfigured, alertEnv, alertMailTarget } = await import("@/lib/observability/alert.server");
  const alerting = alertConfigured(await alertEnv()) || !!(await alertMailTarget());
  return Response.json(
    {
      ok: db, db, alerting,
      // Brake state, booleans only: operator/monitor can see a pause is on.
      freeChatPaused: process.env.CEYO_FREE_CHAT_PAUSED === "1",
      chatPausedAll: process.env.CEYO_CHAT_PAUSED_ALL === "1",
      ms: Date.now() - started,
    },
    { status: db ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}

export const Route = createFileRoute("/api/public/health")({
  server: {
    handlers: {
      GET: healthResponse,
      // Test alert: signed-in owner only (bearer token), throttled per source.
      POST: async ({ request }) => {
        const { requireOwner } = await import("@/lib/guardians/shared.server");
        if (!(await requireOwner(request))) return new Response("Unauthorized", { status: 401 });
        const { sendOpsAlert } = await import("@/lib/observability/alert.server");
        return Response.json(await sendOpsAlert("test-alert", "Test alert from the health endpoint"), { headers: { "Cache-Control": "no-store" } });
      },
      HEAD: async () => {
        const res = await healthResponse();
        return new Response(null, { status: res.status, headers: res.headers });
      },
    },
  },
});
