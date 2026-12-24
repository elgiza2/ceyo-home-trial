import { createFileRoute } from "@tanstack/react-router";

/**
 * Uptime probe (audit 6/8): point a 1-minute external monitor
 * (UptimeRobot/Better Stack, free tier) at https://web.ceyo.si/api/public/health
 * and alert on non-200. Checks the database is reachable; reports only
 * booleans, never keys, counts or user data. No auth: it must work when
 * auth itself is the thing that is down.
 */
export const Route = createFileRoute("/api/public/health")({ server: { handlers: {
  GET: async () => {
    const started = Date.now();
    let db = false;
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { error } = await supabaseAdmin.from("profiles").select("id", { head: true, count: "exact" }).limit(1);
      db = !error;
    } catch { db = false; }
    const { alertConfigured } = await import("@/lib/observability/alert.server");
    const ok = db;
    return Response.json(
      { ok, db, alerting: alertConfigured(), ms: Date.now() - started },
      { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
    );
  },
} } });
