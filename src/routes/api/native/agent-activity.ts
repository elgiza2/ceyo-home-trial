import { createFileRoute } from "@tanstack/react-router";
import { NATIVE_API_VERSION, noStore, nativeError } from "@/lib/native/voiceApiWire";

/**
 * GET /api/native/agent-activity — agent-working state for native
 * UI/notifications (API v1), from the existing owner-scoped agent_jobs
 * table. Poll while the app is foregrounded; no goal/result text is sent.
 */
async function handle(request: Request) {
  const { getAgentActivity } = await import("@/lib/livekit/voiceSession.server");
  const result = await getAgentActivity(request);
  if (!result.ok) return nativeError(result);
  return Response.json({
    version: NATIVE_API_VERSION,
    working: result.working,
    jobs: result.jobs,
    recent: result.recent,
  }, { headers: noStore });
}

export const Route = createFileRoute("/api/native/agent-activity")({ server: { handlers: {
  GET: ({ request }) => handle(request),
} } });
