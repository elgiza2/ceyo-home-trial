/**
 * Wire contract for the clean internal Native API (Android), version 1.
 * See docs/NATIVE-API.md for the full contract. Every response carries
 * `version: 1`; errors are `{ version, error: { code, message } }` with a
 * stable machine code the app switches on (message is for display/logs).
 */
import { z } from "zod";
import type { VoiceSessionFailure } from "@/lib/livekit/voiceSession.server";

export const NATIVE_API_VERSION = 1;
export const noStore = { "Cache-Control": "no-store" };

export function nativeError(failure: VoiceSessionFailure): Response {
  return Response.json(
    { version: NATIVE_API_VERSION, error: { code: failure.code, message: failure.message } },
    { status: failure.status, headers: noStore },
  );
}

export function nativeInvalid(message = "Invalid request"): Response {
  return nativeError({ ok: false, status: 400, code: "invalid_request", message });
}

/** POST /api/native/voice-session — all fields optional; no botId = primary bot. */
export const startVoiceSessionBody = z.object({
  botId: z.string().max(64).optional(),
  conversationId: z.string().max(64).nullable().optional(),
  groupId: z.string().max(64).nullable().optional(),
  languageHint: z.string().max(20).optional(),
  reason: z.string().max(2000).optional(),
  client: z.object({
    platform: z.literal("android"),
    appVersion: z.string().max(40).optional(),
  }).optional(),
}).strict();

/** POST /api/native/voice-session/end — idempotent hang-up/report. */
export const endVoiceSessionBody = z.object({
  sessionId: z.string().max(64),
  room: z.string().max(128),
  state: z.enum(["ended", "failed", "interrupted"]),
  durationSeconds: z.number().int().min(0).max(86_400).optional(),
}).strict();
