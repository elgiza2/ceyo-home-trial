import { createFileRoute } from "@tanstack/react-router";
import { GUARDIANS, cairoParts, type GuardianId } from "@/lib/guardians/registry";

/** Unified Guardian scheduler tick. The workflow fires at every Cairo window;
 * the server picks the module for the current window (or ?module=) and the
 * unique scheduled row prevents duplicates. GitHub Actions OIDC / secret. */
export const Route = createFileRoute("/api/public/control-center")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { isSchedulerAuthorized } = await import("@/lib/ceyo/schedulerAuth.server");
        if (!(await isSchedulerAuthorized(request.headers.get("authorization")))) {
          return new Response("Unauthorized", { status: 401 });
        }
        const url = new URL(request.url);
        const asked = url.searchParams.get("module");
        const { hour, minute } = cairoParts();
        const module = (GUARDIANS.some((g) => g.id === asked)
          ? asked
          : GUARDIANS.find((g) => g.hour === hour && minute >= g.minute && minute <= g.minute + 29)?.id
        ) as GuardianId | undefined;
        if (!module) {
          return Response.json(
            { ok: true, skipped: `no Guardian window at ${hour}:${String(minute).padStart(2, "0")} Africa/Cairo` },
            { headers: { "Cache-Control": "no-store" } },
          );
        }
        const { runControlModule } = await import("@/lib/control/center.server");
        const result = await runControlModule({ module, kind: "scheduled" });
        return Response.json({ module, ...result }, {
          status: result.ok ? 200 : 503,
          headers: { "Cache-Control": "no-store" },
        });
      },
    },
  },
});
