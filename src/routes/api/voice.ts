import { createFileRoute } from "@tanstack/react-router";

async function murfFallback(text: string): Promise<Response | null> {
  try {
    const { murfGenerateSpeech } = await import("@/lib/voice/murfCore.server");
    const murf = await murfGenerateSpeech({ text });
    if (!murf) return null;
    const audio = await fetch(murf.audioUrl, { signal: AbortSignal.timeout(30000) });
    if (!audio.ok || !audio.body) return null;
    const { futureAgiRecordTrace } = await import("@/lib/eval/futureAgiCore.server");
    await futureAgiRecordTrace({ name: "voice.speech", model: "murf:" + murf.voiceId, metadata: { provider: "murf", chars: text.length } }).catch(() => false);
    return new Response(audio.body, {
      headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store", "X-Voice-Provider": "murf" },
    });
  } catch {
    return null;
  }
}

async function handle(request: Request) {
  const { authenticate } = await import("@/lib/ceyo/auth.server");
  const auth = await authenticate(request).catch(() => null);
  if (!auth) return Response.json({ error: "Please sign in" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  const { checkUsageAvailable, usageFailure, chargeUsage } = await import("@/lib/ceyo/usage.server");
  if (request.method === "POST") {
    try { await checkUsageAvailable(auth.db, auth.userId); } catch (error) { return usageFailure(error); }
  }
  if (request.method === "GET") {
    const { buildVoiceCatalogue, storedVoicesFromLooks } = await import("@/lib/livekit/catalogue");
    const { data } = await auth.db.from("bots").select("look").eq("owner_id", auth.userId).limit(200);
    const voices = buildVoiceCatalogue(storedVoicesFromLooks((data || []).map((b: { look?: unknown }) => b.look)));
    return Response.json({ voices }, { headers: { "Cache-Control": "no-store" } });
  }
  const { speechInput } = await import("@/lib/audio/voiceSchema");
  const body: unknown = await request.json().catch(() => null);
  if (!speechInput.safeParse(body).success) return Response.json({ error: "Invalid speech request" }, { status: 400 });
  const { text, voiceId, language } = speechInput.parse(body);
  try { await chargeUsage(auth.userId, `speech:${crypto.randomUUID()}`); } catch (error) { return usageFailure(error); }
  const { requireLivekitCredentialsAsync, LIVEKIT_NOT_CONFIGURED } = await import("@/lib/livekit/credentials.server");
  let creds;
  try {
    creds = await requireLivekitCredentialsAsync();
  } catch {
    const murf = await murfFallback(text);
    if (murf) return murf;
    return Response.json({ error: LIVEKIT_NOT_CONFIGURED }, { status: 503 });
  }
  try {
    const { synthesizeSpeech } = await import("@/lib/livekit/speech.server");
    const { wav } = await synthesizeSpeech(creds, { text, voiceId, language });
    const { futureAgiRecordTrace } = await import("@/lib/eval/futureAgiCore.server");
    await futureAgiRecordTrace({ name: "voice.speech", model: "livekit", metadata: { provider: "livekit", chars: text.length } }).catch(() => false);
    return new Response(wav as unknown as BodyInit, { headers: { "Content-Type": "audio/wav", "Cache-Control": "no-store" } });
  } catch (error) {
    const murf = await murfFallback(text);
    if (murf) return murf;
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes("not configured")) return Response.json({ error: LIVEKIT_NOT_CONFIGURED }, { status: 503 });
    return Response.json({ error: "Voice service is temporarily unavailable" }, { status: 502 });
  }
}

export const Route = createFileRoute("/api/voice")({
  server: { handlers: { GET: ({ request }) => handle(request), POST: ({ request }) => handle(request) } },
});
