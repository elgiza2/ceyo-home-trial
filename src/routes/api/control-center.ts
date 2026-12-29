import { createFileRoute } from "@tanstack/react-router";
import { guardianJson, requireOwner } from "@/lib/guardians/shared.server";
import { GUARDIANS, type GuardianId } from "@/lib/guardians/registry";

/** Ceyo Control Center admin API. Owner accounts only. */
export const Route = createFileRoute("/api/control-center")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!(await requireOwner(request))) return guardianJson({ error: "Owner only" }, 403);
        const { controlStatus } = await import("@/lib/control/center.server");
        return guardianJson(await controlStatus());
      },
      POST: async ({ request }) => {
        if (!(await requireOwner(request))) return guardianJson({ error: "Owner only" }, 403);
        const body = (await request.json().catch(() => ({}))) as { action?: string; module?: string };
        const center = await import("@/lib/control/center.server");
        if (body.action === "run") {
          const module = (GUARDIANS.some((g) => g.id === body.module) ? body.module : "control") as GuardianId;
          return guardianJson(await center.runControlModule({ module, kind: "manual" }));
        }
        if (body.action === "pause") return guardianJson({ ok: await center.setControlPaused(true), paused: true });
        if (body.action === "resume") return guardianJson({ ok: await center.setControlPaused(false), paused: false });
        return guardianJson({ error: "Unknown action" }, 400);
      },
    },
  },
});
