import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

/** Telnyx call events. The payload is never trusted: only the call-control id is used,
 *  and the call's real state and transcript are re-read from the Telnyx API. */
const Event = z.object({
  data: z.object({
    event_type: z.string().max(100),
    payload: z.object({ call_control_id: z.string().min(1).max(300).optional() }).passthrough(),
  }).passthrough(),
});

const FINISHING = new Set(["call.hangup", "call.conversation.ended", "call.conversation_insights.generated"]);

// The webhook is unsigned (payload distrusted, state re-read from Telnyx),
// so throttle sync triggers: one sync per call id per minute, bounded map.
// Prevents unauthenticated callers from amplifying Telnyx API cost.
const lastSync = new Map<string, number>();
function throttled(callControlId: string): boolean {
  const now = Date.now();
  const prev = lastSync.get(callControlId) ?? 0;
  if (now - prev < 60_000) return true;
  if (lastSync.size > 1000) {
    for (const [k, v] of lastSync) if (now - v >= 60_000) lastSync.delete(k);
    if (lastSync.size > 1000) return true;
  }
  lastSync.set(callControlId, now);
  return false;
}

export const Route = createFileRoute("/api/public/telnyx-voice")({ server: { handlers: {
  POST: async ({ request }) => {
    const parsed = Event.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return new Response(null, { status: 204 });
    const { event_type, payload } = parsed.data.data;
    if (!FINISHING.has(event_type) || !payload.call_control_id) return new Response(null, { status: 204 });
    // Keyed by event type too: hangup then insights for the same call must
    // both sync (transcript arrives with the later event).
    if (throttled(`${payload.call_control_id}:${event_type}`)) return new Response(null, { status: 204 });
    try {
      const { syncByCallControlId } = await import("@/lib/phone/telnyx.server");
      await syncByCallControlId(payload.call_control_id);
    } catch (e) {
      console.error("telnyx-voice sync failed", (e as Error).message);
    }
    return new Response(null, { status: 204 });
  },
} } });
