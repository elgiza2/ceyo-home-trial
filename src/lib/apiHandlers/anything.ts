/** @doc Vercel serverless proxy for the Anything.com API. */
import { poolSecret } from "@/lib/keys/secrets.server";
import { proxyAnythingRequest } from "../anything/proxy-core";
import { apiHeaders } from "../api/authenticateRequest";
import { guardApiRequest, guardResponse } from "../api/apiGuard";

export const config = { runtime: "nodejs" };

export default async function handler(req: Request): Promise<Response> {
  const cors = apiHeaders(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: cors,
    });
  }
  const guard = await guardApiRequest(req, "anything");
  if (!guard.ok) return guardResponse(guard, cors);
  const payload = await req.json().catch(() => null);
  const result = await proxyAnythingRequest(payload, (await poolSecret("ANYTHING_API_KEY")) ?? undefined);
  return new Response(JSON.stringify(result.body), { status: result.status, headers: cors });
}
