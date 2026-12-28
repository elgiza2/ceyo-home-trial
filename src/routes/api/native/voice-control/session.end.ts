import { createFileRoute } from "@tanstack/react-router";
import { NATIVE_API_VERSION, noStore, nativeInvalid, endVoiceSessionBody } from "@/lib/native/voiceApiWire";

/**
 * POST /api/native/voice-control/session/end (API v1) — idempotent.
 * Marks the session ended and closes the LiveKit room. Nothing is
 * charged or decremented (no minute quota). Safe to retry.
 */
async function handle(request: Request) {
  const parsed = endVoiceSessionBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return nativeInvalid("Invalid voice control session end request");
  const { endVoiceControlSession } = await import("@/lib/voiceControl/session.server");
  const result = await endVoiceControlSession(request, parsed.data);
  if (!result.ok) {
    return Response.json(
      { version: NATIVE_API_VERSION, error: { code: result.code, message: result.message } },
      { status: result.status, headers: noStore },
    );
  }
  return Response.json({
    version: NATIVE_API_VERSION,
    sessionId: result.sessionId,
    state: result.state,
    roomClosed: result.roomClosed,
  }, { headers: noStore });
}

export const Route = createFileRoute("/api/native/voice-control/session/end")({ server: { handlers: {
  POST: ({ request }) => handle(request),
} } });
