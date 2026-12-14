import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const noStore = { "Cache-Control": "no-store" };

/**
 * LiveKit call token endpoint for the web client (Phase 4: server-verified
 * identity). All auth/bot-resolution/dispatch logic lives in the shared
 * voice-session core (also used by /api/native/voice-session); this route
 * only validates the legacy web body and keeps its historical wire shape.
 * The client sends ONLY ids plus an optional reason/language hint; legacy
 * persona/voice fields are accepted and ignored.
 */
async function handle(request: Request) {
  const parsed = z.object({
    botId: z.string().max(64).optional(),
    conversationId: z.string().max(64).nullable().optional(),
    groupId: z.string().max(64).nullable().optional(),
    reason: z.string().max(2000).default(""),
    languageHint: z.string().max(20).default(""),
    native: z.boolean().default(false),
    agentName: z.string().max(120).optional(),
    agentPrompt: z.string().max(6000).optional(),
    voiceId: z.string().max(120).optional(),
    language: z.string().max(20).optional(),
  }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid voice request" }, { status: 400, headers: noStore });
  const b = parsed.data;
  const { startVoiceSession } = await import("@/lib/livekit/voiceSession.server");
  const result = await startVoiceSession(request, {
    botId: b.botId,
    conversationId: b.conversationId,
    groupId: b.groupId,
    reason: b.reason,
    languageHint: b.languageHint || b.language || "",
    forcePrimaryBot: b.native,
  });
  if (!result.ok) {
    // Usage failures historically carry a machine code; keep it for web.
    const body = result.code === "usage_exhausted" || result.code === "usage_unavailable"
      ? { error: result.message, code: result.code === "usage_exhausted" ? "balance_exhausted" : "usage_unavailable" }
      : { error: result.message };
    return Response.json(body, { status: result.status, headers: noStore });
  }
  return Response.json({
    token: result.token,
    url: result.livekitUrl,
    room: result.room,
    callId: result.sessionId,
    conversationId: result.conversationId,
    botId: result.bot.id,
    groupId: result.groupId,
    groupName: result.groupName,
    members: result.members,
    agentName: result.bot.name,
    language: result.language,
    voiceId: result.voiceId,
    maxSeconds: result.maxSeconds,
  }, { headers: noStore });
}

export const Route = createFileRoute("/api/livekit-call")({ server: { handlers: {
  POST: ({ request }) => handle(request),
} } });
