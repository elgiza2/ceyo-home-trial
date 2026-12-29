import { createFileRoute } from "@tanstack/react-router";

/** Daily 05:00 Africa/Cairo Reliability Guardian tick (GitHub Actions OIDC / scheduler secret). */
export const Route = createFileRoute("/api/public/reliability-guardian")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { isSchedulerAuthorized } = await import("@/lib/ceyo/schedulerAuth.server");
        if (!(await isSchedulerAuthorized(request.headers.get("authorization")))) {
          return new Response("Unauthorized", { status: 401 });
        }
        const { runReliability } = await import("@/lib/reliability/guardian.server");
        const result = await runReliability({ kind: "scheduled" });
        return Response.json(result, {
          status: result.ok ? 200 : 503,
          headers: { "Cache-Control": "no-store" },
        });
      },
    },
  },
});
