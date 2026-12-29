import { createFileRoute } from "@tanstack/react-router";

/** Daily 04:00 Africa/Cairo Security Guardian tick (GitHub Actions OIDC / scheduler secret). */
export const Route = createFileRoute("/api/public/security-guardian")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { isSchedulerAuthorized } = await import("@/lib/ceyo/schedulerAuth.server");
        if (!(await isSchedulerAuthorized(request.headers.get("authorization")))) {
          return new Response("Unauthorized", { status: 401 });
        }
        const { runGuardian } = await import("@/lib/security/guardian.server");
        const result = await runGuardian({ kind: "scheduled" });
        return Response.json(result, {
          status: result.ok ? 200 : 503,
          headers: { "Cache-Control": "no-store" },
        });
      },
    },
  },
});
