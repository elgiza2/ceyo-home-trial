import { createFileRoute } from "@tanstack/react-router";
import { NATIVE_API_VERSION, noStore, nativeError, nativeInvalid, startVoiceSessionBody } from "@/lib/native/voiceApiWire";

/**
 * POST /api/native/voice-session — start a native voice call (API v1).
 * Auth: `Authorization: Bearer <Supabase access token>`. No botId means the
 * caller's primary bot; an explicit botId/conversationId/groupId is verified
 * against the caller's ownership server-side. Returns the LiveKit join
 * token + room for the Android LiveKit SDK. Contract: docs/NATIVE-API.md.
 */
async function handle(request: Request) {
  const parsed = startVoiceSessionBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return nativeInvalid("Invalid voice session request");
  const { startVoiceSession } = await import("@/lib/livekit/voiceSession.server");
  const result = await startVoiceSession(request, parsed.data);
  if (!result.ok) return nativeError(result);
  return Response.json({
    version: NATIVE_API_VERSION,
    sessionId: result.sessionId,
    room: result.room,
    token: result.token,
    livekitUrl: result.livekitUrl,
    expiresAt: result.expiresAt,
    maxSeconds: result.maxSeconds,
    conversationId: result.conversationId,
    groupId: result.groupId,
    groupName: result.groupName ?? null,
    members: result.members,
    bot: result.bot,
    language: result.language,
  }, { headers: noStore });
}

export const Route = createFileRoute("/api/native/voice-session")({ server: { handlers: {
  POST: ({ request }) => handle(request),
} } });
