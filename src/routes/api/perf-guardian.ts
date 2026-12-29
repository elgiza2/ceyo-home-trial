import { createFileRoute } from "@tanstack/react-router";

/** Performance Guardian admin API. Owner accounts only (same list as master API). */
const OWNER_EMAILS = new Set([
  "mrelgizas@gmail.com", "elgizaoffical@gmail.com", "support@megsyai.com",
  "elgizanewio@gmail.com", "hello@ceyo.si", "support@ceyo.si",
]);

async function requireOwner(request: Request): Promise<boolean> {
  const token = /^Bearer\s+(.+)$/i.exec(request.headers.get("authorization") || "")?.[1]?.trim();
  if (!token) return false;
  const { createClient } = await import("@supabase/supabase-js");
  const { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } = await import("@/lib/api/supabaseServerConfig");
  const db = createClient(process.env.SUPABASE_URL || SUPABASE_URL, process.env.SUPABASE_PUBLISHABLE_KEY || SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await db.auth.getUser(token);
  const email = (data.user?.email || "").toLowerCase();
  const envOwner = (process.env.CEYO_OWNER_EMAIL || "").toLowerCase();
  return !error && !!email && (OWNER_EMAILS.has(email) || email === envOwner);
}

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export const Route = createFileRoute("/api/perf-guardian")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!(await requireOwner(request))) return json({ error: "Owner only" }, 403);
        const { guardianStatus } = await import("@/lib/perf/guardian.server");
        return json(await guardianStatus());
      },
      POST: async ({ request }) => {
        if (!(await requireOwner(request))) return json({ error: "Owner only" }, 403);
        const body = (await request.json().catch(() => ({}))) as { action?: string };
        const guardian = await import("@/lib/perf/guardian.server");
        if (body.action === "run-audit") return json(await guardian.runGuardian({ kind: "manual-audit" }));
        if (body.action === "run-optimize") return json(await guardian.runGuardian({ kind: "manual-optimize" }));
        if (body.action === "pause") return json({ ok: await guardian.setGuardianPaused(true), paused: true });
        if (body.action === "resume") return json({ ok: await guardian.setGuardianPaused(false), paused: false });
        return json({ error: "Unknown action" }, 400);
      },
    },
  },
});
