import { createFileRoute } from "@tanstack/react-router";
import { NATIVE_API_VERSION, noStore, nativeInvalid } from "@/lib/native/voiceApiWire";
import { z } from "zod";

/**
 * POST /api/native/voice-control/session (API v1)
 * Auth: Bearer Supabase. Active paid subscription: no minute quota.
 * Otherwise the free plan: 3 server-counted calls/day, 2-minute cap,
 * one basic voice/model forced server-side (429 free_limit_reached when
 * today's free calls are used up). Preferences are validated against
 * the server-known plan; speaking speed is pro-only. Unknown extra
 * fields are stripped, never trusted.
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
    freeCallsRemainingToday: result.freeCallsRemainingToday,
  }, { headers: noStore });
}

export const Route = createFileRoute("/api/native/voice-control/session")({ server: { handlers: {
  POST: ({ request }) => handle(request),
} } });
