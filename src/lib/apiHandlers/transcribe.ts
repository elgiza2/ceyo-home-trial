/** @doc Serverless speech-to-text endpoint used by the composer mic button. */
import { transcribeAudio } from "../audio/transcribeCore";
import { apiHeaders } from "../api/authenticateRequest";
import { guardApiRequest, guardResponse } from "../api/apiGuard";

export const config = { runtime: "nodejs" };

export default async function handler(req: Request): Promise<Response> {
  const headers = apiHeaders(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers });
  }
  const guard = await guardApiRequest(req, "transcribe");
  if (!guard.ok) return guardResponse(guard, headers);

  try {
    const form = await req.formData();
    const file = form.get("file");
    const language = String(form.get("language") || "") || undefined;
    if (!(file instanceof Blob)) {
      return new Response(JSON.stringify({ text: "", error: "No audio uploaded" }), {
        status: 400,
        headers,
      });
    }
    if (file.size > 20 * 1024 * 1024) {
      return new Response(JSON.stringify({ text: "", error: "Audio file too large" }), { status: 413, headers });
    }
    if (file.type && !/^(audio|video)\//.test(file.type)) {
      return new Response(JSON.stringify({ text: "", error: "Unsupported file type" }), { status: 415, headers });
    }
    try {
      const { chargeUsage, recordDailyTokens } = await import("@/lib/ceyo/usage.server");
      await chargeUsage(guard.userId!, `transcribe:${crypto.randomUUID()}`);
      await recordDailyTokens(guard.userId!, 2000).catch(() => {});
    } catch (e) {
      return new Response(JSON.stringify({ text: "", error: e instanceof Error ? e.message : "Usage unavailable" }), { status: 402, headers });
    }
    const filename = (file as File).name || undefined;
    const { status, body } = await transcribeAudio(file, { language, filename });
    return new Response(JSON.stringify(body), { status, headers });
  } catch (err) {
    return new Response(
      JSON.stringify({
        text: "",
        error: err instanceof Error ? err.message : "transcription failed",
      }),
      { status: 500, headers },
    );
  }
}
