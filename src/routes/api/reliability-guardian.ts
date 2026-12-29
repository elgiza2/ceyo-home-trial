import { createFileRoute } from "@tanstack/react-router";
import { guardianJson, requireOwner } from "@/lib/guardians/shared.server";

/** Reliability Guardian admin API. Owner accounts only. */
export const Route = createFileRoute("/api/reliability-guardian")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!(await requireOwner(request))) return guardianJson({ error: "Owner only" }, 403);
        const { reliabilityStatus } = await import("@/lib/reliability/guardian.server");
        return guardianJson(await reliabilityStatus());
      },
      POST: async ({ request }) => {
        if (!(await requireOwner(request))) return guardianJson({ error: "Owner only" }, 403);
        const body = (await request.json().catch(() => ({}))) as { action?: string };
        const guardian = await import("@/lib/reliability/guardian.server");
        if (body.action === "run-audit") return guardianJson(await guardian.runReliability({ kind: "manual-audit" }));
        if (body.action === "pause") return guardianJson({ ok: await guardian.setReliabilityPaused(true), paused: true });
        if (body.action === "resume") return guardianJson({ ok: await guardian.setReliabilityPaused(false), paused: false });
        return guardianJson({ error: "Unknown action" }, 400);
      },
    },
  },
});
