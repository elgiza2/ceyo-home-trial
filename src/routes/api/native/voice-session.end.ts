import { createFileRoute } from "@tanstack/react-router";
import { NATIVE_API_VERSION, noStore, nativeError, nativeInvalid, endVoiceSessionBody } from "@/lib/native/voiceApiWire";

/**
 * POST /api/native/voice-session/end — idempotent hang-up/report (API v1).
 * Deletes the call room so the agent leaves immediately. Safe to retry;
 * the Android client disconnects locally regardless of this response.
 */
async function handle(request: Request) {
  const parsed = endVoiceSessionBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return nativeInvalid("Invalid voice session end request");
  const { endVoiceSession } = await import("@/lib/livekit/voiceSession.server");
  const result = await endVoiceSession(request, parsed.data);
  if (!result.ok) return nativeError(result);
  return Response.json({
    version: NATIVE_API_VERSION,
    sessionId: result.sessionId,
    state: result.state,
    roomClosed: result.roomClosed,
  }, { headers: noStore });
}

export const Route = createFileRoute("/api/native/voice-session/end")({ server: { handlers: {
  POST: ({ request }) => handle(request),
} } });
