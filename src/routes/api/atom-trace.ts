import { createFileRoute } from "@tanstack/react-router";

/** GET /api/atom-trace?q=سمك — authenticated, owner-scoped inspection of
 * every atom (site/app/agent/AI/voice/jobs/db/payments/integrations) and a
 * trace of the named task: where it is, why it has not arrived. */
export const Route = createFileRoute("/api/atom-trace")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { authenticate } = await import("@/lib/ceyo/auth.server");
        const auth = await authenticate(request).catch(() => null);
        if (!auth) return Response.json({ error: "unauthorized" }, { status: 401 });
        const q = new URL(request.url).searchParams.get("q") ?? "";
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { collectAtomTrace } = await import("@/lib/ceyo/atomTrace.server");
        const trace = await collectAtomTrace(supabaseAdmin, auth.userId, q);
        return Response.json(trace, { headers: { "Cache-Control": "no-store" } });
      },
    },
  },
});
