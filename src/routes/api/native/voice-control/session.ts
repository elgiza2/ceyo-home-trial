import { createFileRoute } from "@tanstack/react-router";
import { NATIVE_API_VERSION, noStore, nativeInvalid } from "@/lib/native/voiceApiWire";
import { z } from "zod";

/**
 * POST /api/native/voice-control/session (API v1)
 * Auth: Bearer Supabase. Requires an active Voice Control subscription
 * (402 subscription_required otherwise). No minute quota exists.
 * Preferences are validated against the server-known plan; speaking speed
 * is pro-only and clamps to 0.75-1.25. Returns the voice-session fields
 * plus plan and the validated preferences. Unknown extra fields are
 * stripped, never trusted.
 */
const bodySchema = z.object({
  client: z.object({
    platform: z.string().max(20).optional(),
    appVersion: z.string().max(40).optional(),
  }).optional(),
  languageHint: z.string().max(20).optional(),
  preferences: z.object({
    voiceId: z.string().max(64).optional(),
    model: z.string().max(64).optional(),
    speed: z.number().optional(),
  }).optional(),
});

async function handle(request: Request) {
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return nativeInvalid("Invalid voice control session request");
  const { startVoiceControlSession } = await import("@/lib/voiceControl/session.server");
  const result = await startVoiceControlSession(request, parsed.data);
  if (!result.ok) {
    return Response.json(
      { version: NATIVE_API_VERSION, error: { code: result.code, message: result.message } },
      { status: result.status, headers: noStore },
    );
  }
  return Response.json({
    version: NATIVE_API_VERSION,
    sessionId: result.sessionId,
    room: result.room,
    token: result.token,
    livekitUrl: result.livekitUrl,
    expiresAt: result.expiresAt,
    maxSeconds: result.maxSeconds,
    bot: result.bot,
    language: result.language,
    plan: result.plan,
    preferences: result.preferences,
  }, { headers: noStore });
}

export const Route = createFileRoute("/api/native/voice-control/session")({ server: { handlers: {
  POST: ({ request }) => handle(request),
} } });
